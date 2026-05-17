const express = require("express");
const User = require("../models/User");
const { auth } = require("../middleware/auth");

const router = express.Router();
router.use(auth(true));

router.patch("/me", async (req, res) => {
  const { locale, phone, mockSmsEnabled, name } = req.body;
  const user = await User.findById(req.user._id);
  if (!user) return res.status(404).json({ message: "Not found" });
  if (locale === "kn" || locale === "en") user.locale = locale;
  if (typeof phone === "string") user.phone = phone;
  if (typeof mockSmsEnabled === "boolean") user.mockSmsEnabled = mockSmsEnabled;
  if (typeof name === "string" && name.trim()) user.name = name.trim();
  await user.save();
  const safe = user.toObject();
  delete safe.passwordHash;
  return res.json({ user: safe });
});

module.exports = router;
