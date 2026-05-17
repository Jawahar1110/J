import React from 'react';
import { Box, Typography, Paper, Stack, LinearProgress, linearProgressClasses, styled, Button } from '@mui/material';

// --- STYLED COMPONENTS ---

interface BorderLinearProgressProps {
  colorcode?: string;
}

const BorderLinearProgress = styled(LinearProgress, {
  shouldForwardProp: (prop) => prop !== 'colorcode',
})<BorderLinearProgressProps>(({ theme, colorcode }) => ({
  height: 10,
  borderRadius: 5,
  [`&.${linearProgressClasses.colorPrimary}`]: {
    backgroundColor: theme.palette.grey[200],
    ...theme.applyStyles?.('dark', {
      backgroundColor: theme.palette.grey[800],
    }),
  },
  [`& .${linearProgressClasses.bar}`]: {
    borderRadius: 5,
    backgroundColor: colorcode || '#009c54',
  },
}));

// --- COMPONENTS ---

/**
 * Circular Gauge (for TDS, Health Score, etc.)
 */
export const CircularGauge = ({ value, max = 100, label, unit, color = "#009c54" }: { value: number, max?: number, label?: string, unit?: string, color?: string }) => {
  const percentage = (value / max) * 100;
  const radius = 40;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (percentage / 100) * circumference;

  return (
    <Box sx={{ position: 'relative', display: 'inline-flex', flexDirection: 'column', alignItems: 'center' }}>
      <svg width="120" height="120" viewBox="0 0 100 100">
        {/* Background Circle */}
        <circle
          cx="50" cy="50" r={radius}
          fill="transparent"
          stroke="#eee"
          strokeWidth="8"
        />
        {/* Progress Circle */}
        <circle
          cx="50" cy="50" r={radius}
          fill="transparent"
          stroke={color}
          strokeWidth="8"
          strokeDasharray={circumference}
          strokeDashoffset={strokeDashoffset}
          strokeLinecap="round"
          transform="rotate(-90 50 50)"
          style={{ transition: 'stroke-dashoffset 0.5s ease' }}
        />
      </svg>
      <Box
        sx={{
          position: 'absolute',
          top: '35%',
          left: '50%',
          transform: 'translate(-50%, -50%)',
          textAlign: 'center'
        }}
      >
        <Typography variant="h4" fontWeight={700} sx={{ color: '#333' }}>
          {typeof value === 'number' ? value.toFixed(1) : value}
        </Typography>
        <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block', mt: -0.5 }}>
          {unit}
        </Typography>
      </Box>
      {label && (
        <Typography variant="subtitle2" fontWeight={600} sx={{ mt: 1, color: color }}>
          {label}
        </Typography>
      )}
    </Box>
  );
};

/**
 * Linear Gauge (for pH, Temp, etc.)
 */
export const LinearGauge = ({ value, min = 0, max = 14, label, unit, ranges }: { value: number, min?: number, max?: number, label?: string, unit?: string, ranges?: { start: number, end: number, color: string, label: string }[] }) => {
  const activeRange = ranges?.find(r => value >= r.start && value <= r.end);
  
  return (
    <Box sx={{ width: '100%', mb: 2 }}>
      <Stack direction="row" justifyContent="space-between" alignItems="baseline" sx={{ mb: 1 }}>
        <Typography variant="body2" fontWeight={600} color="text.secondary">{label}</Typography>
        <Typography variant="h6" fontWeight={700}>{value} <span style={{ fontSize: '0.8rem', fontWeight: 400 }}>{unit}</span></Typography>
      </Stack>
      <BorderLinearProgress 
        variant="determinate" 
        value={((value - min) / (max - min)) * 100} 
        colorcode={activeRange?.color}
      />
      <Stack direction="row" justifyContent="space-between" sx={{ mt: 0.5 }}>
        <Typography variant="caption" color="text.secondary">{activeRange?.label || 'Normal'}</Typography>
        <Typography variant="caption" color="text.secondary">{max}{unit}</Typography>
      </Stack>
    </Box>
  );
};

/**
 * Half Dial Gauge (for Pump Health metrics)
 */
export const HalfDialGauge = ({ value, max, label, unit, color = "#009c54", subLabel }: { value: number, max: number, label: string, unit: string, color?: string, subLabel?: string }) => {
  const percentage = Math.min((value / max) * 100, 100);
  const rotation = (percentage / 100) * 180 - 90;

  return (
    <Paper elevation={0} sx={{ p: 2, borderRadius: 3, border: '1px solid #eee', textAlign: 'center', flex: 1 }}>
       <Typography variant="caption" fontWeight={600} color="text.secondary" sx={{ display: 'block', mb: 1 }}>{label}</Typography>
       <Box sx={{ position: 'relative', height: 60, width: 120, mx: 'auto', overflow: 'hidden' }}>
          {/* Background Arc */}
          <svg width="120" height="60" viewBox="0 0 120 60">
            <path d="M 10 60 A 50 50 0 0 1 110 60" fill="none" stroke="#eee" strokeWidth="10" strokeLinecap="round" />
            <path d="M 10 60 A 50 50 0 0 1 110 60" fill="none" stroke={color} strokeWidth="10" strokeLinecap="round" strokeDasharray="157" strokeDashoffset={157 - (percentage/100)*157} style={{ transition: 'stroke-dashoffset 0.5s' }} />
          </svg>
          <Box sx={{ position: 'absolute', bottom: 0, left: '50%', transform: 'translateX(-50%)' }}>
             <Typography variant="h5" fontWeight={700}>{value}</Typography>
             <Typography variant="caption" sx={{ mt: -1, display: 'block' }}>{unit}</Typography>
          </Box>
       </Box>
       <Typography variant="caption" sx={{ mt: 1, display: 'block', color: 'text.secondary' }}>{subLabel}</Typography>
    </Paper>
  );
};

/**
 * Data Card (Summary cards at top)
 */
export const StatCard = ({ title, value, icon: Icon, color = "#009c54", trend }: { title: string, value: string | number, icon: any, color?: string, trend?: string }) => (
  <Paper elevation={0} sx={{ p: 2, borderRadius: 3, border: '1px solid #eee', display: 'flex', alignItems: 'center', gap: 2, flex: 1 }}>
    <Box sx={{ p: 1.5, borderRadius: 2, bgcolor: `${color}15`, color: color }}>
      <Icon />
    </Box>
    <Box>
      <Typography variant="caption" fontWeight={600} color="text.secondary">{title}</Typography>
      <Typography variant="h5" fontWeight={700}>{value}</Typography>
      {trend && (
        <Typography variant="caption" sx={{ color: trend.startsWith('+') ? '#009c54' : '#d32f2f' }}>
          {trend}
        </Typography>
      )}
    </Box>
  </Paper>
);

/**
 * Action Card (Market products, Community tips)
 */
export const ActionCard = ({ title, subValue, price, category, onClick, buttonLabel = "Add to Cart", icon: Icon }: { title: string, subValue?: string, price?: string, category?: string, onClick?: () => void, buttonLabel?: string, icon?: any }) => (
  <Paper elevation={0} sx={{ p: 2, borderRadius: 3, border: '1px solid #eee', display: 'flex', flexDirection: 'column', gap: 1 }}>
    <Stack direction="row" justifyContent="space-between" alignItems="flex-start">
       <Box sx={{ p: 0.8, borderRadius: 1.5, bgcolor: '#f0f9f4', color: '#009c54' }}>
          {Icon ? <Icon sx={{ fontSize: 18 }} /> : <Typography variant="caption" fontWeight={700}>{category?.charAt(0)}</Typography>}
       </Box>
       {category && <Typography variant="caption" sx={{ px: 1, py: 0.2, borderRadius: 1, bgcolor: '#f0f9f4', color: '#009c54', fontWeight: 600 }}>{category}</Typography>}
    </Stack>
    <Typography variant="subtitle1" fontWeight={700}>{title}</Typography>
    {price && (
      <Box>
        <Typography variant="h6" fontWeight={700} color="#009c54">{price}</Typography>
        <Typography variant="caption" color="text.secondary">{subValue || 'per unit'}</Typography>
      </Box>
    )}
    <Box sx={{ mt: 'auto' }}>
       <Button 
          fullWidth 
          variant="contained" 
          onClick={onClick}
          sx={{ 
            py: 1, borderRadius: 2, bgcolor: '#009c54', color: 'white', 
            fontWeight: 700, textTransform: 'none', transition: '0.2s', 
            '&:hover': { bgcolor: '#007a41', transform: 'scale(1.02)' }
          }}
       >
         {buttonLabel}
       </Button>
    </Box>
  </Paper>
);
