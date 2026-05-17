const express = require("express");
const Farm = require("../models/Farm");
const { evaluateAutomation } = require("../services/ruleEngine");

const router = express.Router();

/**
 * POST /api/hardware/telemetry
 * Receives raw sensor updates from ESP32, updates database, and broadcasts to UI.
 */
router.post("/telemetry", async (req, res) => {
  const {
    farmId,
    soilMoisturePct,
    soilPh,
    waterTdsPpm,
    ambientTempC,
    humidityPct,
    solarVoltageV,
    solarCurrentA,
    pumpWaterLevelPct,
    tankLevelPct,
  } = req.body;

  if (!farmId) {
    return res.status(400).json({ error: "Missing farmId parameter" });
  }

  try {
    const farm = await Farm.findById(farmId);
    if (!farm) {
      return res.status(404).json({ error: "Farm workspace not found" });
    }

    // Set telemetry values
    if (typeof soilMoisturePct === "number") farm.simulation.soilMoisturePct = soilMoisturePct;
    if (typeof soilPh === "number") farm.simulation.soilPh = soilPh;
    if (typeof waterTdsPpm === "number") farm.simulation.waterTdsPpm = waterTdsPpm;
    if (typeof ambientTempC === "number") farm.simulation.ambientTempC = ambientTempC;
    if (typeof humidityPct === "number") farm.simulation.humidityPct = humidityPct;
    if (typeof solarVoltageV === "number") farm.simulation.solarVoltageV = solarVoltageV;
    if (typeof solarCurrentA === "number") farm.simulation.solarCurrentA = solarCurrentA;
    if (typeof pumpWaterLevelPct === "number") farm.simulation.pumpWaterLevelPct = pumpWaterLevelPct;
    if (typeof tankLevelPct === "number") farm.simulation.tankLevelPct = tankLevelPct;

    // Handle soil NPK inputs from ESP32 RS485 NPK Sensor
    const { npkN, npkP, npkK } = req.body;
    if (typeof npkN === "number") farm.simulation.npkN = npkN;
    if (typeof npkP === "number") farm.simulation.npkP = npkP;
    if (typeof npkK === "number") farm.simulation.npkK = npkK;

    farm.simulation.lastTelemetryReceivedAt = new Date();

    await farm.save();

    // Broadcast the update in real-time to all connected React clients via WebSockets
    const io = req.app.get("io");
    if (io) {
      io.to(`farm:${farmId}`).emit("farm:telemetry", {
        simulation: farm.simulation,
        irrigation: farm.irrigation,
        fertigation: farm.fertigation,
        pump: farm.pump,
        lastWeather: farm.lastWeather,
        updatedAt: farm.updatedAt,
      });
    }

    return res.json({
      success: true,
      message: "Physical hardware telemetry updated successfully",
      irrigationStatus: farm.irrigation.status,
      fertigationStatus: farm.fertigation?.status || "OFF",
      mode: farm.irrigationModeDesired,
    });
  } catch (err) {
    return res.status(500).json({ error: "Internal server error", details: err.message });
  }
});

/**
 * GET /api/hardware/pump-status
 * Polling endpoint for ESP32 to query if it should activate or deactivate the relay.
 */
router.get("/pump-status", async (req, res) => {
  const { farmId } = req.query;

  if (!farmId) {
    return res.status(400).json({ error: "Missing farmId parameter" });
  }

  try {
    const farm = await Farm.findById(farmId);
    if (!farm) {
      return res.status(404).json({ error: "Farm workspace not found" });
    }

    // If automatic mode is active, run the rule engine to determine if we should irrigate
    if (farm.irrigationModeDesired === "auto") {
      await evaluateAutomation(farm);
      await farm.save();
    }

    return res.json({
      success: true,
      pumpStatus: farm.irrigation.status, // "ON" or "OFF"
      mode: farm.irrigationModeDesired, // "manual" or "auto"
      fertilizerStatus: farm.fertigation?.status || "OFF",
      npkDesiredMix: farm.fertigation?.npkDesiredMix || { n: 10, p: 10, k: 10 }
    });
  } catch (err) {
    return res.status(500).json({ error: "Internal server error", details: err.message });
  }
});

module.exports = router;
