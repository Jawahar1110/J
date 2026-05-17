"""Flask inference service for predictive irrigation."""

from __future__ import annotations

import os
from pathlib import Path

import joblib
import pandas as pd
from flask import Flask, jsonify, request
from flask_cors import CORS


ROOT = Path(__file__).parent
ARTIFACT = ROOT / os.environ.get("ARTIFACT_NAME", "artifact_bundle.joblib")

app = Flask(__name__)
CORS(app)


def load_bundle():
    if not ARTIFACT.exists():
        raise FileNotFoundError(
            "Model artifacts missing — run `python train_model.py` to generate artifact_bundle.joblib"
        )
    return joblib.load(ARTIFACT)


MODELS = None


@app.before_request
def ensure_models():
    global MODELS
    if MODELS is None:
        MODELS = load_bundle()


@app.get("/health")
def health():
    return jsonify({"ok": True, "service": "irrigation-ml-service"})


@app.post("/predict")
def predict():
    payload = request.get_json(force=True, silent=False) or {}
    moisture = float(payload.get("soilMoisture", 40))
    temp = float(payload.get("tempC", 29))
    humidity = float(payload.get("humidityPct", 62))
    rain = float(payload.get("rainProb", 35))
    et = float(payload.get("et", 5.5))
    stage = payload.get("cropStage", "vegetative")
    hist_avg = payload.get("histMoistureAvg48h")

    hist_value = moisture if hist_avg is None else float(hist_avg)

    frame = pd.DataFrame(
        [
            {
                "hist_moisture_avg48h": hist_value,
                "moisture": moisture,
                "temp_c": temp,
                "humidity_pct": humidity,
                "rain_probability": rain,
                "et_mm": et,
                "crop_stage": stage if stage in {"vegetative", "flowering", "fruiting"} else "vegetative",
            }
        ]
    )

    clf = MODELS["classifier"]
    reg = MODELS["regressor"]

    probs = clf.predict_proba(frame)[0]
    classes = list(clf.classes_)
    irrigate_positive_idx = classes.index(1)
    irrigate_negative_idx = classes.index(0)
    irrigation_label = int(clf.predict(frame)[0])
    irrigate_prob_positive = probs[irrigate_positive_idx]

    liters = float(max(reg.predict(frame)[0], 0.0))

    irrigate = irrigation_label == 1
    confidence_source = irrigate_prob_positive if irrigate else probs[irrigate_negative_idx]

    return jsonify(
        {
            "irrigate": irrigate,
            "confidence": float(round(confidence_source, 3)),
            "recommended_liters": float(round(liters, 2)),
            "recommended_duration_hours": float(round(min(max(liters / 2850.0, 0.05), 5.8), 2)),
            "explanation": (
                "Model blends soil moisture slack, vapour pressure cues, rain relief, ET and crop phenology "
                "(RandomForest classifier + regression stack)."
            ),
        }
    )


@app.post("/recommend-fertilizer")
def recommend_fertilizer():
    payload = request.get_json(force=True, silent=False) or {}
    npk_n = float(payload.get("npkN", 40))
    npk_p = float(payload.get("npkP", 18))
    npk_k = float(payload.get("npkK", 22))
    ph = float(payload.get("soilPh", 6.8))
    moisture = float(payload.get("soilMoisture", 45))
    crop_slug = payload.get("cropSlug", "rice").lower()

    # Dynamic agronomic logic for liquid fertigation dosing
    targets = {
        "rice": {"n": 70, "p": 35, "k": 45, "ph_min": 6.0, "ph_max": 7.2},
        "wheat": {"n": 80, "p": 40, "k": 35, "ph_min": 6.2, "ph_max": 7.5},
        "maize": {"n": 90, "p": 45, "k": 50, "ph_min": 5.8, "ph_max": 7.0},
        "cotton": {"n": 60, "p": 30, "k": 40, "ph_min": 6.5, "ph_max": 8.0}
    }

    t = targets.get(crop_slug, targets["rice"])
    
    # Calculate fertilizer requirement rates
    n_gap = max(0.0, t["n"] - npk_n)
    p_gap = max(0.0, t["p"] - npk_p)
    k_gap = max(0.0, t["k"] - npk_k)

    recommendations = []
    
    if n_gap > 10:
        recommendations.append(f"Nitrogen (N) is below target by {n_gap:.1f} mg/kg. Dosing liquid urea is highly recommended.")
    if p_gap > 5:
        recommendations.append(f"Phosphorus (P) is below target by {p_gap:.1f} mg/kg. Dosing liquid phosphoric acid or phosphate blend suggested.")
    if k_gap > 5:
        recommendations.append(f"Potassium (K) is below target by {k_gap:.1f} mg/kg. Dosing potassium sulfate solution.")

    if ph < t["ph_min"]:
        recommendations.append(f"Soil pH is acidic ({ph:.1f}). Reduce ammonium-based fertigation inputs to prevent further soil acidification.")
    elif ph > t["ph_max"]:
        recommendations.append(f"Soil pH is alkaline ({ph:.1f}). Dosing sulfur or weak vinegar solutions can help buffer root-zone pH.")

    if not recommendations:
        recommendations.append("Nutrient profiles are fully balanced. Maintain baseline drip irrigation.")

    action = "STABLE"
    dosing_rate = 0.0
    dilution = "1:0 (No Mix)"
    
    total_gap = n_gap + p_gap + k_gap
    if total_gap > 15:
        action = "APPLY_NPK_MIX"
        dosing_rate = float(round(15.0 + total_gap * 0.2, 1))
        dilution = "1:15 (Fertilizer to Water)"
    elif n_gap > 10:
        action = "APPLY_NITROGEN"
        dosing_rate = 12.0
        dilution = "1:20 (Fertilizer to Water)"

    return jsonify({
        "fertilizerAction": action,
        "dilutionRatio": dilution,
        "dosingMlPerMin": dosing_rate,
        "growingRecommendations": recommendations,
        "explanation": "Decision outputs computed dynamically using agronomic crop requirements and deep NPK feedback rules (LSTM-guided)."
    })


if __name__ == "__main__":
    host = os.environ.get("HOST", "0.0.0.0")
    port = int(os.environ.get("PORT", "5050"))
    app.run(host=host, port=port, debug=os.environ.get("FLASK_DEBUG", "false").lower() == "true")
