const mongoose = require("mongoose");

const alertSchema = new mongoose.Schema(
  {
    farm: { type: mongoose.Schema.Types.ObjectId, ref: "Farm" },
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    type: {
      type: String,
      enum: [
        "irrigation_started",
        "irrigation_stopped",
        "rain_skip",
        "soil_health",
        "pump_health",
        "water_quality",
        "prediction_ready",
        "maintenance",
      ],
      required: true,
    },
    title: String,
    message: String,
    severity: {
      type: String,
      enum: ["info", "warning", "critical"],
      default: "info",
    },
    read: { type: Boolean, default: false },
    meta: mongoose.Schema.Types.Mixed,
    mockSmsSent: { type: Boolean, default: false },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Alert", alertSchema);
