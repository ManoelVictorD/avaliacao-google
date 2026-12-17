import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { client, type Alert, type BusinessInfo, type Review, type Stats } from "../lib/api";
import { StatCard } from "../components/StatCard";
import { EvolutionChart } from "../components/EvolutionChart";
import { Stars } from "../components/Stars";

type Tab = "overview" | "reviews" | "alerts" | "settings";

/** Painel da empresa: média, destino das avaliações, evolução, críticas privadas e convite. */
export function Dashboard() {
  const navigate = useNavigate();
  const [me, setMe] = useState<{ email: string } | null>(null);
  const [stats, setStats] = useState<Stats | null>(null);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [info, setInfo] = useState<BusinessInfo | null>(null);
  const [filter, setFilter] = useState("all");
  const [tab, setTab] = useState<Tab>("overview");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [copied, setCopied] = useState(false);

  const load = useCallback(async () => {
    try {
      const [s, r, a, b] = await Promise.all([
        client.getStats(),
        client.getReviews(filter),
        client.getAlerts(),
        client.getBusinessInfo(),
      ]);
      setStats(s);
      setReviews(r.reviews);
      setAlerts(a.alerts);
      setInfo(b);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao carregar o painel.");
    }
  }, [filter]);

  useEffect(() => {
    client
      .me()
      .then(setMe)
      .catch(() => navigate("/login"));
  }, [navigate]);

  useEffect(() => {
    if (me) void load();
  }, [me, load]);

  async function logout() {
    await client.logout().catch(() => undefined);
    navigate("/login");
  }

  async function removeReview(id: string) {
    if (!window.confirm("Excluir esta avaliação? Ela some do painel e não pode ser recuperada. Use quando o cliente pedir a exclusão dos dados dele (LGPD).")) return;
    await client.deleteReview(id).catch(() => undefined);
    setNotice("Avaliação excluída.");
    void load();
  }

  async function ack(id: string) {
    await client.ackAlert(id);
    setNotice("Alerta marcado como respondido.");
    void load();
  }

  async function copyInvite() {
    if (!info) return;
    await navigator.clipboard.writeText(info.inviteUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  if (!me) {
    return (
      <main aria-busy="true" className="flex min-h-screen items-center justify-center bg-fundo px-4">
        <div role="status" aria-live="polite" className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-8 shadow-sm">
          <p className="text-xs font-bold uppercase tracking-[0.25em] text-indigo">AvaliaBem</p>
          <p className="mt-3 font-display text-2xl font-bold text-indigo-deep">Carregando o painel…</p>
          <p className="mt-1 text-sm text-ink-soft">Buscando suas avaliações, média e críticas privadas.</p>
          <div aria-hidden="true" className="mt-6 space-y-3">
            <div className="h-4 w-3/4 animate-pulse rounded-full bg-fundo-deep" />
            <div className="h-4 w-1/2 animate-pulse rounded-full bg-fundo-deep" />
            <div className="h-24 animate-pulse rounded-2xl bg-fundo-deep" />
          </div>
        </div>
      </main>
    );
  }

  return (
    <div className="min-h-screen bg-fundo">
      <header className="border-b border-slate-200 bg-white/80 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.25em] text-indigo">AvaliaBem</p>
            <h1 className="font-display text-2xl font-bold text-indigo-deep">{info?.name ?? "Painel da empresa"}</h1>
          </div>
          <div className="flex items-center gap-3">
            <span className="hidden text-sm text-ink-soft sm:inline">{me.email}</span>
            <button onClick={logout} className="rounded-full border border-slate-300 bg-white px-4 py-2 text-sm font-bold text-indigo-deep hover:bg-fundo-deep">
              Sair
            </button>
          </div>
        </div>
        <nav className="mx-auto flex max-w-6xl gap-1 px-4 pb-3">
          {(
            [
              ["overview", "Visão geral"],
              ["reviews", "Avaliações"],
              ["alerts", `Alertas ${alerts.length > 0 ? `(${alerts.length})` : ""}`],
              ["settings", "Configurações"],
            ] as [Tab, string][]
          ).map(([key, label]) => (
            <button
              key={key}
              onClick={() => setTab(key)}
              className={`rounded-full px-4 py-2 text-sm font-bold transition ${
                tab === key ? "bg-indigo text-white shadow" : "text-ink-soft hover:bg-fundo-deep"
              }`}
            >
              {label}
            </button>
          ))}
        </nav>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8">
        {error && (
          <div role="alert" className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">
            <span>{error}</span>
            <button type="button" onClick={() => { setError(""); void load(); }} className="rounded-full bg-red-700 px-4 py-1.5 font-bold text-white hover:bg-red-800">
              Tentar de novo
            </button>
          </div>
        )}
        {tab === "overview" && !stats && !error && (
          <p role="status" aria-live="polite" className="rounded-2xl border border-slate-200 bg-white px-4 py-6 text-sm font-semibold text-ink-soft">
            Carregando suas avaliações…
          </p>
        )}
        {notice && (
          <p className="mb-4 rounded-2xl bg-green-50 px-4 py-3 text-sm font-semibold text-green-800">{notice}</p>
        )}

        {tab === "overview" && stats && (
          <div className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <StatCard label="Nota média" value={stats.average.toFixed(1)} hint="de 5 estrelas" accent />
              <StatCard label="Avaliações" value={String(stats.total)} hint="total recebidas" />
              <StatCard label="Foram p/ o Google" value={String(stats.toGoogle)} hint={`${stats.googleShare}% das avaliações`} />
              <StatCard label="Ficaram privadas" value={String(stats.privateCount)} hint="críticas para responder" />
            </div>
            <EvolutionChart evolution={stats.evolution} />
            <div className="rounded-2xl border border-slate-200 bg-white p-6">
              <h3 className="font-display text-lg font-bold text-indigo-deep">Distribuição por nota</h3>
              <div className="mt-4 space-y-2">
                {[5, 4, 3, 2, 1].map((n) => {
                  const count = stats.byRating[String(n)] ?? 0;
                  const pct = stats.total ? Math.round((count / stats.total) * 100) : 0;
                  return (
                    <div key={n} className="flex items-center gap-3 text-sm">
                      <span className="w-12 font-bold text-ink">{n} ★</span>
                      <div className="h-3 flex-1 overflow-hidden rounded-full bg-fundo-deep">
                        <div className="h-full rounded-full bg-gradient-to-r from-indigo to-verde" style={{ width: `${pct}%` }} />
                      </div>
                      <span className="w-16 text-right text-ink-soft">{count} ({pct}%)</span>
                    </div>
                  );
                })}
              </div>
            </div>
            {info && (
              <InviteCard info={info} copied={copied} onCopy={copyInvite} />
            )}
          </div>
        )}

        {tab === "reviews" && (
          <div className="space-y-4">
            <div className="flex gap-2">
              {(
                [
                  ["all", "Todas"],
                  ["google", "Foram p/ o Google"],
                  ["private", "Privadas"],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  onClick={() => setFilter(key)}
                  className={`rounded-full px-4 py-2 text-sm font-bold ${filter === key ? "bg-indigo text-white" : "border border-slate-300 bg-white text-ink-soft"}`}
                >
                  {label}
                </button>
              ))}
            </div>
            {reviews.length === 0 ? (
              <p className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-ink-soft">
                Nenhuma avaliação neste filtro ainda.
              </p>
            ) : (
              reviews.map((r) => (
                <article key={r.id} className="rounded-2xl border border-slate-200 bg-white p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Stars value={r.rating} readonly size="md" />
                    <span className={`rounded-full px-3 py-1 text-xs font-bold ${r.destination === "google" ? "bg-green-100 text-green-800" : "bg-amber-100 text-amber-800"}`}>
                      {r.destination === "google" ? "→ Google (pública)" : "Privada — só a empresa vê"}
                    </span>
                  </div>
                  <p className="mt-3 whitespace-pre-wrap text-ink">{r.comment}</p>
                  <p className="mt-2 text-xs text-ink-soft">
                    {r.authorName ? `${r.authorName} · ` : ""}
                    {new Date(r.createdAt).toLocaleString("pt-BR")}
                  </p>
                  <button
                    onClick={() => void removeReview(r.id)}
                    className="mt-3 rounded-full border border-slate-300 px-3 py-1 text-xs font-bold text-ink-soft hover:bg-fundo-deep"
                  >
                    Excluir (LGPD)
                  </button>
                </article>
              ))
            )}
          </div>
        )}

        {tab === "alerts" && (
          <div className="space-y-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-6">
              <h3 className="font-display text-lg font-bold text-indigo-deep">Críticas privadas aguardando resposta</h3>
              <p className="mt-1 text-sm text-ink-soft">
                Notas 1 a 3 chegam aqui, não no Google. Responda ao cliente, resolva — e transforme a crítica em uma próxima avaliação 5 estrelas.
              </p>
            </div>
            {alerts.length === 0 ? (
              <p className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-ink-soft">
                Nenhuma crítica privada pendente. 🎉
              </p>
            ) : (
              alerts.map((a) => (
                <article key={a.id} className="rounded-2xl border border-slate-200 bg-white p-5">
                  <div className="flex items-center justify-between gap-2">
                    <Stars value={a.rating} readonly size="md" />
                    <span className="text-xs text-ink-soft">{new Date(a.createdAt).toLocaleString("pt-BR")}</span>
                  </div>
                  <p className="mt-3 whitespace-pre-wrap text-ink">{a.comment}</p>
                  {a.authorName && <p className="mt-2 text-xs text-ink-soft">{a.authorName}</p>}
                  <button onClick={() => void ack(a.id)} className="mt-4 rounded-full bg-indigo px-4 py-2 text-sm font-bold text-white hover:bg-indigo-deep">
                    Marcar como respondida
                  </button>
                </article>
              ))
            )}
          </div>
        )}

        {tab === "settings" && info && <SettingsTab info={info} onSaved={() => { setNotice("Configurações salvas."); void load(); }} />}
      </main>
    </div>
  );
}

function InviteCard({ info, copied, onCopy }: { info: BusinessInfo; copied: boolean; onCopy: () => void }) {
  return (
    <div className="flex flex-col items-start gap-5 rounded-2xl border border-slate-200 bg-white p-6 sm:flex-row sm:items-center">
      <img src="/api/admin/invite-qr" alt="QR Code do link de avaliação" className="h-32 w-32 rounded-2xl border border-slate-200 bg-fundo p-1" />
      <div className="flex-1">
        <h3 className="font-display text-lg font-bold text-indigo-deep">Convide seus clientes a avaliar</h3>
        <p className="mt-1 text-sm text-ink-soft">
          Imprima o QR no balcão, no cardápio ou na comanda — ou envie o link por WhatsApp depois do atendimento.
        </p>
        <p className="mt-3 break-all rounded-xl bg-fundo px-3 py-2 font-mono text-sm text-indigo-deep">{info.inviteUrl}</p>
        <button onClick={onCopy} className="mt-3 rounded-full bg-indigo px-4 py-2 text-sm font-bold text-white hover:bg-indigo-deep">
          {copied ? "Link copiado!" : "Copiar link de convite"}
        </button>
      </div>
    </div>
  );
}

function SettingsTab({ info, onSaved }: { info: BusinessInfo; onSaved: () => void }) {
  const [name, setName] = useState(info.name);
  const [googleUrl, setGoogleUrl] = useState(info.googleUrl);
  const [thankYouMessage, setThankYouMessage] = useState(info.thankYouMessage);
  const [error, setError] = useState("");
  const [totpSecret, setTotpSecret] = useState("");
  const [totpCode, setTotpCode] = useState("");
  const [totpPassword, setTotpPassword] = useState("");
  const [totpCurrentCode, setTotpCurrentCode] = useState("");
  const [totpMsg, setTotpMsg] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    try {
      await client.updateBusiness({ name, googleUrl, thankYouMessage });
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível salvar.");
    }
  }

  async function setupTotp() {
    try {
      const res = await client.totpSetup(totpPassword, totpCurrentCode || undefined);
      setTotpSecret(res.secret);
      setTotpMsg(`Cadastre este segredo no seu app autenticador: ${res.secret}`);
    } catch (err) {
      setTotpMsg(err instanceof Error ? err.message : "Não foi possível gerar o segredo.");
    }
  }

  async function confirmTotp() {
    try {
      await client.totpConfirm(totpCode, totpPassword, totpCurrentCode || undefined);
      setTotpMsg("Segundo fator ativado! O próximo login vai pedir o código.");
      setTotpSecret("");
      setTotpCode("");
    } catch (err) {
      setTotpMsg(err instanceof Error ? err.message : "Código incorreto.");
    }
  }

  async function changePassword(e: React.FormEvent) {
    e.preventDefault();
    try {
      await client.changePassword(currentPassword, newPassword);
      setTotpMsg("Senha trocada. Você foi desconectado das outras sessões — entre de novo.");
    } catch (err) {
      setTotpMsg(err instanceof Error ? err.message : "Não foi possível trocar a senha.");
    }
  }

  return (
    <div className="space-y-6">
      <form onSubmit={save} className="rounded-2xl border border-slate-200 bg-white p-6">
        <h3 className="font-display text-lg font-bold text-indigo-deep">Dados da empresa</h3>
        <label className="mt-4 block">
          <span className="text-sm font-bold text-ink">Nome da empresa</span>
          <input value={name} onChange={(e) => setName(e.target.value)} required className="mt-2 w-full rounded-2xl border border-slate-200 bg-fundo px-4 py-3 outline-none focus:border-indigo focus:ring-2 focus:ring-indigo/30" />
        </label>
        <label className="mt-4 block">
          <span className="text-sm font-bold text-ink">Link do perfil no Google</span>
          <input value={googleUrl} onChange={(e) => setGoogleUrl(e.target.value)} required type="url" className="mt-2 w-full rounded-2xl border border-slate-200 bg-fundo px-4 py-3 outline-none focus:border-indigo focus:ring-2 focus:ring-indigo/30" />
          <span className="text-xs text-ink-soft">É para onde o cliente feliz é direcionado (nota 4–5). Pegue o link em Google Maps → Compartilhar.</span>
        </label>
        <label className="mt-4 block">
          <span className="text-sm font-bold text-ink">Mensagem de agradecimento</span>
          <input value={thankYouMessage} onChange={(e) => setThankYouMessage(e.target.value)} required maxLength={280} className="mt-2 w-full rounded-2xl border border-slate-200 bg-fundo px-4 py-3 outline-none focus:border-indigo focus:ring-2 focus:ring-indigo/30" />
        </label>
        {error && <p role="alert" className="mt-4 rounded-2xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">{error}</p>}
        <button type="submit" className="mt-5 rounded-full bg-indigo px-6 py-3 font-bold text-white hover:bg-indigo-deep">Salvar</button>
      </form>

      <div className="rounded-2xl border border-slate-200 bg-white p-6">
        <h3 className="font-display text-lg font-bold text-indigo-deep">Segundo fator (TOTP)</h3>
        <p className="mt-1 text-sm text-ink-soft">Protege o painel: mesmo com a senha, ninguém entra sem o código do seu autenticador.</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <input type="password" value={totpPassword} onChange={(e) => setTotpPassword(e.target.value)} placeholder="Senha atual" autoComplete="current-password" className="w-56 rounded-2xl border border-slate-200 bg-fundo px-4 py-2.5 outline-none focus:border-indigo" />
          <input value={totpCurrentCode} onChange={(e) => setTotpCurrentCode(e.target.value.replace(/\D/g, "").slice(0, 6))} placeholder="Código atual (se já tem 2FA)" inputMode="numeric" className="w-56 rounded-2xl border border-slate-200 bg-fundo px-4 py-2.5 outline-none focus:border-indigo" />
        </div>
        {!totpSecret ? (
          <button onClick={() => void setupTotp()} className="mt-4 rounded-full border border-indigo px-5 py-2.5 text-sm font-bold text-indigo-deep hover:bg-fundo">Ativar segundo fator</button>
        ) : (
          <div className="mt-4">
            <p className="rounded-xl bg-fundo px-3 py-2 font-mono text-sm break-all">{totpSecret}</p>
            <div className="mt-3 flex gap-2">
              <input value={totpCode} onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, "").slice(0, 6))} placeholder="Código de 6 dígitos" inputMode="numeric" className="w-48 rounded-2xl border border-slate-200 bg-fundo px-4 py-2.5 outline-none focus:border-indigo" />
              <button onClick={() => void confirmTotp()} className="rounded-full bg-indigo px-5 py-2.5 text-sm font-bold text-white hover:bg-indigo-deep">Confirmar e ativar</button>
            </div>
          </div>
        )}
        {totpMsg && <p className="mt-3 text-sm font-semibold text-ink-soft">{totpMsg}</p>}
      </div>

      <form onSubmit={changePassword} className="rounded-2xl border border-slate-200 bg-white p-6">
        <h3 className="font-display text-lg font-bold text-indigo-deep">Trocar senha</h3>
        <p className="mt-1 text-sm text-ink-soft">A troca desloga todas as outras sessões. Mínimo de 12 caracteres.</p>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <input type="password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} required placeholder="Senha atual" className="rounded-2xl border border-slate-200 bg-fundo px-4 py-3 outline-none focus:border-indigo" />
          <input type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} required minLength={12} placeholder="Nova senha (12+ caracteres)" className="rounded-2xl border border-slate-200 bg-fundo px-4 py-3 outline-none focus:border-indigo" />
        </div>
        <button type="submit" className="mt-4 rounded-full border border-indigo px-5 py-2.5 text-sm font-bold text-indigo-deep hover:bg-fundo">Trocar senha</button>
      </form>

      <div className="rounded-2xl border border-slate-200 bg-white p-6">
        <h3 className="font-display text-lg font-bold text-indigo-deep">Seus dados (LGPD)</h3>
        <p className="mt-1 text-sm text-ink-soft">Baixe todas as avaliações recebidas em CSV — é o seu direito de acesso e portabilidade (art. 18 da LGPD).</p>
        <a href="/api/admin/export" className="mt-4 inline-block rounded-full bg-indigo px-5 py-2.5 text-sm font-bold text-white hover:bg-indigo-deep">
          Baixar avaliações (CSV)
        </a>
      </div>
    </div>
  );
}
