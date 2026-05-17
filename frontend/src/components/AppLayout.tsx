import React, { useState } from 'react';
import { Box, Drawer, List, ListItem, ListItemButton, ListItemIcon, ListItemText, Typography, Avatar, IconButton, Stack, Divider, useMediaQuery, useTheme, Menu, MenuItem } from '@mui/material';
import { 
  DashboardRounded as DashIcon,
  PsychologyRounded as AIClockIcon,
  GrassRounded as SoilIcon,
  WaterDropRounded as WaterIcon,
  PowerRounded as PumpIcon,
  SettingsInputComponentRounded as ControlIcon,
  NotificationsRounded as AlertIcon,
  StorefrontRounded as MarketIcon,
  PeopleAltRounded as CommunityIcon,
  SettingsRounded as SettingsIcon,
  MenuRounded as MenuIcon,
  LogoutRounded as LogoutIcon,
  AgricultureRounded as LogoIcon,
  TranslateRounded as LangIcon
} from '@mui/icons-material';
import { useNavigate, useLocation, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTranslation } from 'react-i18next';

const DRAWER_WIDTH = 260;

const MENU_ITEMS = [
  { id: 'overview', label: 'Dashboard', icon: DashIcon, path: '/' },
  { id: 'decision', label: 'Decision Engine', icon: AIClockIcon, path: '/decision' },
  { id: 'soil', label: 'Soil Advisory', icon: SoilIcon, path: '/soil' },
  { id: 'water', label: 'Water Quality', icon: WaterIcon, path: '/water' },
  { id: 'pump', label: 'Pump Health', icon: PumpIcon, path: '/pump' },
  { id: 'control', label: 'Irrigation Control', icon: ControlIcon, path: '/control' },
  { id: 'alerts', label: 'Alerts', icon: AlertIcon, path: '/alerts' },
  { id: 'market', label: 'Market', icon: MarketIcon, path: '/market' },
  { id: 'community', label: 'Community', icon: CommunityIcon, path: '/community' },
];

export function AppLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, logout, activeFarmId, farms, selectFarm } = useAuth();
  const { t, i18n } = useTranslation();
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('md'));
  const [mobileOpen, setMobileOpen] = useState(false);
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);

  const toggleLanguage = () => {
    const next = i18n.language === 'en' ? 'kn' : 'en';
    i18n.changeLanguage(next);
  };

  const drawerContent = (
    <Box sx={{ height: '100%', display: 'flex', flexDirection: 'column', bgcolor: '#002615', color: 'white' }}>
      <Stack direction="row" spacing={1.5} alignItems="center" sx={{ p: 3 }}>
        <Box sx={{ bgcolor: '#009c54', p: 0.8, borderRadius: 1.5, display: 'flex' }}>
          <LogoIcon sx={{ color: 'white', fontSize: 24 }} />
        </Box>
        <Typography variant="h6" fontWeight={800} letterSpacing={-0.5}>
          AgriSmart
        </Typography>
      </Stack>

      <List sx={{ flex: 1, px: 1.5 }}>
        {MENU_ITEMS.map((item) => {
          const active = location.pathname === item.path;
          return (
            <ListItem key={item.id} disablePadding sx={{ mb: 0.5 }}>
              <ListItemButton 
                onClick={() => {
                  navigate(item.path);
                  if (isMobile) setMobileOpen(false);
                }}
                sx={{ 
                  borderRadius: 2,
                  bgcolor: active ? 'rgba(0,156,84,0.15)' : 'transparent',
                  color: active ? '#00ffa2' : 'rgba(255,255,255,0.7)',
                  '&:hover': { bgcolor: 'rgba(255,255,255,0.05)' }
                }}
              >
                <ListItemIcon sx={{ color: 'inherit', minWidth: 42 }}>
                  <item.icon />
                </ListItemIcon>
                <ListItemText 
                  primary={item.label} 
                  primaryTypographyProps={{ fontSize: '0.95rem', fontWeight: active ? 700 : 500 }} 
                />
              </ListItemButton>
            </ListItem>
          );
        })}
      </List>

      <Divider sx={{ borderColor: 'rgba(255,255,255,0.1)', mx: 2 }} />

      <Box sx={{ p: 2 }}>
        <ListItemButton 
          onClick={logout}
          sx={{ borderRadius: 2, color: 'rgba(255,255,255,0.7)', '&:hover': { color: '#ff4d4d' } }}
        >
          <ListItemIcon sx={{ color: 'inherit', minWidth: 42 }}>
            <LogoutIcon />
          </ListItemIcon>
          <ListItemText primary="Logout" primaryTypographyProps={{ fontSize: '0.95rem', fontWeight: 500 }} />
        </ListItemButton>

        <Stack direction="row" spacing={2} alignItems="center" sx={{ mt: 2, p: 1.5, bgcolor: 'rgba(255,255,255,0.05)', borderRadius: 3 }}>
          <Avatar sx={{ bgcolor: '#009c54', width: 32, height: 32, fontSize: '0.8rem' }}>
            {user?.name?.charAt(0) || 'U'}
          </Avatar>
          <Box sx={{ overflow: 'hidden' }}>
            <Typography variant="body2" fontWeight={700} noWrap>{user?.name}</Typography>
            <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.5)', display: 'block' }} noWrap>
              {user?.role?.toUpperCase()}
            </Typography>
          </Box>
        </Stack>
      </Box>
    </Box>
  );

  return (
    <Box sx={{ display: 'flex', minHeight: '100vh', bgcolor: '#f8faf9' }}>
      {/* Drawer for Desktop */}
      <Drawer
        variant={isMobile ? "temporary" : "permanent"}
        open={isMobile ? mobileOpen : true}
        onClose={() => setMobileOpen(false)}
        sx={{
          width: DRAWER_WIDTH,
          flexShrink: 0,
          '& .MuiDrawer-paper': { width: DRAWER_WIDTH, border: 'none', boxShadow: 'none' },
        }}
      >
        {drawerContent}
      </Drawer>

      <Box component="main" sx={{ flexGrow: 1, display: 'flex', flexDirection: 'column' }}>
        {/* Top Header */}
        <Box 
          sx={{ 
            height: 64, 
            bgcolor: 'white', 
            borderBottom: '1px solid #eee', 
            display: 'flex', 
            alignItems: 'center', 
            px: 3, 
            justifyContent: 'space-between',
            position: 'sticky',
            top: 0,
            zIndex: 10
          }}
        >
          <Stack direction="row" spacing={2} alignItems="center">
            {isMobile && (
              <IconButton onClick={() => setMobileOpen(true)} color="inherit">
                <MenuIcon />
              </IconButton>
            )}
            <Typography variant="subtitle1" fontWeight={700} color="text.secondary">
              {MENU_ITEMS.find(i => i.path === location.pathname)?.label || 'AgriSmart'}
            </Typography>
          </Stack>

          <Stack direction="row" spacing={1.5} alignItems="center">
            <IconButton onClick={toggleLanguage} sx={{ bgcolor: '#f0f4f2', borderRadius: 2 }}>
              <LangIcon sx={{ fontSize: 20, color: '#009c54' }} />
            </IconButton>
            <Divider orientation="vertical" flexItem sx={{ height: 24, my: 'auto' }} />
            <Box 
              onClick={(e) => setAnchorEl(e.currentTarget)}
              sx={{ 
                bgcolor: '#f0f4f2', 
                px: 2, py: 0.8, 
                borderRadius: 2, 
                display: 'flex', 
                alignItems: 'center', 
                gap: 1,
                cursor: 'pointer',
                transition: '0.2s',
                '&:hover': { bgcolor: '#e2ede6', transform: 'translateY(-1px)' }
              }}
            >
              <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: '#009c54', boxShadow: '0 0 0 4px rgba(0,156,84,0.1)' }} />
              <Typography variant="body2" fontWeight={700}>{user?.farmName || 'Select Farm'}</Typography>
            </Box>
            <Menu
              anchorEl={anchorEl}
              open={Boolean(anchorEl)}
              onClose={() => setAnchorEl(null)}
              PaperProps={{ sx: { borderRadius: 3, mt: 1, boxShadow: '0 10px 40px rgba(0,0,0,0.1)', border: '1px solid #eee' } }}
            >
              {farms.map((f) => (
                <MenuItem 
                  key={f._id} 
                  onClick={() => {
                    selectFarm(f._id);
                    setAnchorEl(null);
                  }}
                  selected={f._id === activeFarmId}
                  sx={{ py: 1.2, px: 2, fontSize: '0.9rem', fontWeight: 600 }}
                >
                  {f.name}
                </MenuItem>
              ))}
            </Menu>
          </Stack>
        </Box>

        {/* Content Area */}
        <Box sx={{ p: { xs: 2, md: 4 }, flex: 1 }}>
          <Outlet />
        </Box>
      </Box>
    </Box>
  );
}
