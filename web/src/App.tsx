import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { PublicReview } from "./pages/PublicReview";
import { Login } from "./pages/Login";
import { Dashboard } from "./pages/Dashboard";

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/a/:slug" element={<PublicReview />} />
        <Route path="/login" element={<Login />} />
        <Route path="/painel" element={<Dashboard />} />
        <Route path="/" element={<Navigate to="/login" replace />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
