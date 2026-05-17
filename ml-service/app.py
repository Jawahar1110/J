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


if __name__ == "__main__":
    host = os.environ.get("HOST", "0.0.0.0")
    port = int(os.environ.get("PORT", "5050"))
    app.run(host=host, port=port, debug=os.environ.get("FLASK_DEBUG", "false").lower() == "true")
