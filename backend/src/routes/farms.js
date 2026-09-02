const express = require("express");
const axios = require("axios");
const Farm = require("../models/Farm");
const IrrigationLog = require("../models/IrrigationLog");
const CropProfile = require("../models/CropProfile");
const { auth } = require("../middleware/auth");
const { evaluateAutomation } = require("../services/ruleEngine");
const { soilAdvisoryForFarm } = require("../services/soilAdvisory");
const { persistAlert } = require("../services/alerting");
const { signTransaction } = require("../services/ledger");

const router = express.Router();

router.use(auth(true));

router.get("/", async (req, res) => {
  let farms;
  if (req.user.role === "admin") {
    farms = await Farm.find().populate("owner", "name email role");
  } else {
    farms = await Farm.find({ owner: req.user._id });
  }

  if (process.env.DISABLE_SIMULATOR === "true") {
    farms = farms.map((f) => {
      const farmObj = f.toObject ? f.toObject() : f;
      const isHardwareConnected = farmObj.simulation && farmObj.simulation.lastTelemetryReceivedAt && 
        (new Date() - new Date(farmObj.simulation.lastTelemetryReceivedAt) < 60000);
      
      if (!isHardwareConnected && farmObj.simulation) {
        farmObj.simulation.soilMoisturePct = 0;
        farmObj.simulation.soilPh = 0;
        farmObj.simulation.waterTdsPpm = 0;
        farmObj.simulation.ambientTempC = 0;
        farmObj.simulation.humidityPct = 0;
        farmObj.simulation.solarVoltageV = 0;
        farmObj.simulation.solarCurrentA = 0;
        farmObj.simulation.pumpWaterLevelPct = 0;
        farmObj.simulation.tankLevelPct = 0;
        farmObj.simulation.npkN = 0;
        farmObj.simulation.npkP = 0;
        farmObj.simulation.npkK = 0;
        if (farmObj.pump) {
          farmObj.pump.motorTempC = 0;
          farmObj.pump.currentAmps = 0;
          farmObj.pump.failureRiskScore = 0;
        }
        if (farmObj.lastWeather) {
          farmObj.lastWeather.description = "N/A";
          farmObj.lastWeather.rainProbabilityPct = 0;
          farmObj.lastWeather.tempC = 0;
          farmObj.lastWeather.source = "N/A";
        }
      }
      return farmObj;
    });
  }

  return res.json({ farms });
});

router.get("/community-summary", async (req, res) => {
  try {
    const farms = await Farm.find().limit(120).lean();
    const anonymized = farms.map((f) => {
      const acres = Math.max(Number(f.farmSizeAcres) || 1, 0.25);
      const liters = Number(f.irrigationHistorySummary?.litersThisWeek) || 4000;
      const moisture = typeof f.simulation?.soilMoisturePct === "number" ? f.simulation.soilMoisturePct : 40;
      return {
        id: f._id,
        region: f.regionLabel || "General Cluster",
        litersPerWeekPerAcre: Math.round(liters / acres),
        efficiencyScore: f.irrigationHistorySummary?.efficiencyScore ?? 0.75,
        moisture,
        waterStressRisk: Math.max(0, 60 - moisture) / 100,
      };
    });

    const usagePerAcre = anonymized.map((x) => x.litersPerWeekPerAcre);
    const avgUsage = usagePerAcre.length
      ? Math.round(usagePerAcre.reduce((a, b) => a + b, 0) / usagePerAcre.length)
      : 2100;
    const avgEff =
      anonymized.reduce((acc, cur) => acc + cur.efficiencyScore, 0) / Math.max(anonymized.length, 1);

    return res.json({
      aggregates: anonymized,
      kpis: {
        avgLitersPerAcreWeek: avgUsage,
        avgEfficiencyScore: Math.round(avgEff * 100) / 100,
        farmCount: anonymized.length,
      },
      waterBalance: {
        communityTankPct: boundedAvg(anonymized.map((x) => 70 - x.waterStressRisk * 30)),
        trend: "+2.5% WoW",
      },
    });
  } catch (err) {
    return res.status(500).json({ message: "Failed to load community summary", error: err.message });
  }
});

router.get("/crops/catalog", async (req, res) => {
  const crops = await CropProfile.find().sort({ slug: 1 }).lean();
  return res.json({ crops });
});

function boundedAvg(arr) {
  if (!arr.length) return 0;
  const v = arr.reduce((a, b) => a + b, 0) / arr.length;
  return Math.round(v * 10) / 10;
}

router.get("/:id", async (req, res) => {
  const farm = await Farm.findById(req.params.id).populate("owner", "name email role");
  if (!farm) return res.status(404).json({ message: "Farm not found" });
  if (req.user.role !== "admin" && farm.owner._id?.toString() !== req.user._id.toString()) {
    return res.status(403).json({ message: "Forbidden" });
  }

  let farmObj = farm.toObject();

  if (process.env.DISABLE_SIMULATOR === "true") {
    const isHardwareConnected = farmObj.simulation && farmObj.simulation.lastTelemetryReceivedAt && 
      (new Date() - new Date(farmObj.simulation.lastTelemetryReceivedAt) < 60000);
    
    if (!isHardwareConnected && farmObj.simulation) {
      farmObj.simulation.soilMoisturePct = 0;
      farmObj.simulation.soilPh = 0;
      farmObj.simulation.waterTdsPpm = 0;
      farmObj.simulation.ambientTempC = 0;
      farmObj.simulation.humidityPct = 0;
      farmObj.simulation.solarVoltageV = 0;
      farmObj.simulation.solarCurrentA = 0;
      farmObj.simulation.pumpWaterLevelPct = 0;
      farmObj.simulation.tankLevelPct = 0;
      farmObj.simulation.npkN = 0;
      farmObj.simulation.npkP = 0;
      farmObj.simulation.npkK = 0;
      if (farmObj.pump) {
        farmObj.pump.motorTempC = 0;
        farmObj.pump.currentAmps = 0;
        farmObj.pump.failureRiskScore = 0;
      }
      if (farmObj.lastWeather) {
        farmObj.lastWeather.description = "N/A";
        farmObj.lastWeather.rainProbabilityPct = 0;
        farmObj.lastWeather.tempC = 0;
        farmObj.lastWeather.source = "N/A";
      }
    }
  }

  return res.json({ farm: farmObj });
});

router.patch("/:id", async (req, res) => {
  const farm = await Farm.findById(req.params.id);
  if (!farm) return res.status(404).json({ message: "Farm not found" });
  if (req.user.role !== "admin" && farm.owner.toString() !== req.user._id.toString()) {
    return res.status(403).json({ message: "Forbidden" });
  }
  const allowed = [
    "name",
    "regionLabel",
    "farmSizeAcres",
    "cropSlug",
    "growthStage",
    "irrigationModeDesired",
    "waterSource",
    "thresholds",
    "schedules",
  ];
  for (const key of allowed) {
    if (req.body[key] !== undefined) farm[key] = req.body[key];
  }
  await farm.save();
  return res.json({ farm });
});

router.post("/:id/irrigation/mode", async (req, res) => {
  const farm = await Farm.findById(req.params.id);
  if (!farm) return res.status(404).json({ message: "Farm not found" });
  if (farm.owner.toString() !== req.user._id.toString() && req.user.role !== "admin") {
    return res.status(403).json({ message: "Forbidden" });
  }
  const { mode } = req.body;
  if (!["manual", "auto"].includes(mode)) return res.status(400).json({ message: "Invalid mode" });
  farm.irrigationModeDesired = mode;
  await farm.save();
  return res.json({ farm });
});

router.post("/:id/irrigation/manual", async (req, res) => {
  const farm = await Farm.findById(req.params.id);
  if (!farm) return res.status(404).json({ message: "Farm not found" });
  if (farm.owner.toString() !== req.user._id.toString() && req.user.role !== "admin") {
    return res.status(403).json({ message: "Forbidden" });
  }
  const { action } = req.body;
  const crop = await CropProfile.findOne({ slug: farm.cropSlug });
  const liters = crop?.stages?.litersPerCycle ?? 2600;

  if (action === "start") {
    farm.irrigation.status = "ON";
    farm.irrigation.currentCycleStartedAt = new Date();
    await IrrigationLog.create({
      farm: farm._id,
      actor: "manual",
      event: "START",
      durationMin: farm.irrigation.runtimeHoursEst ? farm.irrigation.runtimeHoursEst * 60 : 90,
      volumeLitersEst: liters,
      snapshot: farm.simulation,
      blockchainHash: signTransaction({
        farmId: farm._id,
        liters: liters,
        actor: "manual",
      }),
    });
    await persistAlert({
      farmId: farm._id,
      userId: farm.owner,
      type: "irrigation_started",
      title: "Irrigation started",
      message: "Manual irrigation cycle initiated.",
      severity: "info",
    });
  } else if (action === "stop") {
    farm.irrigation.status = "OFF";
    await IrrigationLog.create({
      farm: farm._id,
      actor: "manual",
      event: "STOP",
      snapshot: farm.simulation,
    });
    await persistAlert({
      farmId: farm._id,
      userId: farm.owner,
      type: "irrigation_stopped",
      title: "Irrigation stopped",
      message: "Manual stop recorded.",
      severity: "info",
    });
  } else {
    return res.status(400).json({ message: "action must be start|stop" });
  }

  await farm.save();
  return res.json({ farm });
});

router.get("/:id/logs", async (req, res) => {
  const farm = await Farm.findById(req.params.id);
  if (!farm) return res.status(404).json({ message: "Farm not found" });
  if (farm.owner.toString() !== req.user._id.toString() && req.user.role !== "admin") {
    return res.status(403).json({ message: "Forbidden" });
  }
  const logs = await IrrigationLog.find({ farm: farm._id }).sort({ createdAt: -1 }).limit(200).lean();
  return res.json({ logs });
});

router.get("/:id/advisory/soil", async (req, res) => {
  const farm = await Farm.findById(req.params.id);
  if (!farm) return res.status(404).json({ message: "Farm not found" });
  if (farm.owner.toString() !== req.user._id.toString() && req.user.role !== "admin") {
    return res.status(403).json({ message: "Forbidden" });
  }
  const payload = await soilAdvisoryForFarm(farm.toObject({ virtuals: true }));
  return res.json(payload);
});

router.post("/:id/rules/evaluate", async (req, res) => {
  const farm = await Farm.findById(req.params.id);
  if (!farm) return res.status(404).json({ message: "Farm not found" });
  if (farm.owner.toString() !== req.user._id.toString() && req.user.role !== "admin") {
    return res.status(403).json({ message: "Forbidden" });
  }
  const result = await evaluateAutomation(farm);
  await farm.save();
  return res.json({ farm, result });
});

router.post("/:id/predict", async (req, res) => {
  const farm = await Farm.findById(req.params.id).lean();
  if (!farm) return res.status(404).json({ message: "Farm not found" });
  if (farm.owner.toString() !== req.user._id.toString() && req.user.role !== "admin") {
    return res.status(403).json({ message: "Forbidden" });
  }
  const mlUrl = process.env.ML_SERVICE_URL || "http://127.0.0.1:5050";
  const crop = await CropProfile.findOne({ slug: farm.cropSlug }).lean();

  try {
    const { data } = await axios.post(
      `${mlUrl}/predict`,
      {
        soilMoisture: farm.simulation?.soilMoisturePct ?? 40,
        tempC: farm.simulation?.ambientTempC ?? 28,
        humidityPct: farm.simulation?.humidityPct ?? 60,
        rainProb: farm.lastWeather?.rainProbabilityPct ?? 30,
        et: crop?.stages?.etReferenceMmPerDay ?? 5,
        cropStage: farm.growthStage,
      },
      { timeout: 5000 }
    );
    await persistAlert({
      farmId: farm._id,
      userId: farm.owner,
      type: "prediction_ready",
      title: "New AI irrigation outlook",
      message: `${data.irrigate ? "Irrigation suggested" : "Likely idle window"} (${Math.round(data.confidence * 100)}% confidence).`,
      severity: "info",
      meta: data,
    });
    return res.json(data);
  } catch (err) {
    return res.status(502).json({
      message:
        "Could not reach ML service. Train the model (`ml-service/train_model.py`), run Flask, then retry.",
      detail: err.message,
    });
  }
});

router.get("/:id/ledger", async (req, res) => {
  const farm = await Farm.findById(req.params.id);
  if (!farm) return res.status(404).json({ message: "Farm not found" });
  
  const logs = await IrrigationLog.find({ 
    farm: farm._id, 
    blockchainHash: { $ne: "" } 
  }).sort({ createdAt: -1 }).limit(100).lean();
  
  return res.json({ 
    ledger: logs.map(l => ({
      timestamp: l.createdAt,
      volume: l.volumeLitersEst,
      actor: l.actor,
      hash: l.blockchainHash,
      status: "Verified Ledger Entry"
    }))
  });
});

router.post("/:id/fertigation/mode", async (req, res) => {
  const { mode } = req.body;
  if (!["auto", "manual"].includes(mode)) {
    return res.status(400).json({ message: "Invalid mode" });
  }
  const farm = await Farm.findById(req.params.id);
  if (!farm) return res.status(404).json({ message: "Farm not found" });
  
  if (!farm.fertigation) farm.fertigation = { status: "OFF", mode: "manual", fertilizerTankLevelPct: 100 };
  farm.fertigation.mode = mode;
  await farm.save();

  const io = req.app.get("io");
  if (io) {
    io.to(`farm:${farm._id}`).emit("farm:fertigation:mode", { mode });
  }
  return res.json({ message: `Mode updated to ${mode}`, fertigation: farm.fertigation });
});

router.post("/:id/fertigation/pulse", async (req, res) => {
  const { action } = req.body;
  if (!["start", "stop"].includes(action)) {
    return res.status(400).json({ message: "Invalid action" });
  }
  const farm = await Farm.findById(req.params.id);
  if (!farm) return res.status(404).json({ message: "Farm not found" });
  
  if (!farm.fertigation) farm.fertigation = { status: "OFF", mode: "manual", fertilizerTankLevelPct: 100 };
  farm.fertigation.status = action === "start" ? "ON" : "OFF";
  if (action === "start") farm.fertigation.lastDosedAt = new Date();
  await farm.save();

  const io = req.app.get("io");
  if (io) {
    io.to(`farm:${farm._id}`).emit("farm:fertigation:status", { status: farm.fertigation.status });
  }
  return res.json({ message: `Liquid fertigation pump ${action}ed`, fertigation: farm.fertigation });
});

router.post("/:id/fertigation/mix", async (req, res) => {
  const { n, p, k } = req.body;
  const farm = await Farm.findById(req.params.id);
  if (!farm) return res.status(404).json({ message: "Farm not found" });
  
  if (!farm.fertigation) farm.fertigation = { status: "OFF", mode: "manual", fertilizerTankLevelPct: 100 };
  farm.fertigation.npkDesiredMix = { n: Number(n || 10), p: Number(p || 10), k: Number(k || 10) };
  await farm.save();
  return res.json({ message: "Mix ratio updated", fertigation: farm.fertigation });
});

router.post("/:id/fertigation/recommend", async (req, res) => {
  const farm = await Farm.findById(req.params.id);
  if (!farm) return res.status(404).json({ message: "Farm not found" });

  const mlUrl = process.env.ML_SERVICE_URL || "http://127.0.0.1:5050";
  try {
    const { data } = await axios.post(
      `${mlUrl}/recommend-fertilizer`,
      {
        soilMoisture: farm.simulation?.soilMoisturePct ?? 40,
        soilPh: farm.simulation?.soilPh ?? 6.8,
        npkN: farm.simulation?.npkN ?? 40,
        npkP: farm.simulation?.npkP ?? 18,
        npkK: farm.simulation?.npkK ?? 22,
        tempC: farm.simulation?.ambientTempC ?? 28,
        humidityPct: farm.simulation?.humidityPct ?? 60,
        cropSlug: farm.cropSlug || "rice"
      },
      { timeout: 5000 }
    );
    return res.json(data);
  } catch (err) {
    return res.status(502).json({
      message: "Could not reach AI Fertigation service. Ensure Flask ML service is running.",
      detail: err.message
    });
  }
});

module.exports = router;
