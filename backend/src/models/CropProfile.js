const mongoose = require("mongoose");

const stageSchema = new mongoose.Schema(
  {
    vegetativeMoistureMin: Number,
    floweringMoistureMin: Number,
    fruitingMoistureMin: Number,
    phMin: Number,
    phMax: Number,
    litersPerCycle: Number,
    etReferenceMmPerDay: Number,
    tdsLimitPpm: Number,
    npkNMin: Number,
    npkPMin: Number,
    npkKMin: Number,
  },
  { _id: false }
);

const cropProfileSchema = new mongoose.Schema(
  {
    slug: { type: String, required: true, unique: true },
    displayNameEn: String,
    displayNameKn: String,
    stages: stageSchema,
  },
  { timestamps: true }
);

module.exports = mongoose.model("CropProfile", cropProfileSchema);
