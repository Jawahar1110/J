import React, { useState } from 'react';
import { 
  Box, Typography, Grid, Paper, Stack, Button, Table, TableBody, TableCell, 
  TableContainer, TableHead, TableRow, Chip, IconButton, Divider, 
  LinearProgress, List, ListItem, ListItemIcon, ListItemText, Tabs, Tab, Slider 
} from '@mui/material';
import { 
  OpacityRounded as WaterIcon, 
  ThermostatRounded as TempIcon, 
  CloudRounded as RainIcon, 
  SpeedRounded as FlowIcon,
  HealthAndSafetyRounded as HealthIcon,
  TimelineRounded as HistoryIcon,
  CheckCircleRounded as OKIcon,
  WarningRounded as WarnIcon,
  ErrorRounded as ErrorIcon,
  ShoppingCartRounded as CartIcon,
  CompareArrowsRounded as CompareIcon,
  CalculateRounded as CalcIcon,
  AutoGraphRounded as TrendIcon,
  PsychologyRounded as AIClockIcon,
  NotificationsRounded as AlertIcon,
  PeopleAltRounded as CommunityIcon,
  GrassRounded as SoilIcon,
  TranslateRounded as LangIcon
} from '@mui/icons-material';
import { 
  StatCard, 
  CircularGauge, 
  LinearGauge, 
  HalfDialGauge, 
  ActionCard 
} from './AgriUI';
import { 
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, 
  BarChart, Bar, Legend, Radar, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis 
} from 'recharts';
import { jsPDF } from 'jspdf';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext';
import { useFarmData } from '../context/FarmDataContext';
import { api } from '../lib/api';

// --- MOCK DATA ---
const HISTORY_DATA = Array.from({ length: 12 }, (_, i) => ({ time: `${i}:00`, value: 200 + Math.random() * 50 }));
const COMMUNITY_RADAR = [
  { subject: 'Water Efficiency', A: 120, B: 110, fullMark: 150 },
  { subject: 'Soil Health', A: 98, B: 130, fullMark: 150 },
  { subject: 'Solar Util', A: 86, B: 130, fullMark: 150 },
  { subject: 'Crop Yield', A: 99, B: 100, fullMark: 150 },
  { subject: 'Moisture', A: 85, B: 90, fullMark: 150 },
];

// --- PAGES ---

/**
 * OVERVIEW DASHBOARD
 */
export const OverviewPage = () => {
  const { user } = useAuth();
  const { farm, history } = useFarmData();
  const { i18n } = useTranslation();

  const sim = farm?.simulation || {};
  const isHardwareConnected = !!(sim.lastTelemetryReceivedAt && (new Date().getTime() - new Date(sim.lastTelemetryReceivedAt).getTime() < 60000));
  const rainProb = farm?.lastWeather?.rainProbabilityPct ?? 0;
  const healthScore = isHardwareConnected ? 94 : 0;
  const healthLabel = isHardwareConnected ? "Excellent" : "Offline";
  const healthColor = isHardwareConnected ? "#009c54" : "#9e9e9e";

  const handleVoiceSummary = () => {
    const isKN = i18n.language === 'kn';
    const text = isKN 
      ? `ಹಲೋ ${user?.name}. ನಿಮ್ಮ ಜಮೀನಿನ ಮಣ್ಣಿನ ತೇವಾಂಶವು ${Math.round(sim.soilMoisturePct || 0)} ಪ್ರತಿಶತದಲ್ಲಿದೆ. ತಾಪಮಾನವು ${Math.round(sim.ambientTempC || 0)} ಡಿಗ್ರಿ ಆಗಿದೆ. ಮಳೆಯ ಸಂಭವನೀಯತೆ ${rainProb} ಪ್ರತಿಶತವಾಗಿದೆ.`
      : `Hello ${user?.name}. Your farm's soil moisture is at ${Math.round(sim.soilMoisturePct || 0)} percent. The temperature is ${Math.round(sim.ambientTempC || 0)} degrees. Rain probability is ${rainProb} percent.`;
    
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = isKN ? 'kn-IN' : 'en-US';
    window.speechSynthesis.speak(utterance);
  };

  const handleExportPDF = () => {
    const doc = new jsPDF();
    doc.setFontSize(22);
    doc.setTextColor(0, 156, 84);
    doc.text('AgriSmart Farm Health Report', 20, 20);
    
    doc.setFontSize(12);
    doc.setTextColor(100, 100, 100);
    doc.text(`Generated on: ${new Date().toLocaleString()}`, 20, 30);
    doc.text(`Farm Owner: ${user?.name}`, 20, 37);
    doc.text(`Location: ${user?.location || 'Hassan'}`, 20, 44);
    
    doc.setDrawColor(200, 200, 200);
    doc.line(20, 50, 190, 50);

    doc.setFontSize(14);
    doc.setTextColor(0, 0, 0);
    doc.text('Core Telemetry Summary', 20, 60);
    
    doc.setFontSize(11);
    doc.text(`• Soil Moisture: ${(sim.soilMoisturePct || 0).toFixed(1)}%`, 25, 70);
    doc.text(`• Temperature: ${(sim.ambientTempC || 0).toFixed(1)}°C`, 25, 77);
    doc.text(`• Humidity: ${(sim.humidityPct || 0).toFixed(1)}%`, 25, 84);
    doc.text(`• Water Quality (TDS): ${(sim.waterTdsPpm || 0).toFixed(0)} ppm`, 25, 91);
    doc.text(`• System Health Score: ${healthScore}%`, 25, 98);

    doc.save(`${user?.farmName}_Report.pdf`);
  };

  return (
    <Box>
      <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 3 }}>
        <Box>
           <Typography variant="h5" fontWeight={800}>Farm Overview</Typography>
           <Typography variant="body2" color="text.secondary">Real-time diagnostics for {user?.farmName}</Typography>
        </Box>
        <Stack direction="row" spacing={2}>
           <Button 
             variant="outlined" 
             startIcon={<LangIcon sx={{ color: '#009c54' }} />} 
             onClick={handleVoiceSummary}
             sx={{ borderRadius: 2, borderColor: '#009c54', color: '#009c54', fontWeight: 700 }}
           >
             Listen to Status
           </Button>
           <Button 
             variant="contained" 
             startIcon={<HistoryIcon />} 
             onClick={handleExportPDF}
             sx={{ borderRadius: 2, bgcolor: '#009c54', fontWeight: 700 }}
           >
             Export Report
           </Button>
        </Stack>
      </Stack>

      <Grid container spacing={3}>
        <Grid item xs={12} md={3}><StatCard title="Soil Moisture" value={`${(sim.soilMoisturePct || 0).toFixed(1)}%`} icon={WaterIcon} color="#009c54" /></Grid>
        <Grid item xs={12} md={3}><StatCard title="Temperature" value={`${(sim.ambientTempC || 0).toFixed(1)}°C`} icon={TempIcon} color="#ff9800" /></Grid>
        <Grid item xs={12} md={3}><StatCard title="Humidity" value={`${(sim.humidityPct || 0).toFixed(1)}%`} icon={HistoryIcon} color="#2196f3" /></Grid>
        <Grid item xs={12} md={3}><StatCard title="Rain Probability" value={`${rainProb}%`} icon={RainIcon} color="#3f51b5" /></Grid>
        
        <Grid item xs={12} md={8}>
          <Paper elevation={0} sx={{ p: 3, borderRadius: 4, border: '1px solid #eee' }}>
            <Typography variant="h6" fontWeight={700} sx={{ mb: 3 }}>Moisture History</Typography>
            <Box sx={{ height: 300 }}>
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={history}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="time" />
                  <YAxis />
                  <Tooltip />
                  <Line type="monotone" dataKey="moisture" stroke="#009c54" strokeWidth={3} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </Box>
          </Paper>
        </Grid>
        
        <Grid item xs={12} md={4}>
           <Paper elevation={0} sx={{ p: 3, borderRadius: 4, border: '1px solid #eee', height: '100%' }}>
              <Typography variant="h6" fontWeight={700} sx={{ mb: 3 }}>System Health</Typography>
              <Stack spacing={3}>
                 <CircularGauge value={healthScore} label={healthLabel} unit="%" color={healthColor} />
                 <Divider />
                 <Typography variant="body2" color="text.secondary">
                   {isHardwareConnected ? "All systems are operating within optimal parameters." : "Hardware is currently offline. Please power on your ESP32 node."}
                   <br />
                   Active Farm: {user?.farmName}
                 </Typography>
              </Stack>
           </Paper>
        </Grid>
      </Grid>
    </Box>
  );
};

/**
 * SOIL ADVISORY
 */
export const SoilAdvisoryPage = () => {
  const { farm } = useFarmData();
  const sim = farm?.simulation || {};
  
  const isKN = useTranslation().i18n.language === 'kn';
  const isHardwareConnected = !!(sim.lastTelemetryReceivedAt && (new Date().getTime() - new Date(sim.lastTelemetryReceivedAt).getTime() < 60000));
  
  const ph = isHardwareConnected ? (typeof sim.soilPh === 'number' ? Number(sim.soilPh.toFixed(1)) : 0) : 0;
  const nVal = isHardwareConnected ? (typeof sim.npkN === 'number' ? Number(sim.npkN.toFixed(1)) : 0) : 0;
  const pVal = isHardwareConnected ? (typeof sim.npkP === 'number' ? Number(sim.npkP.toFixed(1)) : 0) : 0;
  const kVal = isHardwareConnected ? (typeof sim.npkK === 'number' ? Number(sim.npkK.toFixed(1)) : 0) : 0;

  const phLabel = !isHardwareConnected ? (isKN ? "ಆಫ್‌ಲೈನ್" : "Offline") : ph > 7.5 ? (isKN ? "ಕ್ಷಾರೀಯ" : "Alkaline") : ph < 6.5 ? (isKN ? "ಆಮ್ಲೀಯ" : "Acidic") : (isKN ? "ಅತ್ಯುತ್ತಮ" : "Optimal");
  const phColor = !isHardwareConnected ? "#9e9e9e" : ph > 7.5 ? "#f44336" : ph < 6.5 ? "#ff9800" : "#009c54";

  return (
    <Box>
       <Grid container spacing={3}>
          <Grid item xs={12} md={4}>
             <Paper elevation={0} sx={{ p: 3, borderRadius: 4, border: '1px solid #eee' }}>
                <Typography variant="subtitle2" fontWeight={700} color="text.secondary" sx={{ mb: 2 }}>Current pH Level</Typography>
                <CircularGauge 
                  value={ph} 
                  max={14} 
                  label={phLabel} 
                  unit="pH" 
                  color={phColor} 
                />
                <Typography variant="caption" sx={{ mt: 2, display: 'block', textAlign: 'center' }}>
                  Optimal for: {farm?.cropSlug ? farm.cropSlug.toUpperCase() : 'Rice'}
                </Typography>
             </Paper>
          </Grid>
          <Grid item xs={12} md={8}>
             <Paper elevation={0} sx={{ p: 3, borderRadius: 4, border: '1px solid #eee', height: '100%' }}>
                <Typography variant="h6" fontWeight={700} sx={{ mb: 2 }}>Nutrient Breakdown</Typography>
                <Stack spacing={2}>
                   <LinearGauge value={nVal} max={120} label="Nitrogen (N)" unit="mg/kg" ranges={[{start: 0, end: 1, color: '#9e9e9e', label: 'Offline'}, {start: 1, end: 30, color: '#ff9800', label: 'Low'}, {start: 30, end: 90, color: '#009c54', label: 'Optimal'}, {start: 90, end: 120, color: '#f44336', label: 'Excess'}]} />
                   <LinearGauge value={pVal} max={60} label="Phosphorus (P)" unit="mg/kg" ranges={[{start: 0, end: 1, color: '#9e9e9e', label: 'Offline'}, {start: 1, end: 15, color: '#ff9800', label: 'Low'}, {start: 15, end: 45, color: '#009c54', label: 'Optimal'}, {start: 45, end: 60, color: '#f44336', label: 'Excess'}]} />
                   <LinearGauge value={kVal} max={80} label="Potassium (K)" unit="mg/kg" ranges={[{start: 0, end: 1, color: '#9e9e9e', label: 'Offline'}, {start: 1, end: 20, color: '#ff9800', label: 'Low'}, {start: 20, end: 60, color: '#009c54', label: 'Optimal'}, {start: 60, end: 80, color: '#f44336', label: 'Excess'}]} />
                </Stack>
             </Paper>
          </Grid>
       </Grid>
    </Box>
  );
};

export const WaterQualityPage = () => {
  const { farm } = useFarmData();
  const sim = farm?.simulation || {};
  
  const isKN = useTranslation().i18n.language === 'kn';
  const isHardwareConnected = !!(sim.lastTelemetryReceivedAt && (new Date().getTime() - new Date(sim.lastTelemetryReceivedAt).getTime() < 60000));
  
  const tds = isHardwareConnected ? (sim.waterTdsPpm || 0) : 0;
  const ecVal = isHardwareConnected ? (tds === 0 ? 0 : Number((tds / 640).toFixed(2))) : 0;

  const tdsLabel = !isHardwareConnected ? (isKN ? "ಆಫ್‌ಲೈನ್" : "Offline") : tds < 300 ? (isKN ? "ಅತ್ಯುತ್ತಮ" : "Excellent") : (isKN ? "ನ್ಯಾಯೋಚಿತ" : "Fair");
  const tdsColor = !isHardwareConnected ? "#9e9e9e" : tds < 300 ? "#009c54" : "#ff9800";

  return (
    <Box>
       <Grid container spacing={3}>
          <Grid item xs={12} md={6}>
             <Paper elevation={0} sx={{ p: 3, borderRadius: 4, border: '1px solid #eee' }}>
                <Typography variant="h6" fontWeight={700} sx={{ mb: 3 }}>TDS Content (Total Dissolved Solids)</Typography>
                <CircularGauge 
                  value={Math.round(tds)} 
                  max={1000} 
                  label={tdsLabel} 
                  unit="ppm" 
                  color={tdsColor} 
                />
             </Paper>
          </Grid>
          <Grid item xs={12} md={6}>
             <Paper elevation={0} sx={{ p: 3, borderRadius: 4, border: '1px solid #eee', height: '100%' }}>
                <Typography variant="h6" fontWeight={700} sx={{ mb: 2 }}>Salinity Index</Typography>
                <LinearGauge value={ecVal} max={2.0} label="Electrical Conductivity" unit="dS/m" />
                <Divider sx={{ my: 2 }} />
                <Typography variant="body2" color="text.secondary">
                  {isHardwareConnected ? (tds < 300 ? "Low salinity detected. No risk of soil degradation from irrigation water." : "Elevated minerals found. Monitor for potential crusting.") : "Hardware is currently offline. Power on ESP32 node to measure EC levels."}
                </Typography>
             </Paper>
          </Grid>
       </Grid>
    </Box>
  );
};

/**
 * PUMP HEALTH
 */
export const PumpHealthPage = () => {
  const { farm } = useFarmData();
  const pump = farm?.pump || {};
  const sim = farm?.simulation || {};

  const isHardwareConnected = !!(sim.lastTelemetryReceivedAt && (new Date().getTime() - new Date(sim.lastTelemetryReceivedAt).getTime() < 60000));

  // Formatted values with strict numeric type handling to avoid decimal overlapping
  const currentAmps = isHardwareConnected ? (typeof pump.currentAmps === 'number' ? Number(pump.currentAmps.toFixed(2)) : 0) : 0;
  const voltage = isHardwareConnected ? (typeof sim.solarVoltageV === 'number' ? Number(sim.solarVoltageV.toFixed(1)) : 0) : 0;
  const motorTemp = isHardwareConnected ? (typeof pump.motorTempC === 'number' ? Number(pump.motorTempC.toFixed(1)) : 0) : 0;

  // Map vibration level
  let vibrationLevel = 0;
  if (isHardwareConnected) {
    if (pump.vibration === 'medium') vibrationLevel = 4.8;
    else if (pump.vibration === 'high') vibrationLevel = 8.6;
    else vibrationLevel = 1.2;
  }

  const vibrationLabel = isHardwareConnected ? (pump.vibration ? pump.vibration.charAt(0).toUpperCase() + pump.vibration.slice(1) : "Low") : "Offline";

  return (
    <Box>
       <Grid container spacing={3}>
          <Grid item xs={12} md={8}>
             <Paper elevation={0} sx={{ p: 3, borderRadius: 4, border: '1px solid #eee' }}>
                <Typography variant="h6" fontWeight={700} sx={{ mb: 3 }}>Motor Performance</Typography>
                <Stack direction="row" spacing={2}>
                   <HalfDialGauge value={currentAmps} max={20} label="CURRENT" unit="Amps" subLabel={isHardwareConnected ? "Stable" : "Offline"} />
                   <HalfDialGauge value={voltage} max={50} label="VOLTAGE" unit="V" color="#ff9800" subLabel={isHardwareConnected ? "Solar Powered" : "Offline"} />
                   <HalfDialGauge value={motorTemp} max={100} label="TEMP" unit="°C" color="#f44336" subLabel={isHardwareConnected ? "Motor Core" : "Offline"} />
                </Stack>
             </Paper>
          </Grid>
          <Grid item xs={12} md={4}>
             <Paper elevation={0} sx={{ p: 3, borderRadius: 4, border: '1px solid #eee', height: '100%' }}>
                <Typography variant="h6" fontWeight={700} sx={{ mb: 2 }}>Vibration Analysis</Typography>
                <CircularGauge value={vibrationLevel} max={10} label={vibrationLabel} unit="Hz" color={!isHardwareConnected ? "#9e9e9e" : vibrationLevel > 6 ? "#f44336" : vibrationLevel > 3 ? "#ff9800" : "#009c54"} />
                <Typography variant="caption" sx={{ mt: 2, display: 'block', textAlign: 'center' }}>
                  {!isHardwareConnected ? "Hardware is currently offline." : pump.state === 'MAINTENANCE_REQUIRED' ? "Bearing maintenance suggestion raised" : "Healthy bearing state detected"}
                </Typography>
             </Paper>
          </Grid>
       </Grid>
    </Box>
  );
};

/**
 * MARKET
 */
export const MarketPage = () => {
  const [cart, setCart] = useState<{title: string, price: number}[]>([]);
  const [checkoutSuccess, setCheckoutSuccess] = useState(false);

  const handleAddToCart = (title: string, priceStr: string) => {
    const price = parseInt(priceStr.replace(/[^0-9]/g, ''));
    setCart([...cart, { title, price }]);
    setCheckoutSuccess(false);
  };

  const handleCheckout = () => {
    setCheckoutSuccess(true);
    setCart([]);
    // In a real app, this would call a backend API to create an order
  };

  const totalCost = cart.reduce((sum, item) => sum + item.price, 0);

  return (
    <Box>
      {checkoutSuccess && (
        <Paper elevation={0} sx={{ p: 2, mb: 3, borderRadius: 3, bgcolor: '#e8f5e9', border: '1px solid #c8e6c9', color: '#2e7d32', textAlign: 'center' }}>
          <Typography variant="body1" fontWeight={700}>🎉 Order Placed Successfully!</Typography>
          <Typography variant="body2">Your agricultural inputs will be delivered to your farm shortly.</Typography>
        </Paper>
      )}
      <Grid container spacing={3}>
        <Grid item xs={12}>
          <Paper elevation={0} sx={{ p: 2, borderRadius: 3, bgcolor: '#fffef2', border: '1px solid #ffe57f', mb: 1 }}>
            <Typography variant="body2" fontWeight={700} color="#fbc02d">
              🏆 Recommended for Your Soil (pH: 7.1, Crop: Rice)
            </Typography>
            <Typography variant="caption" color="text.secondary">Based on your current soil conditions</Typography>
            <Stack direction="row" spacing={1} sx={{ mt: 1 }}>
              {['Urea', 'DAP', 'NPK'].map(c => <Chip key={c} label={c} size="small" variant="outlined" />)}
            </Stack>
          </Paper>
        </Grid>
        {[
          { title: 'Agricultural Lime', price: '₹850', subValue: 'per ton', category: 'Fertilizer' },
          { title: 'Gypsum', price: '₹1,200', subValue: 'per ton', category: 'Fertilizer' },
          { title: 'Urea', price: '₹320', subValue: 'per 50kg bag', category: 'Fertilizer' },
          { title: 'DAP', price: '₹1,350', subValue: 'per 50kg bag', category: 'Fertilizer' },
          { title: 'NPK 10:26:26', price: '₹1,470', subValue: 'per 50kg bag', category: 'Fertilizer' },
          { title: 'Organic Compost', price: '₹450', subValue: 'per ton', category: 'Fertilizer' },
        ].map((p, i) => (
          <Grid item xs={12} sm={6} md={4} key={i}>
            <ActionCard 
              {...p} 
              icon={CartIcon} 
              onClick={() => handleAddToCart(p.title, p.price)}
            />
          </Grid>
        ))}
        <Grid item xs={12} md={8}>
          <Paper elevation={0} sx={{ p: 3, borderRadius: 4, border: '1px solid #eee' }}>
            <Typography variant="h6" fontWeight={700} sx={{ mb: 3 }}>Price Trends (Last 7 Days)</Typography>
            <Box sx={{ height: 250 }}>
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={HISTORY_DATA}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="time" />
                  <YAxis />
                  <Tooltip />
                  <Line type="monotone" dataKey="value" stroke="#009c54" strokeWidth={2} />
                </LineChart>
              </ResponsiveContainer>
            </Box>
          </Paper>
        </Grid>
        <Grid item xs={12} md={4}>
          <Paper elevation={0} sx={{ p: 3, borderRadius: 4, border: '1px solid #eee', height: '100%' }}>
            <Typography variant="h6" fontWeight={700} sx={{ mb: 2 }}>Cost Calculator</Typography>
            <Stack spacing={2}>
              <Typography variant="body2" color="text.secondary">
                {cart.length > 0 ? `${cart.length} items added` : 'Add items to calculate total cost'}
              </Typography>
              <Box sx={{ p: 2, borderRadius: 3, bgcolor: '#f8faf9', textAlign: 'center' }}>
                <CalcIcon sx={{ fontSize: 40, color: totalCost > 0 ? '#009c54' : '#ccc', mb: 1 }} />
                <Typography variant="h5" fontWeight={800} color="#009c54">₹{totalCost.toLocaleString()}</Typography>
              </Box>
              <Button 
                variant="contained" 
                fullWidth 
                disabled={cart.length === 0}
                onClick={handleCheckout}
                sx={{ bgcolor: '#009c54', borderRadius: 2, '&:disabled': { bgcolor: '#eee' } }}
              >
                Checkout
              </Button>
              {cart.length > 0 && (
                <Button size="small" color="error" onClick={() => setCart([])}>Clear Cart</Button>
              )}
            </Stack>
          </Paper>
        </Grid>
      </Grid>
    </Box>
  );
};

/**
 * COMMUNITY
 */
export const CommunityPage = () => (
  <Box>
    <Grid container spacing={3}>
       <Grid item xs={12} md={3}><StatCard title="Total Farms" value="8" icon={CommunityIcon} color="#009c54" /></Grid>
       <Grid item xs={12} md={3}><StatCard title="Total Water Saved" value="38,301L" icon={WaterIcon} color="#2196f3" /></Grid>
       <Grid item xs={12} md={3}><StatCard title="Avg Efficiency" value="74.2%" icon={TrendIcon} color="#ff9800" /></Grid>
       <Grid item xs={12} md={3}><StatCard title="Avg Soil Health" value="73.7" icon={SoilIcon} color="#4caf50" /></Grid>

       <Grid item xs={12} md={6}>
          <Paper elevation={0} sx={{ p: 3, borderRadius: 4, border: '1px solid #eee' }}>
             <Typography variant="h6" fontWeight={700} sx={{ mb: 3 }}>Water Saver Awards</Typography>
             <Stack spacing={2}>
                {[
                  { name: 'Golden Harvest', owner: 'Anitha Reddy', score: 94 },
                  { name: 'EcoFarm Solutions', owner: 'Suresh Babu', score: 88 },
                  { name: 'Green Valley', owner: 'Rajesh Kumar', score: 82 }
                ].map((a, i) => (
                  <Stack key={i} direction="row" justifyContent="space-between" alignItems="center" sx={{ p: 2, borderRadius: 3, bgcolor: i === 0 ? '#fffef2' : '#f8faf9', border: i === 0 ? '1px solid #ffe57f' : '1px solid transparent' }}>
                     <Stack direction="row" spacing={2} alignItems="center">
                        <Box sx={{ p: 1, borderRadius: 1.5, bgcolor: i === 0 ? '#ffecb3' : '#eee' }}>
                           <HealthIcon sx={{ color: i === 0 ? '#ff9800' : '#757575' }} />
                        </Box>
                        <Box>
                           <Typography variant="subtitle2" fontWeight={700}>{a.name}</Typography>
                           <Typography variant="caption" color="text.secondary">{a.owner}</Typography>
                        </Box>
                     </Stack>
                     <Typography variant="h6" fontWeight={700} color="#009c54">{a.score}%</Typography>
                  </Stack>
                ))}
             </Stack>
          </Paper>
       </Grid>

       <Grid item xs={12} md={6}>
          <Paper elevation={0} sx={{ p: 3, borderRadius: 4, border: '1px solid #eee', height: '100%' }}>
             <Typography variant="h6" fontWeight={700} sx={{ mb: 2 }}>Community Resources</Typography>
             <Stack spacing={3}>
                <Box>
                   <Stack direction="row" justifyContent="space-between" sx={{ mb: 1 }}>
                      <Typography variant="body2" fontWeight={600}>Community Water Tank Usage</Typography>
                      <Typography variant="body2" fontWeight={700}>78%</Typography>
                   </Stack>
                   <LinearProgress variant="determinate" value={78} sx={{ height: 10, borderRadius: 5, bgcolor: '#eee', '& .MuiLinearProgress-bar': { bgcolor: '#2196f3' } }} />
                </Box>
                <Grid container spacing={2}>
                   <Grid item xs={6}>
                      <Box sx={{ p: 2, borderRadius: 3, bgcolor: '#f8faf9' }}>
                         <Typography variant="caption" color="text.secondary">Solar Grid Status</Typography>
                         <Typography variant="h6" fontWeight={700} color="#009c54">92% Healthy</Typography>
                      </Box>
                   </Grid>
                   <Grid item xs={6}>
                      <Box sx={{ p: 2, borderRadius: 3, bgcolor: '#f8faf9' }}>
                         <Typography variant="caption" color="text.secondary">Equipment Sharing</Typography>
                         <Typography variant="h6" fontWeight={700} color="#3f51b5">3 items available</Typography>
                      </Box>
                   </Grid>
                </Grid>
             </Stack>
          </Paper>
       </Grid>

       <Grid item xs={12}>
          <Paper elevation={0} sx={{ p: 3, borderRadius: 4, border: '1px solid #eee' }}>
             <Typography variant="h6" fontWeight={700} sx={{ mb: 2 }}>Farm Comparison</Typography>
             <TableContainer>
                <Table size="small">
                   <TableHead>
                      <TableRow>
                         <TableCell sx={{ fontWeight: 700 }}>Farm Name</TableCell>
                         <TableCell sx={{ fontWeight: 700 }}>Crop</TableCell>
                         <TableCell sx={{ fontWeight: 700 }}>Area</TableCell>
                         <TableCell sx={{ fontWeight: 700 }}>Water Usage</TableCell>
                         <TableCell sx={{ fontWeight: 700 }}>Efficiency</TableCell>
                         <TableCell sx={{ fontWeight: 700 }}>Soil Health</TableCell>
                      </TableRow>
                   </TableHead>
                   <TableBody>
                      {[
                        { name: 'Golden Harvest', crop: 'Maize', area: '3 ac', water: '9,385L', eff: '80.3%', soil: '92.4' },
                        { name: 'EcoFarm Solutions', crop: 'Cotton', area: '5.8 ac', water: '19,143L', eff: '79.8%', soil: '78' },
                        { name: 'Green Valley Farm', crop: 'Rice', area: '6.3 ac', water: '29,157L', eff: '79%', soil: '69.4' },
                      ].map((f, i) => (
                        <TableRow key={i}>
                           <TableCell sx={{ fontWeight: 700 }}>{f.name}</TableCell>
                           <TableCell>{f.crop}</TableCell>
                           <TableCell>{f.area}</TableCell>
                           <TableCell>{f.water}</TableCell>
                           <TableCell sx={{ color: "#009c54", fontWeight: 700 }}>{f.eff}</TableCell>
                           <TableCell><Chip label={f.soil} size="small" sx={{ bgcolor: '#e8f5e9' }} /></TableCell>
                        </TableRow>
                      ))}
                   </TableBody>
                </Table>
             </TableContainer>
          </Paper>
       </Grid>

       <Grid item xs={12} md={6}>
          <Paper elevation={0} sx={{ p: 3, borderRadius: 4, border: '1px solid #eee' }}>
             <Typography variant="h6" fontWeight={700} sx={{ mb: 3 }}>Radar Comparison</Typography>
             <Box sx={{ height: 300 }}>
                <ResponsiveContainer width="100%" height="100%">
                   <RadarChart data={COMMUNITY_RADAR}>
                      <PolarGrid />
                      <PolarAngleAxis dataKey="subject" />
                      <Radar name="A" dataKey="A" stroke="#009c54" fill="#009c54" fillOpacity={0.6} />
                   </RadarChart>
                </ResponsiveContainer>
             </Box>
          </Paper>
       </Grid>
       
       <Grid item xs={12} md={6}>
          <Paper elevation={0} sx={{ p: 3, borderRadius: 4, border: '1px solid #eee' }}>
             <Typography variant="h6" fontWeight={700} sx={{ mb: 3 }}>Community Tips</Typography>
             <Grid container spacing={2}>
                {[
                  { title: 'Optimize Timing', desc: 'Water early morning to reduce loss.', color: '#e3f2fd' },
                  { title: 'Monitor Regularly', desc: 'Use sensors to avoid over-irrigation.', color: '#e8f5e9' },
                  { title: 'Mulching Techniques', desc: 'Apply mulch to retain soil moisture.', color: '#fff3e0' },
                  { title: 'Solar Panel Care', desc: 'Keep panels clean for max energy.', color: '#f3e5f5' }
                ].map((tip, i) => (
                  <Grid item xs={6} key={i}>
                     <Box sx={{ p: 2, borderRadius: 3, bgcolor: tip.color, height: '100%' }}>
                        <Typography variant="subtitle2" fontWeight={700}>{tip.title}</Typography>
                        <Typography variant="caption" sx={{ mt: 1, display: 'block' }}>{tip.desc}</Typography>
                     </Box>
                  </Grid>
                ))}
             </Grid>
          </Paper>
       </Grid>
    </Grid>
  </Box>
);

/**
 * DECISION ENGINE (AI Prediction)
 */
export const DecisionEnginePage = () => {
  const { farm } = useFarmData();
  const [loading, setLoading] = useState(false);
  const [prediction, setPrediction] = useState<any | null>(null);
  const [error, setError] = useState<string | null>(null);

  const sim = farm?.simulation || {};
  const isHardwareConnected = !!(sim.lastTelemetryReceivedAt && (new Date().getTime() - new Date(sim.lastTelemetryReceivedAt).getTime() < 60000));
  const rainProb = farm?.lastWeather?.rainProbabilityPct ?? 0;

  const runPrediction = async () => {
    if (!farm?._id) return;
    setLoading(true);
    setPrediction(null);
    setError(null);
    try {
      const res = await api.post(`/api/farms/${farm._id}/predict`);
      setPrediction(res.data);
    } catch (err: any) {
      console.error(err);
      setError("AI Service Offline. Ensure the Flask ML service is running on Port 5050.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Box>
      <Paper elevation={0} sx={{ p: 3, borderRadius: 4, border: '1px solid #eee', mb: 3 }}>
         <Stack direction="row" spacing={2} alignItems="center" sx={{ mb: 3 }}>
            <Box sx={{ p: 1.5, borderRadius: 2, bgcolor: '#e8f5e9', color: '#009c54' }}>
               <AIClockIcon />
            </Box>
            <Box>
               <Typography variant="h6" fontWeight={700}>AI Recommendation Engine</Typography>
               <Typography variant="body2" color="text.secondary">Based on current soil moisture and weather forecast</Typography>
            </Box>
         </Stack>
         <Grid container spacing={2}>
            <Grid item xs={12} md={3}><StatCard title="Soil Moisture" value={`${(isHardwareConnected ? (sim.soilMoisturePct || 0) : 0).toFixed(1)}%`} icon={WaterIcon} /></Grid>
            <Grid item xs={12} md={3}><StatCard title="Rain Prob." value={`${rainProb}%`} icon={RainIcon} /></Grid>
            <Grid item xs={12} md={3}><StatCard title="Humidity" value={`${(isHardwareConnected ? (sim.humidityPct || 0) : 0).toFixed(1)}%`} icon={HistoryIcon} /></Grid>
            <Grid item xs={12} md={3}><StatCard title="Current Temp" value={`${(isHardwareConnected ? (sim.ambientTempC || 0) : 0).toFixed(1)}°C`} icon={TempIcon} /></Grid>
         </Grid>
         
         {prediction && (
           <Box sx={{ mt: 4, p: 3, borderRadius: 3, bgcolor: prediction.irrigate ? '#e8f5e9' : '#f5f5f5', border: prediction.irrigate ? '2px solid #009c54' : '1px solid #ddd' }}>
              <Typography variant="h5" fontWeight={800} color={prediction.irrigate ? '#007a41' : '#555'} sx={{ mb: 1.5 }}>
                🤖 AI RECOMMENDS: {prediction.irrigate ? "IRRIGATE NOW" : "WAIT / NO IRRIGATION NEEDED"}
              </Typography>
              <Grid container spacing={3} sx={{ mb: 2 }}>
                <Grid item xs={12} sm={4}>
                  <Paper variant="outlined" sx={{ p: 2, borderRadius: 2 }}>
                    <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>CONFIDENCE LEVEL</Typography>
                    <Typography variant="h6" fontWeight={700}>{(prediction.confidence * 100).toFixed(1)}%</Typography>
                  </Paper>
                </Grid>
                <Grid item xs={12} sm={4}>
                  <Paper variant="outlined" sx={{ p: 2, borderRadius: 2 }}>
                    <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>RECOMMENDED VOLUME</Typography>
                    <Typography variant="h6" fontWeight={700}>{prediction.recommended_liters ? `${prediction.recommended_liters.toFixed(0)} Liters` : "0 Liters"}</Typography>
                  </Paper>
                </Grid>
                <Grid item xs={12} sm={4}>
                  <Paper variant="outlined" sx={{ p: 2, borderRadius: 2 }}>
                    <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>SUGGESTED RUNTIME</Typography>
                    <Typography variant="h6" fontWeight={700}>{prediction.recommended_duration_hours ? `${prediction.recommended_duration_hours.toFixed(2)} Hours` : "0 Hours"}</Typography>
                  </Paper>
                </Grid>
              </Grid>
              <Typography variant="body2" sx={{ fontWeight: 500, color: 'text.secondary', mb: 1 }}>Reasoning Details:</Typography>
              <Typography variant="body2">{prediction.explanation || "Model combines real-time soil hydration data with microclimate readings."}</Typography>
           </Box>
         )}

         {error && (
           <Box sx={{ mt: 3, p: 2, borderRadius: 3, bgcolor: '#fff4f4', border: '1px solid #ffcdd2' }}>
              <Typography variant="subtitle2" fontWeight={700} color="#d32f2f">⚠️ ERROR:</Typography>
              <Typography variant="body2">{error}</Typography>
           </Box>
         )}

         <Box sx={{ mt: 4, textAlign: 'center' }}>
            <Button 
               variant="contained" 
               size="large" 
               disabled={loading}
               onClick={runPrediction}
               startIcon={loading ? null : <AIClockIcon />} 
               sx={{ bgcolor: '#009c54', px: 4, py: 1.5, borderRadius: 3, fontWeight: 700 }}
            >
               {loading ? "Analyzing..." : "Run AI Prediction"}
            </Button>
         </Box>
      </Paper>
    </Box>
  );
};

/**
 * IRRIGATION CONTROL
 */
export const IrrigationControlPage = () => {
  const { 
    farm, toggleMode, manualPulse,
    toggleFertigationMode, manualFertigationPulse, updateFertigationMix
  } = useFarmData();

  const [activeTab, setActiveTab] = useState(0);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiResult, setAiResult] = useState<any>(null);

  // Irrigation state
  const irrigation = farm?.irrigation || {};
  const isAuto = (farm?.irrigationModeDesired || irrigation.mode) === 'auto';
  const isRunning = irrigation.status?.toLowerCase() === 'on';

  // Fertigation state
  const fertigation = farm?.fertigation || { status: 'OFF', mode: 'manual', fertilizerTankLevelPct: 100, npkDesiredMix: { n: 10, p: 10, k: 10 } };
  const isFertAuto = fertigation.mode === 'auto';
  const isFertRunning = fertigation.status === 'ON';
  const tankPct = fertigation.fertilizerTankLevelPct ?? 100;
  const mix = fertigation.npkDesiredMix || { n: 10, p: 10, k: 10 };

  const handleTabChange = (_event: React.SyntheticEvent, newValue: number) => {
    setActiveTab(newValue);
  };

  const handleMixChange = (key: 'n' | 'p' | 'k', value: number) => {
    const nextN = key === 'n' ? value : mix.n;
    const nextP = key === 'p' ? value : mix.p;
    const nextK = key === 'k' ? value : mix.k;
    updateFertigationMix(nextN, nextP, nextK);
  };

  const fetchRecommendations = async () => {
    if (!farm?._id) return;
    setAiLoading(true);
    try {
      const res = await api.post(`/api/farms/${farm._id}/fertigation/recommend`);
      setAiResult(res.data);
    } catch (err) {
      console.error(err);
    } finally {
      setAiLoading(false);
    }
  };

  return (
    <Box>
      <Paper elevation={0} sx={{ borderRadius: 4, border: '1px solid #eee', mb: 3, overflow: 'hidden' }}>
        <Tabs 
          value={activeTab} 
          onChange={handleTabChange} 
          indicatorColor="primary" 
          textColor="primary" 
          variant="fullWidth"
          sx={{ borderBottom: '1px solid #eee' }}
        >
          <Tab label="💧 Drip Irrigation" sx={{ py: 2, fontWeight: 700, fontSize: '0.95rem' }} />
          <Tab label="🧪 Liquid Fertigation & Dosing" sx={{ py: 2, fontWeight: 700, fontSize: '0.95rem' }} />
        </Tabs>
      </Paper>

      {activeTab === 0 && (
        <Grid container spacing={3}>
          <Grid item xs={12}>
            <Paper elevation={0} sx={{ p: 3, borderRadius: 4, border: '1px solid #eee' }}>
              <Stack direction="row" justifyContent="space-between" alignItems="center">
                <Box>
                  <Typography variant="h6" fontWeight={700}>Irrigation Mode</Typography>
                  <Typography variant="body2" color="text.secondary">Switch between Auto/Manual control</Typography>
                </Box>
                <Stack direction="row" spacing={2} alignItems="center">
                  <Typography variant="body2" fontWeight={700}>
                    {isAuto ? "Auto Mode Active" : "Manual Mode Active"}
                  </Typography>
                  <IconButton 
                    onClick={() => toggleMode(isAuto ? 'manual' : 'auto')}
                    sx={{ 
                      bgcolor: isAuto ? '#009c54' : '#ff9800', 
                      color: 'white', 
                      '&:hover': { bgcolor: isAuto ? '#007a41' : '#f57c00' } 
                    }}
                  >
                    {isAuto ? <OKIcon /> : <CompareIcon />}
                  </IconButton>
                </Stack>
              </Stack>
            </Paper>
          </Grid>
          <Grid item xs={12} md={6}>
            <Paper elevation={0} sx={{ p: 3, borderRadius: 4, border: '1px solid #eee', height: '100%' }}>
              <Typography variant="subtitle1" fontWeight={700} sx={{ mb: 3 }}>Manual Override</Typography>
              <Stack spacing={3}>
                <Box sx={{ p: 2, borderRadius: 3, bgcolor: isRunning ? '#e8f5e9' : '#f5f5f5', textAlign: 'center' }}>
                  <Typography variant="h4" fontWeight={800} color={isRunning ? '#009c54' : '#999'}>
                    {isRunning ? "PUMP ON" : "PUMP OFF"}
                  </Typography>
                  <Typography variant="caption">
                    {isRunning ? "Delivering Water" : irrigation.status === 'SCHEDULED' ? "Waiting for Schedule" : "System Idle"}
                  </Typography>
                </Box>
                
                {isAuto ? (
                  <Button 
                    fullWidth 
                    variant="outlined" 
                    color="warning"
                    onClick={() => toggleMode('manual')}
                    sx={{ py: 1.5, borderRadius: 2, fontWeight: 700, borderStyle: 'dashed' }}
                  >
                    Enable Manual Control
                  </Button>
                ) : (
                  <Button 
                    fullWidth 
                    variant="contained" 
                    color={isRunning ? "error" : "success"}
                    onClick={() => manualPulse(isRunning ? 'stop' : 'start')}
                    sx={{ py: 1.5, borderRadius: 2, fontWeight: 700 }}
                  >
                    {isRunning ? "Stop Pump" : "Start Pump"}
                  </Button>
                )}
                
                {!isAuto && <Typography variant="caption" color="text.secondary" sx={{ textAlign: 'center' }}>Manual override is active. Monitor moisture levels.</Typography>}
                {isAuto && <Typography variant="caption" color="text.secondary" sx={{ textAlign: 'center' }}>Switch to Manual to use controls above.</Typography>}
              </Stack>
            </Paper>
          </Grid>
          <Grid item xs={12} md={6}>
            <Paper elevation={0} sx={{ p: 3, borderRadius: 4, border: '1px solid #eee', height: '100%' }}>
              <Typography variant="subtitle1" fontWeight={700} sx={{ mb: 2 }}>Auto Schedule</Typography>
              <Box sx={{ p: 2, borderRadius: 3, bgcolor: '#f0f9f4', border: '1px solid #c8e6c9' }}>
                <Typography variant="caption" fontWeight={700} color="#2e7d32">NEXT SCHEDULED IRRIGATION</Typography>
                <Typography variant="h5" fontWeight={800} color="#1b5e20" sx={{ my: 1 }}>
                  {isAuto ? "06:13 PM, Today" : "Schedule Paused"}
                </Typography>
                <Typography variant="caption" color="text.secondary">Decision based on AI moisture analysis</Typography>
              </Box>
              <Divider sx={{ my: 2 }} />
              <Stack direction="row" justifyContent="space-between">
                <Typography variant="body2">Flow Rate</Typography>
                <Typography variant="body2" fontWeight={700}>12.5 L/min</Typography>
              </Stack>
            </Paper>
          </Grid>
        </Grid>
      )}

      {activeTab === 1 && (
        <Grid container spacing={3}>
          {/* Main Control Panel */}
          <Grid item xs={12} md={7}>
            <Stack spacing={3}>
              {/* Liquid Solenoid Mode / Override Card */}
              <Paper elevation={0} sx={{ p: 3, borderRadius: 4, border: '1px solid #eee' }}>
                <Typography variant="subtitle1" fontWeight={700} sx={{ mb: 3 }}>Liquid Fertilizer Solenoid Controller</Typography>
                <Stack spacing={3}>
                  <Box sx={{ p: 2, borderRadius: 3, bgcolor: isFertRunning ? '#e0f2f1' : '#f5f5f5', textAlign: 'center' }}>
                    <Typography variant="h4" fontWeight={800} color={isFertRunning ? '#00b0ff' : '#999'}>
                      {isFertRunning ? "VALVE OPEN (DOSING)" : "VALVE CLOSED"}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      {isFertRunning ? "Injecting high-efficiency liquid nutrients into drip lines" : "Fertilizer line isolated"}
                    </Typography>
                  </Box>

                  <Grid container spacing={2}>
                    <Grid item xs={6}>
                      <Button 
                        fullWidth 
                        variant={isFertAuto ? "contained" : "outlined"}
                        onClick={() => toggleFertigationMode('auto')}
                        sx={{ py: 1.2, borderRadius: 2, fontWeight: 700 }}
                      >
                        Auto Mode
                      </Button>
                    </Grid>
                    <Grid item xs={6}>
                      <Button 
                        fullWidth 
                        variant={!isFertAuto ? "contained" : "outlined"}
                        onClick={() => toggleFertigationMode('manual')}
                        sx={{ py: 1.2, borderRadius: 2, fontWeight: 700 }}
                      >
                        Manual Mode
                      </Button>
                    </Grid>
                  </Grid>

                  {!isFertAuto ? (
                    <Button 
                      fullWidth 
                      variant="contained" 
                      color={isFertRunning ? "error" : "primary"}
                      onClick={() => manualFertigationPulse(isFertRunning ? 'stop' : 'start')}
                      sx={{ py: 1.5, borderRadius: 2, fontWeight: 700 }}
                    >
                      {isFertRunning ? "Close Solenoid Valve" : "Open Solenoid Valve"}
                    </Button>
                  ) : (
                    <Typography variant="caption" color="text.secondary" sx={{ textAlign: 'center', display: 'block' }}>
                      Auto-mode: Solenoid will trigger automatically based on NPK sensors feedback.
                    </Typography>
                  )}
                </Stack>
              </Paper>

              {/* NPK Mix Ratio Slider Card */}
              <Paper elevation={0} sx={{ p: 3, borderRadius: 4, border: '1px solid #eee' }}>
                <Typography variant="subtitle1" fontWeight={700} sx={{ mb: 2 }}>Target NPK Nutrient Blend (Desired Mix)</Typography>
                <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
                  Configure the micro-dosing pump flow ratio for N, P, and K delivery.
                </Typography>

                <Stack spacing={3}>
                  <Box>
                    <Stack direction="row" justifyContent="space-between" sx={{ mb: 1 }}>
                      <Typography variant="body2" fontWeight={700} color="#e53935">Nitrogen (N) - Dosing Ratio</Typography>
                      <Typography variant="body2" fontWeight={700} color="#e53935">{mix.n}%</Typography>
                    </Stack>
                    <Slider 
                      value={mix.n} 
                      onChange={(_, v) => handleMixChange('n', v as number)}
                      min={0} max={100}
                      sx={{ color: '#e53935' }}
                    />
                  </Box>

                  <Box>
                    <Stack direction="row" justifyContent="space-between" sx={{ mb: 1 }}>
                      <Typography variant="body2" fontWeight={700} color="#ff9800">Phosphorus (P) - Dosing Ratio</Typography>
                      <Typography variant="body2" fontWeight={700} color="#ff9800">{mix.p}%</Typography>
                    </Stack>
                    <Slider 
                      value={mix.p} 
                      onChange={(_, v) => handleMixChange('p', v as number)}
                      min={0} max={100}
                      sx={{ color: '#ff9800' }}
                    />
                  </Box>

                  <Box>
                    <Stack direction="row" justifyContent="space-between" sx={{ mb: 1 }}>
                      <Typography variant="body2" fontWeight={700} color="#2196f3">Potassium (K) - Dosing Ratio</Typography>
                      <Typography variant="body2" fontWeight={700} color="#2196f3">{mix.k}%</Typography>
                    </Stack>
                    <Slider 
                      value={mix.k} 
                      onChange={(_, v) => handleMixChange('k', v as number)}
                      min={0} max={100}
                      sx={{ color: '#2196f3' }}
                    />
                  </Box>
                </Stack>
              </Paper>
            </Stack>
          </Grid>

          {/* AI Advisor Panel & Tank Level */}
          <Grid item xs={12} md={5}>
            <Stack spacing={3}>
              {/* Fertilizer Tank Reservoir Status */}
              <Paper elevation={0} sx={{ p: 3, borderRadius: 4, border: '1px solid #eee' }}>
                <Typography variant="subtitle1" fontWeight={700} sx={{ mb: 2 }}>Liquid Fertilizer Reservoir</Typography>
                <Stack spacing={1}>
                  <Stack direction="row" justifyContent="space-between" alignItems="center">
                    <Typography variant="caption" fontWeight={700}>TANK LEVEL</Typography>
                    <Typography variant="subtitle1" fontWeight={800} color={tankPct < 20 ? 'error' : 'primary'}>
                      {tankPct.toFixed(1)}%
                    </Typography>
                  </Stack>
                  <LinearProgress 
                    variant="determinate" 
                    value={tankPct} 
                    color={tankPct < 20 ? 'error' : tankPct < 50 ? 'warning' : 'primary'}
                    sx={{ height: 12, borderRadius: 6 }}
                  />
                  <Typography variant="caption" color="text.secondary" sx={{ mt: 1 }}>
                    Estimated {tankPct > 0 ? Math.round(tankPct * 4.2) : 0} minutes of continuous high-volume dosing remaining.
                  </Typography>
                </Stack>
              </Paper>

              {/* Glowing AI Dosing Advisor Card */}
              <Paper 
                elevation={0} 
                sx={{ 
                  p: 3, 
                  borderRadius: 4, 
                  border: '2px solid #00c853',
                  boxShadow: '0 8px 32px rgba(0, 200, 83, 0.08)',
                  background: 'linear-gradient(135deg, #ffffff 0%, #f1fdf5 100%)'
                }}
              >
                <Stack direction="row" spacing={1.5} alignItems="center" sx={{ mb: 2 }}>
                  <Box sx={{ p: 1, borderRadius: 2, bgcolor: '#e8f5e9', color: '#00c853' }}>
                    <CompareIcon />
                  </Box>
                  <Box>
                    <Typography variant="subtitle1" fontWeight={800} color="#007e33">AI Fertigation Advisor</Typography>
                    <Typography variant="caption" color="text.secondary">Paper 1 LSTM-driven Crop Dosing Engine</Typography>
                  </Box>
                </Stack>

                {aiResult ? (
                  <Stack spacing={2.5}>
                    <Box sx={{ p: 2, borderRadius: 3, bgcolor: '#e8f5e9', border: '1px solid #c8e6c9' }}>
                      <Grid container spacing={2}>
                        <Grid item xs={6}>
                          <Typography variant="caption" color="text.secondary">DILUTION RATIO</Typography>
                          <Typography variant="body2" fontWeight={800} color="#1b5e20">{aiResult.dilutionRatio}</Typography>
                        </Grid>
                        <Grid item xs={6}>
                          <Typography variant="caption" color="text.secondary">DOSING FLUX</Typography>
                          <Typography variant="body2" fontWeight={800} color="#1b5e20">{aiResult.dosingMlPerMin} mL/min</Typography>
                        </Grid>
                      </Grid>
                    </Box>

                    <Box>
                      <Typography variant="body2" fontWeight={700} color="#007e33" sx={{ mb: 1 }}>Actionable Growing Advisories:</Typography>
                      <ul style={{ margin: 0, paddingLeft: '1.2rem', fontSize: '0.82rem', color: '#444' }}>
                        {(aiResult.growingRecommendations || []).map((rec: string, idx: number) => (
                          <li key={idx} style={{ marginBottom: '6px' }}>{rec}</li>
                        ))}
                      </ul>
                    </Box>

                    <Button 
                      fullWidth 
                      variant="outlined" 
                      onClick={fetchRecommendations}
                      disabled={aiLoading}
                      sx={{ py: 1, borderRadius: 2, fontWeight: 700 }}
                    >
                      Re-Evaluate Sensors
                    </Button>
                  </Stack>
                ) : (
                  <Stack spacing={2} sx={{ textAlign: 'center', py: 2 }}>
                    <Typography variant="body2" color="text.secondary">
                      Press the button below to query our machine learning model for customized NPK and pH dosing recommendations.
                    </Typography>
                    <Button 
                      variant="contained" 
                      color="success" 
                      onClick={fetchRecommendations}
                      disabled={aiLoading}
                      sx={{ py: 1.5, borderRadius: 3, fontWeight: 800, bgcolor: '#00c853', '&:hover': { bgcolor: '#00a243' } }}
                    >
                      {aiLoading ? "Consulting AI Models..." : "Generate AI Dosing Advice"}
                    </Button>
                  </Stack>
                )}
              </Paper>
            </Stack>
          </Grid>
        </Grid>
      )}
    </Box>
  );
};

/**
 * ALERTS
 */
export const AlertsPage = () => {
  const { alerts } = useFarmData();
  const [filter, setFilter] = useState('All');
  
  const filteredAlerts = filter === 'All' 
    ? alerts 
    : alerts.filter((a: any) => a.type === filter.toLowerCase() || a.severity === filter.toLowerCase());

  return (
    <Box>
      <Stack direction="row" spacing={2} sx={{ mb: 3 }}>
         <StatCard title="Total Alerts" value={alerts.length} icon={AlertIcon} color="#3f51b5" />
         <StatCard title="Recent" value={alerts.length > 0 ? 1 : 0} icon={AlertIcon} color="#ff9800" />
         <StatCard title="Critical" value={alerts.filter((a: any) => a.severity === 'critical').length} icon={WarnIcon} color="#d32f2f" />
      </Stack>
      <Paper elevation={0} sx={{ borderRadius: 4, border: '1px solid #eee', overflow: 'hidden' }}>
         <Box sx={{ p: 2, borderBottom: '1px solid #eee', bgcolor: '#fafafa' }}>
            <Stack direction="row" spacing={1}>
               {['All', 'Info', 'Warning', 'Critical'].map(f => (
                 <Chip 
                   key={f} 
                   label={f} 
                   size="small" 
                   onClick={() => setFilter(f)}
                   sx={{ 
                     bgcolor: filter === f ? '#009c54' : 'transparent', 
                     color: filter === f ? 'white' : 'text.primary',
                     cursor: 'pointer'
                   }} 
                 />
               ))}
            </Stack>
         </Box>
         <List>
            {filteredAlerts.map((a: any, i: number) => (
              <ListItem key={i} divider={i < filteredAlerts.length - 1}>
                 <ListItemIcon>
                    {a.severity === 'critical' || a.type === 'warning' ? <WarnIcon color="warning" /> : <OKIcon color="success" />}
                 </ListItemIcon>
                 <ListItemText 
                    primary={a.title || a.message} 
                    secondary={a.desc || a.message} 
                 />
                 <Typography variant="caption" color="text.secondary">
                    {new Date(a.createdAt || Date.now()).toLocaleTimeString()}
                 </Typography>
              </ListItem>
            ))}
            {filteredAlerts.length === 0 && (
              <Box sx={{ p: 4, textAlign: 'center' }}>
                <Typography variant="body2" color="text.secondary">No {filter.toLowerCase()} alerts found.</Typography>
              </Box>
            )}
         </List>
      </Paper>
    </Box>
  );
};
