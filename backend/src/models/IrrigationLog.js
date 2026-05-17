const mongoose = require("mongoose");

const irrigationLogSchema = new mongoose.Schema(
  {
    farm: { type: mongoose.Schema.Types.ObjectId, ref: "Farm", required: true },
    actor: {
      type: String,
      enum: ["manual", "auto_rules", "ai_suggestion", "system"],
      required: true,
    },
    event: {
      type: String,
      enum: ["START", "STOP", "SKIP", "SCHEDULED", "ALERT_PAUSE"],
      required: true,
    },
    durationMin: Number,
    volumeLitersEst: Number,
    reason: { type: String, default: "" },
    snapshot: mongoose.Schema.Types.Mixed,
    blockchainHash: { type: String, default: "" },
  },
  { timestamps: true }
);

module.exports = mongoose.model("IrrigationLog", irrigationLogSchema);
