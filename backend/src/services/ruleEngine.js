const CropProfile = require("../models/CropProfile");
const { CROP_PRESETS } = require("../data/cropPresets");

function moistureThresholdForCrop(crop, stage) {
  const s = crop?.stages || {};
  if (stage === "flowering") return s.floweringMoistureMin ?? 45;
  if (stage === "fruiting") return s.fruitingMoistureMin ?? 40;
  return s.vegetativeMoistureMin ?? 35;
}

async function loadCrop(slug) {
  if (!slug) return null;
  const c = await CropProfile.findOne({ slug }).lean();
  if (c) return c;
  const preset = CROP_PRESETS.find((x) => x.slug === slug);
  return preset || null;
}

/**
 * Evaluate automation rules for a farm document (mongoose doc, modified in place).
 * Returns advisory object for frontend.
 */
async function evaluateAutomation(farmDoc) {
  const crop = await loadCrop(farmDoc.cropSlug);
  const t = farmDoc.thresholds || {};
  const sim = farmDoc.simulation || {};
  const irrigation = farmDoc.irrigation || {};
  const weather = farmDoc.lastWeather || {};
  const rainProb = typeof weather.rainProbabilityPct === "number" ? weather.rainProbabilityPct : 35;
  const ambient = typeof sim.ambientTempC === "number" ? sim.ambientTempC : 28;
  const moisture = typeof sim.soilMoisturePct === "number" ? sim.soilMoisturePct : 40;
  const tds = typeof sim.waterTdsPpm === "number" ? sim.waterTdsPpm : 600;

  let heatwaveStressHours = typeof farmDoc._heatwaveStressHours === "number" ? farmDoc._heatwaveStressHours : 0;
  if (ambient >= (t.heatwaveTempC ?? 38)) heatwaveStressHours += 1;
  else heatwaveStressHours = 0;
  farmDoc._heatwaveStressHours = heatwaveStressHours;

  const effectiveMoistureLow = crop
    ? Math.min(t.moistureLowPct ?? 35, moistureThresholdForCrop(crop, farmDoc.growthStage))
    : t.moistureLowPct ?? 35;

  const rainSkip = rainProb >= (t.rainSkipProbPct ?? 60);
  const tdsCritical = crop ? tds > (crop.stages?.tdsLimitPpm || t.tdsSafePpm || 1200) : tds > (t.tdsSafePpm ?? 1200);

  let decision = irrigation.status || "OFF";
  let skipReason = irrigation.skipReason || "";
  let recommendDurationBoost = heatwaveStressHours >= (t.heatwaveHours ?? 3) ? 1.25 : 1;

  if (farmDoc.irrigationModeDesired === "manual") {
    farmDoc.irrigation.mode = "manual";
    return {
      evaluated: true,
      mode: "manual",
      hints: [{ code: "manual_mode", message: "Automation paused while manual mode is ON." }],
    };
  }

  farmDoc.irrigation.mode = "auto";

  if (tdsCritical) {
    decision = irrigation.status === "ON" ? "OFF" : "SKIPPED";
    skipReason =
      irrigation.status === "ON"
        ? "Irrigation paused: water TDS exceeds safe limit for crop."
        : "Irrigation blocked: elevated TDS / salinity risk.";
    farmDoc.irrigation.status = decision === "OFF" ? "OFF" : "SKIPPED";
    farmDoc.irrigation.skipReason = skipReason;
    return {
      evaluated: true,
      decision: farmDoc.irrigation.status,
      skipReason,
      alerts: [{ type: "water_quality", severity: "critical", message: skipReason }],
    };
  }

  if (rainSkip) {
    farmDoc.irrigation.status = "SKIPPED";
    farmDoc.irrigation.skipReason = `Rain probability ${rainProb}% within next ${t.rainSkipHours ?? 12}h window.`;
    return {
      evaluated: true,
      decision: "SKIPPED",
      skipReason: farmDoc.irrigation.skipReason,
      rainProbabilityPct: rainProb,
    };
  }

  const shouldIrrigate = moisture < effectiveMoistureLow;
  if (shouldIrrigate) {
    farmDoc.irrigation.status = "ON";
    farmDoc.irrigation.skipReason = "";
    farmDoc.irrigation.runtimeHoursEst =
      crop && crop.stages ? (crop.stages.litersPerCycle / 5000) * recommendDurationBoost : 2;
    return {
      evaluated: true,
      decision: "ON",
      moisture,
      threshold: effectiveMoistureLow,
      durationBoost: recommendDurationBoost,
    };
  }

  farmDoc.irrigation.status = "OFF";
  farmDoc.irrigation.skipReason = "";
  return {
    evaluated: true,
    decision: "OFF",
    moisture,
    threshold: effectiveMoistureLow,
  };
}

module.exports = { evaluateAutomation, loadCrop };
