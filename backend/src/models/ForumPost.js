const mongoose = require("mongoose");

const forumPostSchema = new mongoose.Schema(
  {
    farm: { type: mongoose.Schema.Types.ObjectId, ref: "Farm" },
    author: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    title: String,
    body: { type: String, required: true },
    tags: [String],
  },
  { timestamps: true }
);

module.exports = mongoose.model("ForumPost", forumPostSchema);
