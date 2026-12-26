import { useEffect } from "react";
import { BrowserRouter, Navigate, Route, Routes, useLocation } from "react-router-dom";
import { PublicReview } from "./pages/PublicReview";
import { Login } from "./pages/Login";
import { Dashboard } from "./pages/Dashboard";

// Título descritivo e único por vista (WCAG 2.4.2): quem usa leitor de
// tela ou troca de aba sabe em qual tela está sem precisar ler o corpo.
function TituloPorRota() {
  const { pathname } = useLocation();
  useEffect(() => {
    document.title = pathname.startsWith("/a/")
      ? "Avalie o atendimento: AvaliaBem"
      : pathname.startsWith("/painel")
        ? "Painel da empresa: AvaliaBem"
        : "Entrar: AvaliaBem";
  }, [pathname]);
  return null;
}

export function App() {
  return (
    <BrowserRouter>
      <TituloPorRota />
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
