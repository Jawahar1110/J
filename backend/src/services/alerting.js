const Alert = require("../models/Alert");
const IrrigationLog = require("../models/IrrigationLog");
const { signTransaction } = require("./ledger");

async function persistAlert({ farmId, userId, type, title, message, severity, meta, mockSms }) {
  const doc = await Alert.create({
    farm: farmId,
    user: userId,
    type,
    title,
    message,
    severity,
    meta,
    mockSmsSent: !!mockSms,
  });
  return doc;
}

/**
 * Lightweight dedupe via in-memory timestamps per farm+type — OK for coursework demo scale.
 */
const lastEmitted = new Map();
const lastIrrigationStatus = new Map();

function shouldEmit(key, minIntervalMs = 60000) {
  const now = Date.now();
  const prev = lastEmitted.get(key) || 0;
  if (now - prev < minIntervalMs) return false;
  lastEmitted.set(key, now);
  return true;
}

async function processFarmAlerts(io, farm, rules) {
  const farmId = farm._id;
  const userId = farm.owner;

  if (farm.pump?.state !== "NORMAL" && shouldEmit(`${farmId}:pump`)) {
    const a = await persistAlert({
      farmId,
      userId,
      type: "pump_health",
      title: `Pump ${farm.pump.state}`,
      message: farm.pump.lastAlert || "Review pump telemetry.",
      severity: farm.pump.state === "MAINTENANCE_REQUIRED" ? "critical" : "warning",
      meta: farm.pump.toObject?.() ?? farm.pump,
    });
    io.to(`farm:${farmId}`).emit("alert:new", a);
    io.to(`user:${String(userId)}`).emit("alert:new", a);
  }

  if (farm.irrigation?.status === "SKIPPED" && rules?.skipReason && shouldEmit(`${farmId}:skip`)) {
    const a = await persistAlert({
      farmId,
      userId,
      type: "rain_skip",
      title: "Irrigation skipped",
      message: rules.skipReason,
      severity: "info",
    });
    io.to(`farm:${farmId}`).emit("alert:new", a);
    io.to(`user:${String(userId)}`).emit("alert:new", a);
  }

  const tds = farm.simulation?.waterTdsPpm;
  const limit = farm.thresholds?.tdsSafePpm ?? 1200;
  if (typeof tds === "number" && tds > limit && shouldEmit(`${farmId}:tds`, 120000)) {
    const a = await persistAlert({
      farmId,
      userId,
      type: "water_quality",
      title: "Water quality advisory",
      message: `TDS ${tds} ppm exceeds configured safe window (${limit}).`,
      severity: "warning",
    });
    io.to(`farm:${farmId}`).emit("alert:new", a);
    io.to(`user:${String(userId)}`).emit("alert:new", a);
  }

  // Blockchain Ledger: Log state transitions
  const currentStatus = farm.irrigation?.status || "OFF";
  const prevStatus = lastIrrigationStatus.get(String(farmId)) || "OFF";
  
  if (currentStatus !== prevStatus) {
    lastIrrigationStatus.set(String(farmId), currentStatus);
    
    if (currentStatus === "ON" || currentStatus === "SKIPPED") {
      const liters = farm.irrigation?.runtimeHoursEst ? farm.irrigation.runtimeHoursEst * 2500 : 0;
      
      await IrrigationLog.create({
        farm: farmId,
        actor: "auto_rules",
        event: currentStatus === "ON" ? "START" : "SKIP",
        volumeLitersEst: liters,
        snapshot: farm.simulation,
        reason: farm.irrigation.skipReason || "",
        blockchainHash: signTransaction({
          farmId,
          liters,
          actor: "auto_rules"
        })
      });
    } else if (currentStatus === "OFF" && prevStatus === "ON") {
      await IrrigationLog.create({
        farm: farmId,
        actor: "auto_rules",
        event: "STOP",
        snapshot: farm.simulation,
        blockchainHash: signTransaction({
          farmId,
          liters: 0,
          actor: "auto_rules"
        })
      });
    }
  }
}

module.exports = { persistAlert, processFarmAlerts };
