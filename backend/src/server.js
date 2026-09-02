require("dotenv").config({ path: require("path").join(__dirname, "../.env") });

const http = require("http");
const express = require("express");
const cors = require("cors");
const jwt = require("jsonwebtoken");
const { Server } = require("socket.io");

const { connectDB } = require("./config/db");
const Farm = require("./models/Farm");
const { createSimulator } = require("./services/iotSimulator");
const { processFarmAlerts } = require("./services/alerting");

const authRoutes = require("./routes/auth");
const farmsRoutes = require("./routes/farms");
const alertsRoutes = require("./routes/alerts");
const forumRoutes = require("./routes/forum");
const marketRoutes = require("./routes/market");
const usersRoutes = require("./routes/users");
const hardwareRoutes = require("./routes/hardware");
const { seedDatabase } = require("./scripts/seedInternal");

async function bootstrap() {
  const app = express();
  const server = http.createServer(app);
  const io = new Server(server, {
    cors: {
      origin: process.env.FRONTEND_ORIGIN?.split(",").map((s) => s.trim()) || "*",
      methods: ["GET", "POST", "PATCH"],
    },
  });

  app.set("io", io);

  const allowedOrigins = !process.env.FRONTEND_ORIGIN || process.env.FRONTEND_ORIGIN === "*"
    ? "*"
    : process.env.FRONTEND_ORIGIN.split(",").map((s) => s.trim());
  app.use(cors({ origin: allowedOrigins, credentials: allowedOrigins !== "*" }));
  app.use(express.json());

  const { apiLimiter } = require("./middleware/rateLimiter");

  app.get("/health", (_req, res) => res.json({ ok: true, service: "solar-irrigation-api" }));

  app.use("/api", apiLimiter);
  app.use("/api/auth", authRoutes);
  app.use("/api/users", usersRoutes);
  app.use("/api/farms", farmsRoutes);
  app.use("/api/alerts", alertsRoutes);
  app.use("/api/community", forumRoutes);
  app.use("/api/market", marketRoutes);
  app.use("/api/hardware", hardwareRoutes);

  const path = require("path");
  // Support both: deployed from repo root OR from backend/ folder
  const distCandidates = [
    path.join(__dirname, "../../frontend/dist"),  // when run from repo root
    path.join(__dirname, "../../../frontend/dist"), // edge case
  ];
  const fs = require("fs");
  const distPath = distCandidates.find((p) => fs.existsSync(p)) || distCandidates[0];
  if (fs.existsSync(distPath)) {
    app.use(express.static(distPath));
    app.get("*", (req, res, next) => {
      if (req.url.startsWith("/api")) return next();
      res.sendFile(path.join(distPath, "index.html"));
    });
  } else {
    console.warn("[Static] frontend/dist not found — API-only mode");
  }

  const uri = process.env.MONGODB_URI || "mongodb://localhost:27017/smart_solar_irrigation";

  io.use((socket, next) => next());

  io.on("connection", (socket) => {
    socket.on("farm:subscribe", ({ farmId, token }) => {
      socket.join(`farm:${farmId}`);
      if (token) socket.join(`jwt:${token.slice(0, 12)}`);
    });

    socket.on("user:subscribe", ({ token }) => {
      if (!token || !process.env.JWT_SECRET) return;
      try {
        const payload = jwt.verify(token, process.env.JWT_SECRET);
        const sub = payload.sub || payload.id;
        if (sub) socket.join(`user:${sub}`);
      } catch {
        /* ignore malformed token */
      }
    });
  });

  try {
    await connectDB(uri);
    await seedDatabase();
  } catch (err) {
    console.error("[mongo] Cannot connect:", err.message);
    console.error("Ensure MongoDB is running and MONGODB_URI is correct.");
    process.exitCode = 1;
    throw err;
  }

  const { sampleFarm } = createSimulator(io, (farm, rules) => processFarmAlerts(io, farm, rules));

  if (process.env.DISABLE_SIMULATOR !== "true") {
    setInterval(async () => {
      try {
        const farms = await Farm.find().limit(160).select("_id");
        for (const f of farms) {
          sampleFarm(f._id.toString()).catch(() => {});
        }
      } catch (err) {
        console.warn("[Simulator] DB query failed (will retry):", err.message);
      }
    }, 4000);
  } else {
    console.log("[Simulator] Background IoT Simulator is disabled via environment configuration.");
  }

  const port = process.env.PORT || 5000;

  server.listen(port, () => {
    console.log(`API listening on http://localhost:${port}`);
    console.log(`Realtime namespace ready (socket.io)`);
  });
}

process.on("unhandledRejection", (reason) => {
  console.error("[Process] Unhandled Promise Rejection:", reason);
});

process.on("uncaughtException", (err) => {
  console.error("[Process] Uncaught Exception:", err.message);
});

bootstrap().catch((err) => {
  console.error("[Bootstrap Error]:", err.message);
});
