/* eslint-disable no-console */
require("dotenv").config({ path: require("path").join(__dirname, "../../.env") });
require("dotenv").config({ path: require("path").join(__dirname, "../../.env.example") });

const mongoose = require("mongoose");
const { connectDB } = require("../config/db");
const User = require("../models/User");
const Farm = require("../models/Farm");
const CropProfile = require("../models/CropProfile");
const ForumPost = require("../models/ForumPost");
const { CROP_PRESETS } = require("../data/cropPresets");

async function main() {
  const uri =
    process.env.MONGODB_URI || "mongodb://localhost:27017/smart_solar_irrigation";

  const inMem = process.env.USE_INMEMORY_MONGO === "1" || process.env.USE_INMEMORY_MONGO === "true";
  console.log(inMem ? "Connecting ephemeral MongoDB…" : `Connecting MongoDB at ${uri}`);
  await connectDB(uri);

  console.log("Seeding crop catalogue…");
  for (const preset of CROP_PRESETS) {
    await CropProfile.updateOne({ slug: preset.slug }, preset, { upsert: true });
  }

  const adminEmail = process.env.SEED_ADMIN_EMAIL || "admin@smartirrigation.demo";
  const adminPass = process.env.SEED_ADMIN_PASSWORD || "Admin12345!";
  const farmerEmail = process.env.SEED_FARMER_EMAIL || "farmer@smartirrigation.demo";
  const farmerPass = process.env.SEED_FARMER_PASSWORD || "Farmer12345!";

  const adminPassHash = await User.hashPassword(adminPass);
  let admin = await User.findOne({ email: adminEmail });
  if (!admin)
    admin = await User.create({
      email: adminEmail,
      passwordHash: adminPassHash,
      name: "System Admin",
      role: "admin",
    });

  let farmer = await User.findOne({ email: farmerEmail });
  if (!farmer)
    farmer = await User.create({
      email: farmerEmail,
      passwordHash: await User.hashPassword(farmerPass),
      name: "Kaveri Rao",
      role: "farmer",
      locale: "kn",
    });

  if (!(await Farm.findOne({ owner: farmer._id }))) {
    await Farm.create({
      owner: farmer._id,
      name: "Kaveri's Field Plot 1",
      regionLabel: "Hassan Cluster",
      simulation: {
        soilMoisturePct: 44,
        soilPh: 6.9,
        waterTdsPpm: 740,
      },
      irrigationHistorySummary: { litersThisWeek: 5100, efficiencyScore: 0.82 },
    });
  }

  const neighborEmails = [];
  const neighborCount = 12;
  const farmerNames = [
    "Rajesh Gowda", "Suresh Patil", "Ramesh Kumar", "Anitha Reddy",
    "Manjunath K.", "Venkatesh R.", "Nagaraj S.", "Kiran Gowda",
    "Lokesh Patel", "Shiva Prasad", "Sandeep Rao", "Devi Prasad"
  ];
  const fieldNames = [
    "Gowda's Mango Grove", "Patil's Cotton Field", "Kumar's Paddy Plot", "Anitha's Tomato Field",
    "Manjunath's Sugarcane", "Venkatesh's Groundnut", "Nagaraj's Maize Plot", "Kiran's Grape Yard",
    "Patel's Sunflower", "Shiva's Pulse Field", "Rao's Wheat Farm", "Devi's Vegetable Garden"
  ];

  for (let i = 0; i < neighborCount; i += 1) {
    const email = `neighbor${i + 1}@smartirrigation.demo`;
    neighborEmails.push(email);
    let nUser = await User.findOne({ email });
    if (!nUser)
      nUser = await User.create({
        email,
        passwordHash: await User.hashPassword(`Neighbor@${i + 101}`),
        name: farmerNames[i % farmerNames.length],
        role: "farmer",
      });
    const exists = await Farm.findOne({
      owner: nUser._id,
      regionLabel: "Community Hassan Cohort",
    });
    if (!exists) {
      await Farm.create({
        owner: nUser._id,
        name: fieldNames[i % fieldNames.length],
        regionLabel: "Community Hassan Cohort",
        farmSizeAcres: 2 + Math.random() * 5,
        cropSlug: ["rice", "vegetables", "pulses", "wheat"][i % 4],
        simulation: {
          soilMoisturePct: 25 + Math.random() * 50,
          waterTdsPpm: 500 + Math.random() * 800,
          ambientTempC: 26 + Math.random() * 6,
          humidityPct: 45 + Math.random() * 30,
          soilPh: 5.9 + Math.random() * 1.4,
        },
        irrigationHistorySummary: {
          litersThisWeek: 3000 + Math.random() * 4000,
          efficiencyScore: 0.6 + Math.random() * 0.35,
        },
      });
    }
  }

  const farmCount = await Farm.countDocuments();
  if (!(await ForumPost.countDocuments())) {
    await ForumPost.create({
      author: farmer._id,
      title: "Coordinating shared borewell pumping",
      body:
        "We can stagger pumping between 5–7 AM to stabilize pressure. Reply with your irrigation slot preferences.",
      tags: ["community", "water-sharing"],
    });
  }

  console.log(`
Seed summary
------------
Crop profiles loaded: ${CROP_PRESETS.length}
Admin credentials: ${adminEmail} / ${adminPass}
Primary farmer: ${farmerEmail} / ${farmerPass}
Synthetic neighbors: ${neighborEmails.length}
Total farms tracked: ${farmCount}
`);

  await mongoose.disconnect();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
