const express = require("express");
const jwt = require("jsonwebtoken");
const User = require("../models/User");
const Farm = require("../models/Farm");
const { auth } = require("../middleware/auth");

const router = express.Router();

function sign(user) {
  return jwt.sign(
    { role: user.role },
    process.env.JWT_SECRET,
    { subject: user._id.toString(), expiresIn: process.env.JWT_EXPIRES_IN || "7d" }
  );
}

router.post("/register", async (req, res) => {
  try {
    const { email, password, name, role, farmName, location } = req.body;
    if (!email || !password || !name) {
      return res.status(400).json({ message: "email, password, name required" });
    }
    const exists = await User.findOne({ email });
    if (exists) return res.status(409).json({ message: "Email already registered." });
    const passwordHash = await User.hashPassword(password);
    const user = await User.create({
      email,
      passwordHash,
      name,
      role: role === "admin" ? "farmer" : role || "farmer",
      farmName,
      location,
    });
    const demoFarm = await Farm.create({
      owner: user._id,
      name: farmName || "Demo Plot",
      regionLabel: location || "Community Cluster A",
    });
    const token = sign(user);
    return res.status(201).json({
      token,
      user: { id: user._id, email: user.email, name: user.name, role: user.role, locale: user.locale, farmName: user.farmName, location: user.location },
      defaultFarmId: demoFarm._id,
    });
  } catch (e) {
    return res.status(500).json({ message: e.message || "Server error" });
  }
});

router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ email: email?.toLowerCase?.() ?? email });
    if (!user) return res.status(401).json({ message: "Invalid credentials." });
    const ok = await user.comparePassword(password);
    if (!ok) return res.status(401).json({ message: "Invalid credentials." });
    const farms = await Farm.find({ owner: user._id }).select("_id name");
    const token = sign(user);
    return res.json({
      token,
      user: { id: user._id, email: user.email, name: user.name, role: user.role, locale: user.locale },
      farms,
    });
  } catch (e) {
    return res.status(500).json({ message: e.message || "Server error" });
  }
});

router.get("/me", auth(true), async (req, res) => {
  const farms = await Farm.find({ owner: req.user._id }).select("_id name");
  const u = req.user;
  return res.json({
      user: {
        id: u._id,
        email: u.email,
        name: u.name,
        role: u.role,
        locale: u.locale,
        farmName: u.farmName,
        location: u.location,
      },
    farms,
  });
});

module.exports = router;
