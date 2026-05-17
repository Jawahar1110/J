const express = require("express");
const { auth } = require("../middleware/auth");

const router = express.Router();
router.use(auth(true));

router.get("/mock-prices", (req, res) => {
  if (process.env.DISABLE_SIMULATOR === "true") {
    return res.json({
      refreshedAt: new Date(),
      inputs: [],
      crops: [],
      message: "Market data offline in hardware-only mode."
    });
  }
  const inputs = [
    {
      sku: "LIME_BAG_50KG",
      label: "Calcitic lime bag (50 kg)",
      price_inr: 740 + Math.round(Math.sin(Date.now()) * 15),
      note: "For acidic soils per advisory",
      cropSlug: null,
    },
    {
      sku: "GYPSUM_25KG",
      label: "Agricultural gypsum (25 kg)",
      price_inr: 418,
      note: "For sodic/high pH buffering",
      cropSlug: null,
    },
    {
      sku: "NPK_19_19_19",
      label: "NPK blend 19-19-19 (50 kg)",
      price_inr: 1680,
      note: "General recovery when NPK trends low",
      cropSlug: "rice",
    },
    {
      sku: "ZnFe_MICRO",
      label: "Zn-Fe micronutrient cocktail (1 L)",
      price_inr: 560,
      note: "Foliar support on vegetable plots",
      cropSlug: "vegetables",
    },
  ];

  const crops = [
    { slug: "rice", wholesale_inr_q: 2290 },
    { slug: "wheat", wholesale_inr_q: 2085 },
    { slug: "pulses", wholesale_inr_q: 7150 },
    { slug: "vegetables", wholesale_inr_q: 1825 },
    { slug: "cotton", wholesale_inr_q: 6540 },
  ];

  return res.json({
    refreshedAt: new Date(),
    inputs,
    crops: crops.map((c) => ({
      ...c,
      wholesale_inr_quintal: c.wholesale_inr_q + Math.round((Math.random() - 0.5) * 80),
      guidance: `${c.slug} hypothetical mandi midpoint (± noise)`,
    })),
  });
});

module.exports = router;
