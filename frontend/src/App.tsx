import { Navigate, Route, Routes } from "react-router-dom";
import { useAuth } from "./context/AuthContext";
import { LoginPage } from "./pages/Login";
import { AppLayout } from "./components/AppLayout";
import { 
  OverviewPage, 
  SoilAdvisoryPage, 
  WaterQualityPage, 
  PumpHealthPage, 
  MarketPage, 
  CommunityPage,
  DecisionEnginePage,
  IrrigationControlPage,
  AlertsPage
} from "./components/AgriSmartPages";
import { FarmDataProvider } from "./context/FarmDataContext";

function RequireAuth({ children }: { children: React.ReactNode }) {
  const { token } = useAuth();
  if (!token) return <Navigate to="/login" replace />;
  return <>{children}</>;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route
        path="/"
        element={
          <RequireAuth>
            <FarmDataProvider>
              <AppLayout />
            </FarmDataProvider>
          </RequireAuth>
        }
      >
        <Route index element={<OverviewPage />} />
        <Route path="decision" element={<DecisionEnginePage />} />
        <Route path="soil" element={<SoilAdvisoryPage />} />
        <Route path="water" element={<WaterQualityPage />} />
        <Route path="pump" element={<PumpHealthPage />} />
        <Route path="control" element={<IrrigationControlPage />} />
        <Route path="alerts" element={<AlertsPage />} />
        <Route path="market" element={<MarketPage />} />
        <Route path="community" element={<CommunityPage />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
