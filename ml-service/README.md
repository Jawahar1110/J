## Irrigation ML Microservice (Flask + scikit-learn)

### Purpose

Hosts the capstone predictive analytics module referenced in chapter 7 of the project brief: merges soil-water balance indicators, vapour-pressure drivers, stochastic rain outlooks, ET priors per crop-stage, plus dual RandomForest learner stacks (classification “irrigate?” + regression liters/duration envelopes).

### Environment

Recommend **Python ≥ 3.10** (`numpy 2`, `pandas 2`, `sklearn ≥1.5`). On legacy interpreters upgrade pip/Python before installing requirements:

```powershell
python -m pip install --upgrade pip setuptools wheel
cd ml-service
pip install -r requirements.txt
python train_model.py
python app.py
```

Artifacts produced:

| File | Description |
| --- | --- |
| `sample_irrigation_train.csv` | Auto-generated canonical dataset (~420 labelled rows unless you vendor your own sensory logs). Includes `irrigate`, `recommended_liters`, climate features, latent historical moisture surrogate. |
| `artifact_bundle.joblib` | Pickled pipelines (`RandomForestClassifier` + `RandomForestRegressor`). |
| `training_meta.json` | Quick metrics emitted after training (`macro-F1`, mean positive-class probabilities, liters MAE). |

Environment knobs:

```
HOST=0.0.0.0
PORT=5050
ARTIFACT_NAME=artifact_bundle.joblib
FLASK_DEBUG=true   # optional
```

### Inference contract

POST `/predict` JSON body aligns with backend proxy:

```json
{
  "soilMoisture": 38.7,
  "tempC": 31.5,
  "humidityPct": 58,
  "rainProb": 42,
  "et": 5.9,
  "cropStage": "flowering",
  "histMoistureAvg48h": null
}
```

Response:

```json
{
  "irrigate": true,
  "confidence": 0.82,
  "recommended_liters": 3140,
  "recommended_duration_hours": 1.09,
  "explanation": "Model blends ..."
}
```

### Model methodology

1. **Feature matrix** – merges rolling moisture proxy (`hist_moisture_avg48h`), instantaneous moisture snapshot, dew-point influenced temperature & humidity envelopes, stochastic rain avoidance band, agronomic ET, one-hot staged crop ontology.
2. **Classifier stack** – `RandomForestClassifier` governs categorical irrigation intent; calibrated hold-out macro-F1 typically > 0.9 on synthesized corpora (`training_meta.json` records latest run).
3. **Regression head** – `RandomForestRegressor` estimates irrigation volume surrogate (litres) respecting non-negative physically bounded ranges; MAE interpreted as stochastic planning tolerance.
4. **Deployment** – both estimators encapsulated via `Pipeline` + `StandardScaler` + `OneHotEncoder` for repeatable inference preprocessing.

### Operational improvements (future roadmap)

- Integrate calibrated `CalibratedClassifierCV` once field labels outweigh synthetic mixtures.
- Explore quantile regressors / gradient boosting ensembles for sharper tail handling.
- Version artifacts with DVC or MLflow buckets for auditability mandated in community-water governance storyline.
