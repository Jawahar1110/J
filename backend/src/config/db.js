const mongoose = require("mongoose");

/** @type {import("mongodb-memory-server").MongoMemoryServer | null} */
let memoryServer = null;

function wantsInMemoryMongo() {
  const v = process.env.USE_INMEMORY_MONGO;
  return v === "1" || v === "true" || v === "yes";
}

/**
 * Connects Mongoose. When USE_INMEMORY_MONGO is set, spins up mongodb-memory-server
 * (downloads a MongoDB binary on first use) so local dev works without a system install.
 */
async function connectDB(preferredUri) {
  mongoose.set("strictQuery", true);

  let uri = preferredUri || process.env.MONGODB_URI || "mongodb://localhost:27017/smart_solar_irrigation";

  if (wantsInMemoryMongo()) {
    const { MongoMemoryServer } = require("mongodb-memory-server");
    memoryServer = await MongoMemoryServer.create();
    uri = memoryServer.getUri();
    // Downstream code (e.g. health checks) can read the live URI if needed
    process.env._RESOLVED_MONGODB_URI = uri;
    console.log("[mongo] Using in-memory MongoDB via mongodb-memory-server");
  }

  await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 15000,  // wait up to 15s to find a server
    socketTimeoutMS: 45000,           // close sockets after 45s of inactivity
    connectTimeoutMS: 15000,          // how long to wait for initial connection
    heartbeatFrequencyMS: 10000,      // check server health every 10s
    retryWrites: true,
    retryReads: true,
  });
}

async function disconnectDB() {
  await mongoose.disconnect();
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
}

module.exports = { connectDB, disconnectDB, wantsInMemoryMongo };
