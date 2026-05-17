import DarkModeRoundedIcon from "@mui/icons-material/DarkModeRounded";
import LightModeRoundedIcon from "@mui/icons-material/LightModeRounded";
import LogoutRoundedIcon from "@mui/icons-material/LogoutRounded";
import NotificationsIcon from "@mui/icons-material/Notifications";
import TroubleshootRoundedIcon from "@mui/icons-material/TroubleshootRounded";
import WaterDropRoundedIcon from "@mui/icons-material/WaterDropRounded";
import AgricultureRoundedIcon from "@mui/icons-material/AgricultureRounded";
import InsightsRoundedIcon from "@mui/icons-material/InsightsRounded";
import LanguageRoundedIcon from "@mui/icons-material/LanguageRounded";

import {
  AppBar,
  Box,
  Button,
  Chip,
  Container,
  FormControl,
  Grid,
  IconButton,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  Skeleton,
  Snackbar,
  Stack,
  Tab,
  Tabs,
  TextField,
  Toolbar,
  Tooltip,
  Typography,
} from "@mui/material";
import { jsPDF } from "jspdf";
import Papa from "papaparse";
import { SyntheticEvent, useCallback, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip as ChartTooltip,
  XAxis,
  YAxis,
} from "recharts";

import { useThemeMode } from "../context/ThemeModeContext";

import i18next from "../i18n";

import { useAuth } from "../context/AuthContext";
import { useFarmTelemetry } from "../hooks/useFarmTelemetry";
import { api } from "../lib/api";

type TabKey =
  | "overview"
  | "control"
  | "prediction"
  | "soil"
  | "community"
  | "alerts"
  | "inputs";

interface HistoryPoint {
  time: string;
  moisture?: number;
  temp?: number;
  tds?: number;
}

export default function DashboardPage() {
  const { t } = useTranslation();
  const { user, logout, farms, activeFarmId, selectFarm, token } = useAuth();
  const themeMode = useThemeMode();
  const [tab, setTab] = useState<TabKey>("overview");

  const [farm, setFarm] = useState<any>(null);
  const [predictions, setPredictions] = useState<any | null>(null);
  const [advisory, setAdvisory] = useState<any | null>(null);
  const [communityPosts, setCommunityPosts] = useState<any[]>([]);
  const [alerts, setAlerts] = useState<any[]>([]);
  const [marketPayload, setMarketPayload] = useState<any>(null);

  const [history, setHistory] = useState<HistoryPoint[]>([]);

  const [loadingFarm, setLoadingFarm] = useState(false);
  const [snack, setSnack] = useState<string | null>(null);
  const [communityBody, setCommunityBody] = useState("");
  const [forumTitle, setForumTitle] = useState("Sharing water pulses");

  const handleTabChange = (_evt: SyntheticEvent, next: string) => setTab(next as TabKey);

  const hydrateFarm = useCallback(async () => {
    if (!activeFarmId) return;
    setLoadingFarm(true);
    try {
      const res = await api.get(`/api/farms/${activeFarmId}`);
      setFarm(res.data.farm);
    } finally {
      setLoadingFarm(false);
    }
  }, [activeFarmId]);

  useEffect(() => {
    hydrateFarm().catch(() => setSnack("Could not hydrate farm."));
  }, [hydrateFarm]);

  const onTelemetry = useCallback((evt: Record<string, unknown>) => {
    const sim = (evt.simulation ?? {}) as any;
    const timestamp = evt.updatedAt ? new Date(evt.updatedAt as string) : new Date();
    const label = timestamp.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
    setFarm((prev: any) => {
      if (!prev) return prev;
      return {
        ...prev,
        simulation: sim,
        irrigation: evt.irrigation ?? prev.irrigation,
        pump: evt.pump ?? prev.pump,
        lastWeather: evt.lastWeather ?? prev.lastWeather,
      };
    });

    setHistory((prev) => {
      const point: HistoryPoint = {
        time: label,
        moisture: typeof sim.soilMoisturePct === "number" ? sim.soilMoisturePct : undefined,
        temp: typeof sim.ambientTempC === "number" ? sim.ambientTempC : undefined,
        tds: typeof sim.waterTdsPpm === "number" ? sim.waterTdsPpm : undefined,
      };
      const buffer = [...prev, point];
      return buffer.slice(-120);
    });
  }, []);

  const onSocketAlert = useCallback((doc: Record<string, unknown>) => {
    const title = (doc.title as string) ?? "Alert";
    setSnack(title);
    setAlerts((prev) => [doc, ...prev]);
  }, []);

  useFarmTelemetry(activeFarmId || undefined, token, {
    onTelemetry,
    onAlert: onSocketAlert,
  });

  useEffect(() => {
    api
      .get("/api/alerts")
      .then((res) => setAlerts(res.data.alerts ?? []))
      .catch(() => {});
  }, [activeFarmId, tab]);

  useEffect(() => {
    if (tab !== "community") return;
    api
      .get("/api/community/posts")
      .then((res) => setCommunityPosts(res.data.posts ?? []))
      .catch(() => setSnack("Unable to refresh community."));
  }, [tab]);

  useEffect(() => {
    if (tab !== "inputs") return;
    api
      .get("/api/market/mock-prices")
      .then((res) => setMarketPayload(res.data))
      .catch(() => setSnack("Market feed offline."));
  }, [tab]);

  useEffect(() => {
    if (tab !== "soil" || !activeFarmId) return;
    api.get(`/api/farms/${activeFarmId}/advisory/soil`).then((res) => setAdvisory(res.data)).catch(() => {});
  }, [tab, activeFarmId]);

  const weatherLine = farm?.lastWeather?.description ?? "—";

  async function toggleMode(next: "manual" | "auto") {
    if (!activeFarmId) return;
    await api.post(`/api/farms/${activeFarmId}/irrigation/mode`, { mode: next });
    await hydrateFarm();
  }

  async function manualPulse(action: "start" | "stop") {
    if (!activeFarmId) return;
    await api.post(`/api/farms/${activeFarmId}/irrigation/manual`, { action });
    await hydrateFarm();
  }

  async function invokePrediction() {
    if (!activeFarmId) return;
    try {
      const res = await api.post(`/api/farms/${activeFarmId}/predict`);
      setPredictions(res.data);
    } catch (err: any) {
      const msg =
        err?.response?.data?.message ||
        err?.response?.data?.detail ||
        "Prediction failed — ensure Flask micro-service is trained and running.";
      setSnack(typeof msg === "string" ? msg : "Prediction unavailable.");
    }
  }

  async function persistLocale(nextLng: string) {
    await i18next.changeLanguage(nextLng);
    localStorage.setItem("preferred_lang", nextLng);
    try {
      await api.patch(`/api/users/me`, { locale: nextLng });
    } catch {
      /* optional */
    }
  }

  async function publishCommunityTopic() {
    if (!communityBody.trim() || !activeFarmId) return;
    await api.post("/api/community/posts", {
      farmId: activeFarmId,
      title: forumTitle || "Farm update",
      body: communityBody,
      tags: ["water", "community"],
    });
    const res = await api.get("/api/community/posts");
    setCommunityPosts(res.data.posts ?? []);
    setCommunityBody("");
    setSnack("Shared with community cohort.");
  }

  const chartData = useMemo(() => history, [history]);

  function exportCsv() {
    const csv = Papa.unparse(chartData);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `irrigation-history-${activeFarmId}.csv`;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  function exportPdf() {
    const doc = new jsPDF({ unit: "pt", format: "a4" });
    doc.setFontSize(14);
    doc.text("Solar irrigation intelligence dossier", 40, 50);
    doc.setFontSize(10);
    const lines = [
      `Farm: ${farm?.name ?? "unknown"}`,
      `Status: ${farm?.irrigation?.status ?? "?"} (${farm?.irrigation?.mode ?? "?"})`,
      `Moisture: ${farm?.simulation?.soilMoisturePct ?? "?"}%`,
      `TDS: ${farm?.simulation?.waterTdsPpm ?? "?"} ppm`,
      `Ambient: ${farm?.simulation?.ambientTempC ?? "?"}°C`,
      `Weather: ${weatherLine}`,
    ];
    doc.text(lines, 40, 80);
    doc.save(`irrigation-report-${activeFarmId}.pdf`);
  }

  const irrigationStatus = farm?.irrigation?.status ?? "—";
  const pumpState = farm?.pump?.state ?? "—";

  return (
    <Box className="min-h-screen bg-inherit">
      <AppBar position="sticky" color="inherit" elevation={1}>
        <Toolbar>
          <Stack direction="row" spacing={1} alignItems="center" sx={{ flexGrow: 1 }}>
            <AgricultureRoundedIcon color="primary" />
            <Typography variant="h6" fontWeight={700}>
              {t("app.title")}
            </Typography>
            <Chip size="small" label={user?.role === "admin" ? "Admin" : "Farmer"} color="primary" variant="outlined" />
          </Stack>
          <FormControl size="small" sx={{ minWidth: 190, mr: 2 }}>
            <InputLabel id="farm-select">{t("dashboard.select_farm")}</InputLabel>
            <Select
              labelId="farm-select"
              label={t("dashboard.select_farm")}
              value={activeFarmId ?? ""}
              onChange={(evt) => selectFarm(evt.target.value as string)}
            >
              {farms.map((plot) => (
                <MenuItem key={plot._id} value={plot._id}>
                  {plot.name}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
          <Tooltip title="Language">
            <IconButton onClick={() => persistLocale(i18next.language === "kn" ? "en" : "kn")}>
              <LanguageRoundedIcon />
            </IconButton>
          </Tooltip>
          <Tooltip title="Theme">
            <IconButton onClick={() => themeMode.toggle()}>
              {themeMode.mode === "dark" ? <LightModeRoundedIcon /> : <DarkModeRoundedIcon />}
            </IconButton>
          </Tooltip>
          <IconButton onClick={logout} color="inherit">
            <LogoutRoundedIcon />
          </IconButton>
        </Toolbar>
        <Tabs value={tab} onChange={handleTabChange} variant="scrollable" scrollButtons="auto">
          <Tab value="overview" label={t("nav.dashboard")} icon={<InsightsRoundedIcon />} iconPosition="start" />
          <Tab value="control" label={t("nav.control")} icon={<WaterDropRoundedIcon />} iconPosition="start" />
          <Tab value="prediction" label={t("nav.ai")} icon={<TroubleshootRoundedIcon />} iconPosition="start" />
          <Tab value="soil" label={t("nav.soil")} icon={<AgricultureRoundedIcon />} iconPosition="start" />
          <Tab value="community" label={t("nav.community")} />
          <Tab value="alerts" icon={<NotificationsIcon />} iconPosition="start" label={t("nav.alerts")} />
          <Tab value="inputs" label={t("nav.market")} />
        </Tabs>
      </AppBar>

      <Container maxWidth="lg" sx={{ py: 3 }}>
        {loadingFarm && <Skeleton height={180} sx={{ mb: 2 }} />}
        {tab === "overview" && (
          <Stack spacing={3}>
            <Typography variant="h5">
              {t("dashboard.realtime_band")} — {farm?.name}
            </Typography>
            <Grid container spacing={2}>
              {[
                {
                  label: "Soil moisture",
                  value: `${farm?.simulation?.soilMoisturePct?.toFixed?.(1) ?? "—"} %`,
                  helper: t("tool.moisture"),
                },
                {
                  label: "Soil pH",
                  value: farm?.simulation?.soilPh?.toFixed?.(2) ?? "—",
                },
                {
                  label: "Water TDS",
                  value: `${farm?.simulation?.waterTdsPpm?.toFixed?.(0) ?? "—"} ppm`,
                  helper: t("tool.tds"),
                },
                {
                  label: "Ambient",
                  value: `${farm?.simulation?.ambientTempC?.toFixed?.(1) ?? "—"} °C / ${farm?.simulation?.humidityPct?.toFixed?.(0) ?? "—"}% RH`,
                },
                {
                  label: "Solar field",
                  value: `${farm?.simulation?.solarVoltageV?.toFixed?.(1) ?? "—"} V · ${farm?.simulation?.solarCurrentA?.toFixed?.(2) ?? "—"} A`,
                },
                {
                  label: "Tank / pump level",
                  value: `${farm?.simulation?.tankLevelPct?.toFixed?.(0) ?? "—"}% tank · ${farm?.simulation?.pumpWaterLevelPct?.toFixed?.(0) ?? "—"}% pump`,
                },
              ].map((card) => (
                <Grid item xs={12} sm={6} md={4} key={card.label}>
                  <Paper sx={{ p: 2, height: "100%" }}>
                    <Stack spacing={1}>
                      <Typography variant="subtitle2" color="text.secondary">
                        {card.label}
                      </Typography>
                      <Tooltip title={card.helper ?? ""}>
                        <Typography variant="h5">{card.value}</Typography>
                      </Tooltip>
                    </Stack>
                  </Paper>
                </Grid>
              ))}
            </Grid>
            <Paper sx={{ p: 2 }}>
              <Stack direction={{ xs: "column", md: "row" }} spacing={3}>
                <Box flex={1}>
                  <Typography variant="subtitle2" gutterBottom>
                    {t("dashboard.irr_status")}
                  </Typography>
                  <Chip color="success" variant="filled" label={irrigationStatus} sx={{ mr: 1 }} />
                  <Typography variant="body2" color="text.secondary">
                    {farm?.irrigation?.skipReason}
                  </Typography>
                </Box>
                <Box flex={1}>
                  <Typography variant="subtitle2" gutterBottom>
                    {t("dashboard.pump_health")}
                  </Typography>
                  <Chip
                    label={pumpState}
                    color={
                      pumpState?.includes?.("MAINT") ? "error" : pumpState === "ALERT" ? "warning" : "success"
                    }
                  />
                  <Typography variant="body2" sx={{ mt: 1 }}>
                    {farm?.pump?.maintenanceSuggestion}
                  </Typography>
                </Box>
                <Box flex={1}>
                  <Typography variant="subtitle2">{t("dashboard.weather_stub")}</Typography>
                  <Typography variant="body1">{weatherLine}</Typography>
                  <Typography variant="body2">
                    Rain probability ({farm?.lastWeather?.rainProbabilityPct ?? "?"}%) · Temp{" "}
                    {farm?.lastWeather?.tempC?.toFixed?.(1) ?? "?"}°C ({farm?.lastWeather?.source ?? "?"})
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    OpenWeather activates when WEATHER_API_KEY is supplied (see README).
                  </Typography>
                </Box>
              </Stack>
              <DividerSection />
              <Stack direction={{ xs: "column", md: "row" }} spacing={2} sx={{ mb: 2 }}>
                <Button variant="contained" onClick={invokePrediction}>
                  {t("dashboard.ai_button")}
                </Button>
                <Button variant="outlined" onClick={exportCsv}>
                  {t("dashboard.export_csv")}
                </Button>
                <Button variant="text" onClick={exportPdf}>
                  {t("dashboard.export_pdf")}
                </Button>
              </Stack>
              <Typography variant="caption" gutterBottom sx={{ mb: 1, display: "block" }}>
                {t("dashboard.rules")}: moisture-driven automation with configurable rain skips, heat duration boosters,
                and crop-aware TDS cutoffs simulated on the backend.
              </Typography>
              <Box sx={{ height: 280 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={chartData}>
                    <CartesianGrid strokeDasharray="4 8" opacity={0.3} />
                    <XAxis dataKey="time" hide />
                    <YAxis yAxisId="left" stroke="#18815b" domain={["dataMin - 2", "dataMax + 2"]} />
                    <YAxis yAxisId="right" orientation="right" stroke="#8884d8" />
                    <ChartTooltip />
                    <Legend />
                    <Line yAxisId="left" type="monotone" dataKey="moisture" name="Moisture %" stroke="#2e7d32" dot={false} />
                    <Line yAxisId="right" type="monotone" dataKey="temp" name="Ambient °C" stroke="#ffb300" dot={false} />
                    <Line yAxisId="right" type="monotone" dataKey="tds" name="TDS ppm" stroke="#546e7a" dot={false} />
                  </LineChart>
                </ResponsiveContainer>
              </Box>
            </Paper>
          </Stack>
        )}

        {tab === "control" && (
          <Paper sx={{ p: 3 }}>
            <Typography variant="h6" gutterBottom>
              Irrigation control cockpit
            </Typography>
            <Stack direction={{ xs: "column", md: "row" }} spacing={2} sx={{ mb: 3 }}>
              <Button variant={farm?.irrigationModeDesired === "auto" ? "contained" : "outlined"} onClick={() => toggleMode("auto")}>
                Automatic (rules / AI synergy)
              </Button>
              <Button variant={farm?.irrigationModeDesired === "manual" ? "contained" : "outlined"} onClick={() => toggleMode("manual")}>
                Manual override
              </Button>
              <Typography variant="body2">
                Estimated runtime {farm?.irrigation?.runtimeHoursEst?.toFixed?.(2) ?? "—"} h · liters target{" "}
                {farm?.irrigationHistorySummary?.litersThisWeek ?? "—"} weekly actual (sim.)
              </Typography>
            </Stack>
            <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
              <Button disabled={farm?.irrigationModeDesired !== "manual"} variant="contained" onClick={() => manualPulse("start")}>
                Start cycle
              </Button>
              <Button disabled={farm?.irrigationModeDesired !== "manual"} variant="outlined" onClick={() => manualPulse("stop")}>
                Stop cycle
              </Button>
              <Typography variant="body2">
                System tracks every irrigation event on a simulated blockchain ledger to ensure water use transparency and community trust.
              </Typography>
            </Stack>
          </Paper>
        )}

        {tab === "prediction" && (
          <Paper sx={{ p: 3 }}>
            <Typography variant="h6">Predictive hydration</Typography>
            <Typography sx={{ mb: 2 }}>
              RandomForest classifier + regression stack served by Flask consumes soil, microclimate, rain outlook, ET, and crop
              staging.
            </Typography>
            <Button variant="contained" sx={{ mr: 2 }} onClick={invokePrediction}>
              Refresh outlook
            </Button>
            {predictions ? (
              <Stack spacing={1} sx={{ mt: 3 }}>
                <Typography>
                  Recommendation: <strong>{predictions.irrigate ? "IRRIGATE" : "WAIT"}</strong> (
                  {(predictions.confidence * 100).toFixed?.(1) ?? predictions.confidence}% confidence)
                </Typography>
                <Typography>Projected liters: {predictions.recommended_liters?.toFixed?.(1)}</Typography>
                <Typography>Suggested hours: {predictions.recommended_duration_hours}</Typography>
                <Typography variant="body2">{predictions.explanation}</Typography>
                <ResponsiveContainer width="100%" height={220}>
                  <LineChart
                    data={[
                      {
                        horizon: "-12h",
                        confidence: Math.max(predictions.confidence - 0.05, 0),
                      },
                      { horizon: "now", confidence: predictions.confidence },
                      {
                        horizon: "+12h",
                        confidence: Math.min(predictions.confidence + 0.05, 0.99),
                      },
                    ]}
                  >
                    <CartesianGrid strokeDasharray="3 8" opacity={0.3} />
                    <XAxis dataKey="horizon" />
                    <YAxis domain={[0, 1]} />
                    <ChartTooltip formatter={(value: number | string) => [`${(+value).toFixed(2)} certainty`, "Model"]} />
                    <Line type="monotone" dataKey="confidence" stroke="#1F5D3F" strokeWidth={3} dot />
                  </LineChart>
                </ResponsiveContainer>
              </Stack>
            ) : (
              <Typography sx={{ mt: 2 }}>Trigger a run to populate metrics.</Typography>
            )}
          </Paper>
        )}

        {tab === "soil" && (
          <Paper sx={{ p: 3 }}>
            <Typography variant="h6" gutterBottom>
              Soil + water intelligence
            </Typography>
            {advisory ? (
              <Stack spacing={2}>
                <Typography>
                  pH {advisory.ph?.toFixed?.(2)} · TDS {advisory.tds} ppm · Salinity outlook: {advisory.salinityOutlook}
                </Typography>
                {advisory.advisory?.map((line: any) => (
                  <Paper key={line.title} variant="outlined" sx={{ p: 2 }}>
                    <Typography variant="subtitle1">{line.title}</Typography>
                    <Typography variant="body2">{line.message}</Typography>
                  </Paper>
                ))}
                {advisory.waterSourceTips?.map((tip: string) => (
                  <Typography key={tip} variant="body2">
                    • {tip}
                  </Typography>
                ))}
              </Stack>
            ) : (
              <Typography>Loading advisory…</Typography>
            )}
          </Paper>
        )}

        {tab === "community" && (
          <Stack spacing={2}>
            <Paper sx={{ p: 2 }}>
              <Typography variant="h6" gutterBottom>
                Community knowledge board
              </Typography>
              <TextField fullWidth label="Topic title" value={forumTitle} onChange={(evt) => setForumTitle(evt.target.value)} sx={{ mb: 2 }} />
              <TextField
                fullWidth
                multiline
                minRows={3}
                label="Share best practice"
                value={communityBody}
                onChange={(evt) => setCommunityBody(evt.target.value)}
              />
              <Button sx={{ mt: 2 }} variant="contained" onClick={publishCommunityTopic}>
                Broadcast
              </Button>
            </Paper>
            {communityPosts.map((post) => (
              <Paper key={post._id} sx={{ p: 2 }}>
                <Typography variant="subtitle1">{post.title}</Typography>
                <Typography variant="caption" color="text.secondary">
                  {post.author?.name} · {new Date(post.createdAt).toLocaleString()}
                </Typography>
                <Typography sx={{ mt: 1 }}>{post.body}</Typography>
              </Paper>
            ))}
          </Stack>
        )}

        {tab === "alerts" && (
          <Stack spacing={2}>
            {alerts.map((alert) => (
              <Paper key={alert._id ?? alert.id} sx={{ p: 2 }}>
                <Stack direction="row" justifyContent="space-between">
                  <Typography variant="subtitle1">{alert.title}</Typography>
                  <Chip size="small" label={alert.severity} color={alert.severity === "critical" ? "error" : "default"} />
                </Stack>
                <Typography variant="body2">{alert.message}</Typography>
                <Typography variant="caption">{new Date(alert.createdAt).toLocaleString()}</Typography>
              </Paper>
            ))}
            <Button
              variant="outlined"
              onClick={() =>
                api
                  .post("/api/alerts/mock-sms", { farmId: activeFarmId, preview: "Critical pump alert" })
                  .then(() => setSnack("Mock SMS gateway acknowledged."))
              }
            >
              Simulate SMS bridge
            </Button>
          </Stack>
        )}

        {tab === "inputs" && !marketPayload && <Typography sx={{ px: 1 }}>Loading input intelligence…</Typography>}

        {tab === "inputs" && marketPayload && (
          <Stack spacing={2}>
            <Typography variant="h6">Input suggestions + crop prices (mock)</Typography>
            <Grid container spacing={2}>
              {marketPayload.inputs.map((item: any) => (
                <Grid item xs={12} md={6} key={item.sku}>
                  <Paper sx={{ p: 2 }}>
                    <Typography variant="subtitle1">{item.label}</Typography>
                    <Typography variant="h5">₹ {item.price_inr}</Typography>
                    <Typography variant="body2">{item.note}</Typography>
                  </Paper>
                </Grid>
              ))}
            </Grid>
            <Typography variant="subtitle1">Crop mandi snapshot</Typography>
            <Stack direction="row" flexWrap="wrap" gap={1}>
              {marketPayload.crops.map((crop: any) => (
                <Chip key={crop.slug} label={`${crop.slug}: ₹${crop.wholesale_inr_quintal}/q`} />
              ))}
            </Stack>
          </Stack>
        )}
      </Container>
      <Snackbar open={!!snack} autoHideDuration={6000} onClose={() => setSnack(null)} message={snack ?? ""} />
    </Box>
  );
}

function DividerSection() {
  return <Box sx={{ my: 2, borderTop: "1px solid", borderColor: "divider" }} />;
}
