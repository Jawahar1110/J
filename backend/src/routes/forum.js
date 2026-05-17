const express = require("express");
const ForumPost = require("../models/ForumPost");
const Farm = require("../models/Farm");
const { auth } = require("../middleware/auth");

const router = express.Router();
router.use(auth(true));

router.get("/posts", async (req, res) => {
  const posts = await ForumPost.find()
    .sort({ createdAt: -1 })
    .limit(50)
    .populate("author", "name role")
    .lean();
  return res.json({ posts });
});

router.post("/posts", async (req, res) => {
  const { farmId, title, body, tags } = req.body;
  if (!body) return res.status(400).json({ message: "body required" });
  let farmOk = null;
  if (farmId) {
    farmOk = await Farm.findById(farmId);
    if (
      farmOk &&
      req.user.role !== "admin" &&
      farmOk.owner.toString() !== req.user._id.toString()
    ) {
      return res.status(403).json({ message: "Forbidden" });
    }
  }
  const post = await ForumPost.create({
    farm: farmOk?._id,
    author: req.user._id,
    title: title || "Community topic",
    body,
    tags: Array.isArray(tags) ? tags : [],
  });
  await post.populate("author", "name role");
  return res.status(201).json({ post });
});

module.exports = router;
