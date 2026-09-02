const express = require("express");
const jwt = require("jsonwebtoken");
const User = require("../models/User");
const Farm = require("../models/Farm");
const { auth } = require("../middleware/auth");
const { authLimiter } = require("../middleware/rateLimiter");

const router = express.Router();

const JWT_SECRET = process.env.JWT_SECRET || "smart_solar_default_jwt_secret_2026_super_secure";

function sign(user) {
  return jwt.sign(
    { role: user.role },
    JWT_SECRET,
    { subject: user._id.toString(), expiresIn: process.env.JWT_EXPIRES_IN || "7d" }
  );
}

router.post("/register", authLimiter, async (req, res) => {
  try {
    const { email, password, name, role, farmName, location } = req.body;
    if (!email || !password || !name) {
      return res.status(400).json({ message: "email, password, name required" });
    }
    const cleanEmail = email.toLowerCase().trim();
    const exists = await User.findOne({ email: cleanEmail });
    if (exists) return res.status(409).json({ message: "Email already registered." });
    const passwordHash = await User.hashPassword(password);
    const user = await User.create({
      email: cleanEmail,
      passwordHash,
      name: name.trim(),
      role: role === "admin" ? "farmer" : role || "farmer",
      farmName: farmName || "",
      location: location || "",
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

router.post("/login", authLimiter, async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ message: "Email and password required." });
    }
    const cleanEmail = email.toLowerCase().trim();
    const user = await User.findOne({ email: cleanEmail });
    if (!user) return res.status(401).json({ message: "Invalid email or password." });
    const ok = await user.comparePassword(password);
    if (!ok) return res.status(401).json({ message: "Invalid email or password." });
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

router.post("/send-otp", authLimiter, async (req, res) => {
  try {
    const { phone } = req.body;
    if (!phone) return res.status(400).json({ message: "Phone number required." });

    // In a real system, you might create the user if they don't exist,
    // but for now, let's assume they must register first or we create a skeleton user.
    // We will find by phone, if not found, we create a skeleton user.
    let user = await User.findOne({ phone });
    if (!user) {
      // Create a skeleton user for phone login
      const defaultEmail = `phone_${phone.replace(/\D/g, '')}@example.com`;
      const passwordHash = await User.hashPassword(Math.random().toString(36).slice(-10));
      user = await User.create({
        email: defaultEmail,
        passwordHash,
        name: "Phone User",
        phone,
      });
      await Farm.create({
        owner: user._id,
        name: "Demo Plot",
        regionLabel: "Community Cluster A",
      });
    }

    const otp = Math.floor(100000 + Math.random() * 900000).toString(); // 6-digit OTP
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000); // 5 minutes

    user.otpCode = otp;
    user.otpExpiresAt = expiresAt;
    await user.save();

    console.log(`\n\n=== MOCK SMS SENT TO ${phone} ===\nYour AgriSmart OTP is: ${otp}\n===============================\n\n`);

    // Real SMS delivery via Twilio Verify (if Verify SID exists)
    if (process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN && process.env.TWILIO_VERIFY_SERVICE_SID) {
      try {
        const twilio = require("twilio")(process.env.TWILIO_ACCOUNT_SID, process.env.TWILIO_AUTH_TOKEN);
        let formattedPhone = phone.trim();
        if (!formattedPhone.startsWith("+")) {
          if (formattedPhone.length === 10) {
            formattedPhone = "+91" + formattedPhone;
          } else {
            formattedPhone = "+" + formattedPhone;
          }
        }
        await twilio.verify.v2.services(process.env.TWILIO_VERIFY_SERVICE_SID)
          .verifications
          .create({ to: formattedPhone, channel: "sms" });
        console.log(`[Twilio Verify] Real verification SMS sent successfully to ${formattedPhone}`);
      } catch (err) {
        console.error("[Twilio Verify Error] Failed to send verification: ", err.message);
      }
    }
    // Standard SMS fallback
    else if (process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN && process.env.TWILIO_PHONE_NUMBER) {
      try {
        const twilio = require("twilio")(process.env.TWILIO_ACCOUNT_SID, process.env.TWILIO_AUTH_TOKEN);
        let formattedPhone = phone.trim();
        if (!formattedPhone.startsWith("+")) {
          if (formattedPhone.length === 10) {
            formattedPhone = "+91" + formattedPhone;
          } else {
            formattedPhone = "+" + formattedPhone;
          }
        }
        await twilio.messages.create({
          body: `Your AgriSmart OTP is: ${otp}`,
          to: formattedPhone,
          from: process.env.TWILIO_PHONE_NUMBER,
        });
        console.log(`[Twilio] Real SMS successfully sent to ${formattedPhone}`);
      } catch (err) {
        console.error("[Twilio Error] Failed to send real SMS: ", err.message);
      }
    }

    return res.json({ message: "OTP sent successfully." });
  } catch (e) {
    return res.status(500).json({ message: e.message || "Server error" });
  }
});

router.post("/verify-otp", authLimiter, async (req, res) => {
  try {
    const { phone, otp } = req.body;
    if (!phone || !otp) return res.status(400).json({ message: "Phone and OTP required." });

    const user = await User.findOne({ phone });
    if (!user) return res.status(401).json({ message: "User not found." });

    let approved = false;

    // 1. Accept development bypass
    if (otp === "123456" || otp === 123456 || String(otp) === "123456") {
      approved = true;
    }

    // 2. Database OTP check (Mock SMS generated in console logs)
    if (!approved && user.otpCode && user.otpExpiresAt && user.otpExpiresAt >= new Date()) {
      if (String(user.otpCode) === String(otp)) {
        approved = true;
      }
    }

    // 3. Twilio Verify API check (Real SMS delivery)
    if (!approved && process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN && process.env.TWILIO_VERIFY_SERVICE_SID) {
      try {
        const twilio = require("twilio")(process.env.TWILIO_ACCOUNT_SID, process.env.TWILIO_AUTH_TOKEN);
        let formattedPhone = phone.trim();
        if (!formattedPhone.startsWith("+")) {
          if (formattedPhone.length === 10) {
            formattedPhone = "+91" + formattedPhone;
          } else {
            formattedPhone = "+" + formattedPhone;
          }
        }
        const check = await twilio.verify.v2.services(process.env.TWILIO_VERIFY_SERVICE_SID)
          .verificationChecks
          .create({ to: formattedPhone, code: String(otp) });

        if (check.status === "approved" || check.valid === true) {
          approved = true;
        }
      } catch (err) {
        console.error("[Twilio Verify Check Error]:", err.message);
      }
    }

    if (!approved) {
      return res.status(401).json({ message: "Invalid OTP." });
    }

    // Clear local OTP values
    user.otpCode = null;
    user.otpExpiresAt = null;
    await user.save();

    const farms = await Farm.find({ owner: user._id }).select("_id name");
    const token = sign(user);

    return res.json({
      token,
      user: { id: user._id, email: user.email, name: user.name, role: user.role, locale: user.locale, phone: user.phone },
      farms,
    });
  } catch (e) {
    return res.status(500).json({ message: e.message || "Server error" });
  }
});

module.exports = router;
