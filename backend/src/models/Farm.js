const mongoose = require("mongoose");

const thresholdsSchema = new mongoose.Schema(
  {
    rainSkipProbPct: { type: Number, default: 60 },
    rainSkipHours: { type: Number, default: 12 },
    heatwaveTempC: { type: Number, default: 38 },
    heatwaveHours: { type: Number, default: 3 },
    tdsSafePpm: { type: Number, default: 1200 },
    moistureLowPct: { type: Number, default: 35 },
  },
  { _id: false }
);

const irrigationStateSchema = new mongoose.Schema(
  {
    status: {
      type: String,
      enum: ["ON", "OFF", "SKIPPED", "SCHEDULED"],
      default: "OFF",
    },
    skipReason: { type: String, default: "" },
    mode: { type: String, enum: ["manual", "auto"], default: "auto" },
    currentCycleStartedAt: { type: Date },
    runtimeHoursEst: { type: Number, default: 0 },
  },
  { _id: false }
);

const pumpHealthSchema = new mongoose.Schema(
  {
    state: {
      type: String,
      enum: ["NORMAL", "ALERT", "MAINTENANCE_REQUIRED"],
      default: "NORMAL",
    },
    lastAlert: { type: String, default: "" },
    motorTempC: { type: Number, default: 42 },
    vibration: { type: String, enum: ["low", "medium", "high"], default: "low" },
    currentAmps: { type: Number, default: 4.2 },
    totalRuntimeHours: { type: Number, default: 120 },
    failureRiskScore: { type: Number, default: 0.12 },
    maintenanceSuggestion: { type: String, default: "" },
  },
  { _id: false }
);

const fertigationStateSchema = new mongoose.Schema(
  {
    status: {
      type: String,
      enum: ["ON", "OFF", "SKIPPED", "SCHEDULED"],
      default: "OFF",
    },
    mode: { type: String, enum: ["manual", "auto"], default: "auto" },
    fertilizerTankLevelPct: { type: Number, default: 100 },
    npkDesiredMix: {
      n: { type: Number, default: 10 },
      p: { type: Number, default: 10 },
      k: { type: Number, default: 10 },
    },
    lastDosedAt: { type: Date },
  },
  { _id: false }
);

const simulationSchema = new mongoose.Schema(
  {
    soilMoisturePct: { type: Number, default: 48 },
    soilPh: { type: Number, default: 6.8 },
    waterTdsPpm: { type: Number, default: 640 },
    ambientTempC: { type: Number, default: 29 },
    humidityPct: { type: Number, default: 62 },
    solarVoltageV: { type: Number, default: 24 },
    solarCurrentA: { type: Number, default: 3.6 },
    pumpWaterLevelPct: { type: Number, default: 72 },
    tankLevelPct: { type: Number, default: 55 },
    npkN: { type: Number, default: 42 },
    npkP: { type: Number, default: 18 },
    npkK: { type: Number, default: 22 },
    lastTelemetryReceivedAt: { type: Date },
  },
  { _id: false }
);

const farmSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    name: { type: String, required: true },
    regionLabel: { type: String, default: "Anonymous Region" },
    location: {
      lat: { type: Number, default: 12.9716 },
      lng: { type: Number, default: 77.5946 },
    },
    farmSizeAcres: { type: Number, default: 2 },
    cropSlug: {
      type: String,
      default: "rice",
    },
    growthStage: {
      type: String,
      enum: ["vegetative", "flowering", "fruiting"],
      default: "vegetative",
    },
    irrigationModeDesired: {
      type: String,
      enum: ["manual", "auto"],
      default: "auto",
    },
    waterSource: {
      type: String,
      enum: ["well", "river", "municipal", "borewell", "rain_harvest"],
      default: "borewell",
    },
    thresholds: { type: thresholdsSchema, default: () => ({}) },
    irrigation: { type: irrigationStateSchema, default: () => ({}) },
    fertigation: { type: fertigationStateSchema, default: () => ({}) },
    pump: { type: pumpHealthSchema, default: () => ({}) },
    simulation: { type: simulationSchema, default: () => ({}) },
    schedules: [
      {
        cronLike: String,
        durationMin: Number,
        label: String,
        active: { type: Boolean, default: true },
      },
    ],
    lastWeather: {
      description: String,
      rainProbabilityPct: Number,
      tempC: Number,
      fetchedAt: Date,
      source: { type: String, default: "mock" },
    },
    irrigationHistorySummary: {
      litersThisWeek: { type: Number, default: 4200 },
      efficiencyScore: { type: Number, default: 0.78 },
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Farm", farmSchema);
