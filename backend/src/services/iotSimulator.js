const Farm = require("../models/Farm");
const { evaluateAutomation } = require("./ruleEngine");
const { fetchWeatherSnapshot } = require("./weatherService");

function bounded(n, lo, hi) {
  return Math.max(lo, Math.min(hi, n));
}

function mutateSimulation(sim) {
  const next = { ...sim };
  next.soilMoisturePct = bounded((next.soilMoisturePct || 45) + (Math.random() - 0.48) * 2, 10, 95);
  next.soilPh = bounded((next.soilPh || 6.8) + (Math.random() - 0.5) * 0.06, 4.8, 8.5);
  next.waterTdsPpm = bounded((next.waterTdsPpm || 620) + (Math.random() - 0.5) * 15, 200, 3500);
  next.ambientTempC = bounded((next.ambientTempC || 29) + (Math.random() - 0.5) * 0.9, 16, 45);
  next.humidityPct = bounded((next.humidityPct || 62) + (Math.random() - 0.5) * 2.5, 15, 99);
  next.solarVoltageV = bounded((next.solarVoltageV || 24) + (Math.random() - 0.46) * 1.8, 18, 32);
  next.solarCurrentA = bounded((next.solarCurrentA || 3.6) + (Math.random() - 0.5) * 0.6, 0.2, 9);
  next.pumpWaterLevelPct = bounded((next.pumpWaterLevelPct || 70) + (Math.random() - 0.5) * 1.8, 5, 100);
  next.tankLevelPct = bounded((next.tankLevelPct || 55) + (Math.random() - 0.5) * 1.2, 5, 100);
  next.npkN = bounded((next.npkN || 40) + (Math.random() - 0.5) * 0.8, 5, 120);
  next.npkP = bounded((next.npkP || 18) + (Math.random() - 0.5) * 0.5, 2, 60);
  next.npkK = bounded((next.npkK || 24) + (Math.random() - 0.5) * 0.6, 2, 80);
  return next;
}

function mutatePump(sim, irrigationOn) {
  const tempBase = irrigationOn ? 8 : 0;
  const motorTemp = bounded(38 + tempBase + (Math.random() - 0.5) * 6, 20, 95);
  const vibrationRand = Math.random();
  let vibration = "low";
  if (vibrationRand > 0.92) vibration = "high";
  else if (vibrationRand > 0.75) vibration = "medium";
  const amps = bounded(4 + (irrigationOn ? 5.5 : 0) + (Math.random() - 0.5) * 1.8, 0.5, 25);
  const risk = bounded(
    motorTemp > 74 ? 0.65 : motorTemp > 62 ? 0.42 : amps > 16 ? 0.38 : vibration === "high" ? 0.35 : 0.1,
    0,
    1
  );
  let state = "NORMAL";
  let lastAlert = "";
  if (motorTemp > 80 || amps > 20 || vibration === "high") {
    state = "MAINTENANCE_REQUIRED";
    lastAlert = "Elevated vibration or thermal load detected.";
  } else if (motorTemp > 68 || amps > 16 || vibration === "medium") {
    state = "ALERT";
    lastAlert = "Monitor pump for unusual heat or imbalance.";
  }
  let maintenanceSuggestion = "";
  if (risk > 0.45)
    maintenanceSuggestion = "Schedule bearing inspection within 48 hours.";

  const totalHours = bounded((sim.totalRuntimeHours ?? 120) + (irrigationOn ? 1 / 60 : 0), 1, 1e7);

  return {
    motorTempC: motorTemp,
    vibration,
    currentAmps: amps,
    totalRuntimeHours: totalHours,
    failureRiskScore: risk,
    state,
    lastAlert,
    maintenanceSuggestion,
  };
}

function createSimulator(io, getAlertsCallback) {
  const city = process.env.WEATHER_CITY || "Bengaluru";
  let tick = 0;

  async function sampleFarm(farmId) {
    const farm = await Farm.findById(farmId);
    if (!farm) return;
    farm.simulation = mutateSimulation(farm.simulation?.toObject?.() ?? farm.simulation ?? {});
    const irrigationOn =
      farm.irrigationModeDesired === "auto" && farm.irrigation.status === "ON";

    const pumpPlain = farm.pump?.toObject ? farm.pump.toObject() : farm.pump || {};
    farm.pump = mutatePump(pumpPlain, !!(irrigationOn || farm.irrigation?.status === "ON"));

    // --- Fertigation Simulation Logic ---
    if (!farm.fertigation) {
      farm.fertigation = {
        status: "OFF",
        mode: "manual",
        fertilizerTankLevelPct: 100,
        npkDesiredMix: { n: 10, p: 10, k: 10 }
      };
    }

    if (farm.fertigation.status === "ON") {
      const tankLevel = farm.fertigation.fertilizerTankLevelPct ?? 100;
      farm.fertigation.fertilizerTankLevelPct = bounded(tankLevel - 1.2, 0, 100);
      
      if (farm.fertigation.fertilizerTankLevelPct <= 0) {
        farm.fertigation.status = "OFF";
      }

      // Absorb NPK nutrients into soil
      const mix = farm.fertigation.npkDesiredMix || { n: 10, p: 10, k: 10 };
      farm.simulation.npkN = bounded((farm.simulation.npkN || 40) + mix.n * 0.15, 5, 120);
      farm.simulation.npkP = bounded((farm.simulation.npkP || 18) + mix.p * 0.10, 2, 60);
      farm.simulation.npkK = bounded((farm.simulation.npkK || 24) + mix.k * 0.12, 2, 80);
      
      // Slightly decrease pH under acidic liquid fertilizers
      farm.simulation.soilPh = bounded((farm.simulation.soilPh || 6.8) - 0.02, 5.0, 7.8);
    } else {
      // Natural slow depletion of soil nutrients due to crop absorption
      farm.simulation.npkN = bounded((farm.simulation.npkN || 40) - 0.05, 5, 120);
      farm.simulation.npkP = bounded((farm.simulation.npkP || 18) - 0.02, 2, 60);
      farm.simulation.npkK = bounded((farm.simulation.npkK || 24) - 0.03, 2, 80);
    }

    if (tick % 12 === 0) {
      farm.lastWeather = await fetchWeatherSnapshot(city);
    }
    tick += 1;

    const rules = await evaluateAutomation(farm);
    await farm.save();

    io.to(`farm:${farm._id}`).emit("farm:telemetry", {
      farmId: farm._id.toString(),
      simulation: farm.simulation,
      irrigation: farm.irrigation,
      fertigation: farm.fertigation,
      pump: farm.pump,
      lastWeather: farm.lastWeather,
      rules,
      updatedAt: new Date(),
    });

    if (typeof getAlertsCallback === "function") {
      await getAlertsCallback(farm, rules);
    }
  }

  return { sampleFarm };
}

module.exports = { createSimulator };
