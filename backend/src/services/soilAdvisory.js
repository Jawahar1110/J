const { loadCrop } = require("./ruleEngine");

async function soilAdvisoryForFarm(farm) {
  const crop = farm.cropSlug ? await loadCrop(farm.cropSlug) : null;
  const sim = farm.simulation || {};
  const ph = sim.soilPh ?? 6.8;
  const lines = [];

  if (ph < 6.0) {
    lines.push({
      type: "lime",
      severity: "warning",
      title: "Soil is acidic",
      message:
        "Apply agricultural lime (~400–600 kg/hectare starter dose) based on soil test. Split application and irrigate lightly after spreading.",
      icon: "science",
    });
  } else if (ph > 7.5) {
    lines.push({
      type: "gypsum_sulfur",
      severity: "warning",
      title: "Soil trending alkaline",
      message:
        "Consider elemental sulfur or quality gypsum in recommended doses after lab guidance. Organic mulches help buffer pH swings.",
      icon: "eco",
    });
  }

  if (crop && crop.stages) {
    const { npkNMin, npkPMin, npkKMin } = crop.stages;
    const n = sim.npkN ?? 0;
    const p = sim.npkP ?? 0;
    const k = sim.npkK ?? 0;
    const low = [];
    if (npkNMin && n < npkNMin) low.push(`N below target (<${npkNMin})`);
    if (npkPMin && p < npkPMin) low.push(`P below target (<${npkPMin})`);
    if (npkKMin && k < npkKMin) low.push(`K below target (<${npkKMin})`);
    if (low.length) {
      lines.push({
        type: "npk",
        severity: "info",
        title: "Nutrient gap (simulated NPK probes)",
        message: `${low.join(
          ", "
        )}. Use balanced NPK fertilizers matching ${crop.slug} stage; follow local agronomist rates.`,
        icon: "compost",
      });
    }
  }

  const waterHints = [];
  switch (farm.waterSource) {
    case "borewell":
      waterHints.push("Borewell water can spike TDS gradually—flush lines seasonally.");
      break;
    case "river":
      waterHints.push("River water may carry sediment; filter intakes during monsoon.");
      break;
    case "municipal":
      waterHints.push("Municipal supply is usually consistent but verify seasonal chlorination.");
      break;
    default:
      waterHints.push("Log source changes—they affect salinity buildup over seasons.");
  }

  let salinity = "low";
  const tds = sim.waterTdsPpm ?? 600;
  if (tds > 2000) salinity = "high";
  else if (tds > 1200) salinity = "moderate";

  return {
    ph,
    tds,
    salinityOutlook: salinity,
    advisory: lines,
    waterSourceTips: waterHints,
  };
}

module.exports = { soilAdvisoryForFarm };
