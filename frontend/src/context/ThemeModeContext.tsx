import { CssBaseline } from "@mui/material";
import { ThemeProvider, createTheme } from "@mui/material/styles";
import { createContext, useContext, useEffect, useMemo, useState } from "react";

import type { ReactNode } from "react";

type PaletteMode = "light" | "dark";

interface ThemeModeContextValue {
  mode: PaletteMode;
  toggle(): void;
  set(next: PaletteMode): void;
}

const ThemeCtx = createContext<ThemeModeContextValue | undefined>(undefined);

function readStoredMode(): PaletteMode {
  if (typeof window === "undefined") return "light";
  return localStorage.getItem("solarirr_theme") === "dark" ? "dark" : "light";
}

export function ThemeModeProvider({ children }: { children: ReactNode }) {
  const [mode, setModeInternal] = useState<PaletteMode>(() => readStoredMode());

  useEffect(() => {
    document.documentElement.classList.toggle("dark", mode === "dark");
  }, [mode]);

  const explicitSet = useMemo(
    () => (next: PaletteMode) => {
      setModeInternal(next);
      localStorage.setItem("solarirr_theme", next);
      document.documentElement.classList.toggle("dark", next === "dark");
    },
    []
  );

  const toggle = () => explicitSet(mode === "light" ? "dark" : "light");

  const theme = useMemo(
    () =>
      createTheme({
        palette: {
          mode,
          primary: { main: "#1F5D3F" },
          secondary: { main: "#C77B4A" },
          background:
            mode === "light"
              ? { default: "#f5fbf6", paper: "#ffffff" }
              : { default: "#0f1612", paper: "#171f17" },
        },
        typography: {
          fontFamily: '"Inter", "Segoe UI", system-ui, -apple-system, sans-serif',
        },
      }),
    [mode]
  );

  const ctxValue = useMemo(
    (): ThemeModeContextValue => ({
      mode,
      toggle,
      set: explicitSet,
    }),
    [mode, toggle, explicitSet]
  );

  return (
    <ThemeCtx.Provider value={ctxValue}>
      <ThemeProvider theme={theme}>
        <CssBaseline />
        {children}
      </ThemeProvider>
    </ThemeCtx.Provider>
  );
}

export function useThemeMode() {
  const ctx = useContext(ThemeCtx);
  if (!ctx) throw new Error("useThemeMode requires provider");
  return ctx;
}
