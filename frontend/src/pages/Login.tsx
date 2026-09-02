import {
  Alert,
  Box,
  Button,
  Divider,
  Link,
  Paper,
  Stack,
  Tab,
  Tabs,
  TextField,
  Typography,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
} from "@mui/material";
import AgricultureRoundedIcon from "@mui/icons-material/AgricultureRounded";
import { useMemo, useState } from "react";

import type { SyntheticEvent } from "react";

import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";

import { useAuth } from "../context/AuthContext";

export function LoginPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { login, register, sendOtp, loginWithOtp } = useAuth();
  const [tab, setTab] = useState<"login" | "register" | "phoneLogin">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [farmName, setFarmName] = useState("");
  const [location, setLocation] = useState("");
  const [role, setRole] = useState("farmer");
  const [phone, setPhone] = useState("");
  const [otp, setOtp] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const title = useMemo(() => {
    if (tab === "login") return "Welcome Back";
    if (tab === "phoneLogin") return "Phone Login";
    return "Create Account";
  }, [tab]);

  async function handleSendOtp() {
    setError(null);
    try {
      await sendOtp(phone);
      setOtpSent(true);
    } catch (err: any) {
      const msg = err?.response?.data?.message || err?.message || "Failed to send OTP. Please try again.";
      setError(msg);
    }
  }

  async function handleSubmit(evt: SyntheticEvent) {
    evt.preventDefault();
    setError(null);
    try {
      if (tab === "login") await login(email, password);
      else if (tab === "phoneLogin") await loginWithOtp(phone, otp);
      else await register({ email, password, name, role, farmName, location });
      navigate("/", { replace: true });
    } catch (err: any) {
      const msg = err?.response?.data?.message || err?.message || "Unable to authenticate. Check MongoDB/API or credentials.";
      setError(msg);
    }
  }

  return (
    <Box className="min-h-screen bg-[#f8faf9] flex flex-col items-center justify-center p-4">
      <Stack spacing={1} alignItems="center" sx={{ mb: 4 }}>
        <Box 
          sx={{ 
            bgcolor: "#009c54", 
            p: 1.5, 
            borderRadius: 2, 
            boxShadow: "0 4px 12px rgba(0,156,84,0.3)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            width: 56,
            height: 56
          }}
        >
          <AgricultureRoundedIcon sx={{ color: "white", fontSize: 32 }} />
        </Box>
        <Typography variant="h4" fontWeight={700} sx={{ color: "#009c54", mt: 1 }}>
          AgriSmart
        </Typography>
        <Typography variant="subtitle2" sx={{ color: "text.secondary", opacity: 0.8 }}>
          Smart Solar Irrigation System
        </Typography>
      </Stack>

      <Paper 
        elevation={0} 
        sx={{ 
          width: "100%", 
          maxWidth: 420, 
          p: 4, 
          borderRadius: 4, 
          boxShadow: "0 10px 40px rgba(0,0,0,0.04)",
          border: "1px solid rgba(0,0,0,0.05)"
        }}
      >
        <Tabs 
          value={tab} 
          onChange={(_, next) => setTab(next)} 
          variant="fullWidth" 
          sx={{ 
            mb: 3,
            "& .MuiTabs-indicator": { height: 3, borderRadius: 3, bgcolor: "#009c54" },
            "& .MuiTab-root": { fontWeight: 600, textTransform: "none", fontSize: "1rem" },
            "& .Mui-selected": { color: "#009c54 !important" }
          }}
        >
          <Tab value="login" label="Email" />
          <Tab value="phoneLogin" label="Phone" />
          <Tab value="register" label="Sign Up" />
        </Tabs>

        <Typography variant="h6" fontWeight={700} sx={{ mb: 0.5 }}>
          {title}
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
          {tab === "login" ? "Sign in to your irrigation dashboard" : tab === "phoneLogin" ? "Sign in via SMS OTP" : "Join the smart farming community"}
        </Typography>

        {error && (
          <Alert severity="error" sx={{ mb: 3, borderRadius: 2 }}>
            {error}
          </Alert>
        )}

        <form onSubmit={tab === "phoneLogin" && !otpSent ? (e) => { e.preventDefault(); handleSendOtp(); } : handleSubmit}>
          <Stack spacing={2.5}>
            {tab === "phoneLogin" ? (
              <>
                <TextField
                  fullWidth
                  label="Phone Number"
                  placeholder="+1234567890"
                  required
                  value={phone}
                  onChange={(evt) => setPhone(evt.target.value)}
                  disabled={otpSent}
                />
                {otpSent && (
                  <TextField
                    fullWidth
                    label="6-Digit OTP"
                    placeholder="123456"
                    required
                    value={otp}
                    onChange={(evt) => setOtp(evt.target.value)}
                  />
                )}
              </>
            ) : (
              <>
                {tab === "register" && (
              <TextField
                fullWidth
                label="Full Name"
                placeholder="Your Name"
                value={name}
                required
                variant="outlined"
                onChange={(evt) => setName(evt.target.value)}
              />
            )}
            <TextField
              fullWidth
              type="email"
              label="Email"
              placeholder="farmer@example.com"
              autoComplete="email"
              required
              value={email}
              onChange={(evt) => setEmail(evt.target.value)}
            />
            <TextField
              fullWidth
              label="Password"
              type="password"
              placeholder="Enter your password"
              autoComplete={tab === "login" ? "current-password" : "new-password"}
              required
              value={password}
              onChange={(evt) => setPassword(evt.target.value)}
            />

            {tab === "register" && (
              <>
                <FormControl fullWidth>
                  <InputLabel>Role</InputLabel>
                  <Select
                    value={role}
                    label="Role"
                    onChange={(evt) => setRole(evt.target.value)}
                  >
                    <MenuItem value="farmer">Farmer</MenuItem>
                    <MenuItem value="admin">Admin</MenuItem>
                    <MenuItem value="researcher">Researcher</MenuItem>
                  </Select>
                </FormControl>
                <TextField
                  fullWidth
                  label="Farm Name"
                  placeholder="Enter Farm Name"
                  value={farmName}
                  required
                  onChange={(evt) => setFarmName(evt.target.value)}
                />
                <TextField
                  fullWidth
                  label="Location"
                  placeholder="Enter Location"
                  value={location}
                  required
                  onChange={(evt) => setLocation(evt.target.value)}
                />
              </>
            )}
            </>
            )}

            <Button 
              type="submit" 
              size="large" 
              variant="contained" 
              sx={{ 
                bgcolor: "#009c54", 
                py: 1.5, 
                borderRadius: 2,
                fontWeight: 700,
                textTransform: "none",
                fontSize: "1rem",
                "&:hover": { bgcolor: "#007a41" }
              }}
            >
              {tab === "login" ? "Sign In" : tab === "phoneLogin" ? (otpSent ? "Verify & Login" : "Send OTP") : "Create Account"}
            </Button>
            
            {tab === "login" && (
              <Typography variant="body2" color="text.secondary" align="center">
                No account?{" "}
                <Link component="button" type="button" onClick={() => setTab("register")} underline="hover" sx={{ color: "#009c54", fontWeight: 600 }}>
                  Create demo farm workspace
                </Link>
              </Typography>
            )}
          </Stack>
        </form>
      </Paper>
      
      <Typography variant="caption" sx={{ mt: 4, color: "text.secondary", opacity: 0.7 }}>
        Powered by solar energy & AI
      </Typography>
    </Box>
  );
}
