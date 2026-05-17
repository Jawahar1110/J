"""
Train irrigation recommendation models for the Flask microservice.
Creates `artifact_bundle.joblib` with classifier + regressor pipelines.
If `sample_irrigation_train.csv` is missing, a synthetic CSV is emitted first.
"""
from __future__ import annotations

import json
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.ensemble import RandomForestClassifier, RandomForestRegressor
from sklearn.metrics import classification_report, mean_absolute_error
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler

ROOT = Path(__file__).parent
CSV_PATH = ROOT / "sample_irrigation_train.csv"
ARTIFACT_PATH = ROOT / "artifact_bundle.joblib"
META_PATH = ROOT / "training_meta.json"


def synth_dataset(rows: int = 420, seed: int = 42) -> pd.DataFrame:
    rng = np.random.default_rng(seed)
    moisture = rng.normal(43, 12, rows).clip(8, 90)
    temp = rng.normal(29, 3.8, rows).clip(18, 45)
    humidity = rng.normal(61, 10, rows).clip(25, 95)
    rain = rng.uniform(5, 80, rows)
    et = rng.uniform(3.8, 7.9, rows)
    stage = rng.choice(["vegetative", "flowering", "fruiting"], size=rows, p=[0.45, 0.33, 0.22])

    moisture_need = np.select(
        [stage == "vegetative", stage == "flowering", stage == "fruiting"],
        [moisture < 41, moisture < 45, moisture < 44],
        default=False,
    )
    thermo_drive = np.maximum(0.0, temp - 34) / 12
    rain_relief = (rain / 120) ** 2
    et_drive = np.maximum(0, et - 4.9) / 4

    base_prob = moisture_need.astype(float) * 1.05 + thermo_drive + et_drive - rain_relief + rng.normal(
        0, 0.05, rows
    )
    irrigate = (base_prob + rng.uniform(-0.15, 0.15, rows) > 0.55).astype(int)

    liters = (
        rng.uniform(950, 1900, rows)
        + moisture_need.astype(float) * 1600
        + thermo_drive * 820
        + et_drive * 600
        - rain_relief * 700
        + rng.normal(0, 180, rows)
    ).clip(400, 6500)

    liters = liters * irrigate.astype(float)

    hist_trend = (moisture + rng.normal(0, 4.5, rows)).clip(5, 95)

    return pd.DataFrame(
        {
            "hist_moisture_avg48h": hist_trend,
            "moisture": moisture,
            "temp_c": temp,
            "humidity_pct": humidity,
            "rain_probability": rain,
            "et_mm": et,
            "crop_stage": stage,
            "irrigate": irrigate,
            "recommended_liters": liters,
        }
    )


def ensure_csv() -> Path:
    if CSV_PATH.exists():
        return CSV_PATH
    synth_dataset().to_csv(CSV_PATH, index=False)
    return CSV_PATH


def build_models(df: pd.DataFrame):
    features = df[
        ["hist_moisture_avg48h", "moisture", "temp_c", "humidity_pct", "rain_probability", "et_mm", "crop_stage"]
    ]
    y_cls = df["irrigate"].astype(int)
    y_liters = df["recommended_liters"].astype(float)

    X_train, X_test, y_cls_train, y_cls_test, y_lit_train, y_lit_test = train_test_split(
        features, y_cls, y_liters, test_size=0.22, stratify=y_cls, random_state=24
    )

    preprocessor = ColumnTransformer(
        transformers=[
            (
                "num",
                StandardScaler(),
                ["hist_moisture_avg48h", "moisture", "temp_c", "humidity_pct", "rain_probability", "et_mm"],
            ),
            ("cat", OneHotEncoder(handle_unknown="ignore"), ["crop_stage"]),
        ]
    )

    clf = Pipeline(
        steps=[
            ("prep", preprocessor),
            ("model", RandomForestClassifier(n_estimators=220, max_depth=14, random_state=13)),
        ]
    )
    clf.fit(X_train, y_cls_train)

    reg_prep = ColumnTransformer(
        transformers=[
            (
                "num",
                StandardScaler(),
                ["hist_moisture_avg48h", "moisture", "temp_c", "humidity_pct", "rain_probability", "et_mm"],
            ),
            ("cat", OneHotEncoder(handle_unknown="ignore"), ["crop_stage"]),
        ]
    )

    reg = Pipeline(
        steps=[
            ("prep", reg_prep),
            ("model", RandomForestRegressor(n_estimators=260, max_depth=16, random_state=17)),
        ]
    )
    reg.fit(X_train, y_lit_train)

    cls_probs = clf.predict_proba(X_test)
    irrigate_positive_idx = list(clf.classes_).index(1)
    confidence = cls_probs[:, irrigate_positive_idx].mean()

    cls_report = classification_report(y_cls_test, clf.predict(X_test), output_dict=True)
    liters_mae = mean_absolute_error(y_lit_test, reg.predict(X_test))

    meta = {
        "records": len(df),
        "classification_macro_f1": float(cls_report["macro avg"]["f1-score"]),
        "avg_positive_probability_holdout": float(confidence),
        "regression_mae_liters_holdout": float(liters_mae),
        "artifacts": ARTIFACT_PATH.name,
    }

    return clf, reg, meta


def main():
    csv_path = ensure_csv()
    df = pd.read_csv(csv_path)

    clf, reg, meta = build_models(df)

    bundle = {"classifier": clf, "regressor": reg}
    joblib.dump(bundle, ARTIFACT_PATH)
    with META_PATH.open("w", encoding="utf-8") as f:
        json.dump(meta, f, indent=2)

    print(f"Artifacts written to {ARTIFACT_PATH}")
    print(json.dumps(meta, indent=2))
    print(f"Source dataset: {csv_path}")


if __name__ == "__main__":
    main()
