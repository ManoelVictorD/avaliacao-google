import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { client } from "../lib/api";

export function Login() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [totpCode, setTotpCode] = useState("");
  const [needsTotp, setNeedsTotp] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await client.login({ email, password, totpCode: totpCode || undefined });
      if (res.totpEnabled && !totpCode) {
        setNeedsTotp(true);
        setError("Digite o código do seu app autenticador para entrar.");
        return;
      }
      navigate("/painel");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Não foi possível entrar.";
      if (msg.toLowerCase().includes("autenticação")) setNeedsTotp(true);
      setError(msg);
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-fundo bg-[radial-gradient(ellipse_at_top,rgba(55,48,163,0.14),transparent_55%)] px-4">
      <div className="w-full max-w-md overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
        <div className="bg-gradient-to-r from-indigo to-verde-dark px-8 py-8 text-white">
          <p className="text-xs font-bold uppercase tracking-[0.25em] text-indigo-soft">AvaliaBem</p>
          <h1 className="mt-2 font-display text-3xl font-bold">Painel da empresa</h1>
          <p className="mt-1 text-indigo-50">Veja suas avaliações, sua média e as críticas privadas.</p>
        </div>
        <form onSubmit={submit} className="px-8 py-8">
          <label className="block">
            <span className="text-sm font-bold text-ink">E-mail</span>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoComplete="email"
              className="mt-2 w-full rounded-2xl border border-slate-200 bg-fundo px-4 py-3 outline-none focus:border-indigo focus:ring-2 focus:ring-indigo/30"
            />
          </label>
          <label className="mt-4 block">
            <span className="text-sm font-bold text-ink">Senha</span>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              autoComplete="current-password"
              className="mt-2 w-full rounded-2xl border border-slate-200 bg-fundo px-4 py-3 outline-none focus:border-indigo focus:ring-2 focus:ring-indigo/30"
            />
          </label>
          {needsTotp && (
            <label className="mt-4 block">
              <span className="text-sm font-bold text-ink">Código do autenticador (6 dígitos)</span>
              <input
                value={totpCode}
                onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                inputMode="numeric"
                autoComplete="one-time-code"
                placeholder="123456"
                className="mt-2 w-full rounded-2xl border border-slate-200 bg-fundo px-4 py-3 tracking-[0.3em] outline-none focus:border-indigo focus:ring-2 focus:ring-indigo/30"
              />
            </label>
          )}
          {error && (
            <p role="alert" className="mt-4 rounded-2xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">{error}</p>
          )}
          <button
            type="submit"
            disabled={loading}
            className="mt-6 w-full rounded-full bg-indigo py-3.5 font-bold text-white shadow-lg shadow-indigo/30 transition hover:bg-indigo-deep disabled:opacity-50"
          >
            {loading ? "Entrando…" : "Entrar no painel"}
          </button>
          <p className="mt-4 text-center text-xs text-ink-soft">
            Conta demo: crie com <code>ADMIN_EMAIL</code> e <code>ADMIN_PASSWORD_HASH</code> no <code>.env</code> — veja o README.
          </p>
        </form>
      </div>
    </main>
  );
}
