const express = require("express");
const Alert = require("../models/Alert");
const Farm = require("../models/Farm");
const { auth } = require("../middleware/auth");

const router = express.Router();
router.use(auth(true));

router.get("/", async (req, res) => {
  let farmIds;
  if (req.user.role === "admin") farmIds = (await Farm.find().select("_id")).map((x) => x._id);
  else farmIds = (await Farm.find({ owner: req.user._id }).select("_id")).map((x) => x._id);
  const alerts = await Alert.find({ farm: { $in: farmIds } })
    .sort({ createdAt: -1 })
    .limit(100)
    .lean();
  return res.json({ alerts });
});

router.post("/mock-sms", async (req, res) => {
  const farm = await Farm.findById(req.body.farmId);
  if (!farm) return res.status(404).json({ message: "Farm not found" });
  if (farm.owner.toString() !== req.user._id.toString() && req.user.role !== "admin") {
    return res.status(403).json({ message: "Forbidden" });
  }
  return res.json({
    dispatched: true,
    channel: "mock",
    headline: req.body.preview || "[SIM] Farmer alert routed to simulated SMS gateway",
  });
});

module.exports = router;
