import React, { createContext, useContext, useState, useCallback, useEffect } from 'react';
import { useAuth } from './AuthContext';
import { useFarmTelemetry } from '../hooks/useFarmTelemetry';
import { api } from '../lib/api';

interface HistoryPoint {
  time: string;
  moisture?: number;
  temp?: number;
  tds?: number;
}

interface FarmDataContextType {
  farm: any;
  history: HistoryPoint[];
  alerts: any[];
  loading: boolean;
  refreshFarm: () => Promise<void>;
  toggleMode: (mode: 'auto' | 'manual') => Promise<void>;
  manualPulse: (action: 'start' | 'stop') => Promise<void>;
  toggleFertigationMode: (mode: 'auto' | 'manual') => Promise<void>;
  manualFertigationPulse: (action: 'start' | 'stop') => Promise<void>;
  updateFertigationMix: (n: number, p: number, k: number) => Promise<void>;
}

const FarmDataContext = createContext<FarmDataContextType | undefined>(undefined);

export const FarmDataProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { activeFarmId, token } = useAuth();
  const [farm, setFarm] = useState<any>(null);
  const [history, setHistory] = useState<HistoryPoint[]>([]);
  const [alerts, setAlerts] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  const refreshFarm = useCallback(async () => {
    if (!activeFarmId) return;
    setLoading(true);
    try {
      const res = await api.get(`/api/farms/${activeFarmId}`);
      setFarm(res.data.farm);
    } catch (error) {
      console.error("Error fetching farm:", error);
    } finally {
      setLoading(false);
    }
  }, [activeFarmId]);

  useEffect(() => {
    refreshFarm();
  }, [refreshFarm]);

  useEffect(() => {
    if (!activeFarmId) return;
    api.get("/api/alerts")
      .then(res => setAlerts(res.data.alerts ?? []))
      .catch(console.error);
  }, [activeFarmId]);

  const onTelemetry = useCallback((evt: any) => {
    const timestamp = evt.updatedAt ? new Date(evt.updatedAt) : new Date();
    const label = timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    
    setFarm((prev: any) => {
      if (!prev || prev._id !== evt.farmId) return prev;
      return {
        ...prev,
        simulation: evt.simulation ?? prev.simulation,
        irrigation: evt.irrigation ?? prev.irrigation,
        fertigation: evt.fertigation ?? prev.fertigation,
        pump: evt.pump ?? prev.pump,
        lastWeather: evt.lastWeather ?? prev.lastWeather,
      };
    });

    setHistory((prev) => {
      const point: HistoryPoint = {
        time: label,
        moisture: evt.simulation?.soilMoisturePct,
        temp: evt.simulation?.ambientTempC,
        tds: evt.simulation?.waterTdsPpm,
      };
      return [...prev, point].slice(-100);
    });
  }, []);

  const onAlert = useCallback((alert: any) => {
    setAlerts(prev => [alert, ...prev]);
  }, []);

  useFarmTelemetry(activeFarmId || undefined, token, { onTelemetry, onAlert });

  const toggleMode = async (mode: 'auto' | 'manual') => {
    if (!activeFarmId) return;
    await api.post(`/api/farms/${activeFarmId}/irrigation/mode`, { mode });
    await refreshFarm();
  };

  const manualPulse = async (action: 'start' | 'stop') => {
    if (!activeFarmId) return;
    await api.post(`/api/farms/${activeFarmId}/irrigation/manual`, { action });
    await refreshFarm();
  };

  const toggleFertigationMode = async (mode: 'auto' | 'manual') => {
    if (!activeFarmId) return;
    await api.post(`/api/farms/${activeFarmId}/fertigation/mode`, { mode });
    await refreshFarm();
  };

  const manualFertigationPulse = async (action: 'start' | 'stop') => {
    if (!activeFarmId) return;
    await api.post(`/api/farms/${activeFarmId}/fertigation/pulse`, { action });
    await refreshFarm();
  };

  const updateFertigationMix = async (n: number, p: number, k: number) => {
    if (!activeFarmId) return;
    await api.post(`/api/farms/${activeFarmId}/fertigation/mix`, { n, p, k });
    await refreshFarm();
  };

  return (
    <FarmDataContext.Provider value={{ 
      farm, history, alerts, loading, refreshFarm, toggleMode, manualPulse,
      toggleFertigationMode, manualFertigationPulse, updateFertigationMix
    }}>
      {children}
    </FarmDataContext.Provider>
  );
};

export const useFarmData = () => {
  const context = useContext(FarmDataContext);
  if (!context) throw new Error("useFarmData must be used within FarmDataProvider");
  return context;
};
