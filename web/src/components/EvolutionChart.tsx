import type { Stats } from "../lib/api";

type Props = { evolution: Stats["evolution"] };

/** Gráfico de evolução (SVG puro, sem dependência externa). */
export function EvolutionChart({ evolution }: Props) {
  const data = evolution.slice(-14);
  if (data.length === 0) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-sm text-ink-soft">
        Ainda não há avaliações nos últimos 30 dias. Compartilhe o link de convite com seus clientes.
      </div>
    );
  }
  const max = Math.max(...data.map((d) => d.total), 1);
  const W = 640;
  const H = 180;
  const barW = Math.floor(W / data.length) - 8;
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-6">
      <div className="mb-4 flex items-baseline justify-between">
        <h3 className="font-display text-lg font-bold text-indigo-deep">Evolução — últimos 14 dias com avaliações</h3>
        <span className="text-xs text-ink-soft">
          <span className="mr-3"><span className="mr-1 inline-block h-2.5 w-2.5 rounded-sm bg-indigo" /> Google</span>
          <span><span className="mr-1 inline-block h-2.5 w-2.5 rounded-sm bg-verde" /> Privadas</span>
        </span>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Gráfico de avaliações por dia">
        {data.map((d, i) => {
          const x = i * (barW + 8) + 4;
          const googleH = (d.toGoogle / max) * (H - 30);
          const privH = (d.privateCount / max) * (H - 30);
          return (
            <g key={d.day}>
              <rect x={x} y={H - 24 - googleH - privH} width={barW} height={Math.max(privH, 0)} rx={3} fill="#16A34A" />
              <rect x={x} y={H - 24 - googleH} width={barW} height={Math.max(googleH, 0)} rx={3} fill="#3730A3" />
              <text x={x + barW / 2} y={H - 8} textAnchor="middle" fontSize={10} fill="#475569">
                {d.day.slice(5)}
              </text>
              {d.total > 0 && (
                <text x={x + barW / 2} y={H - 28 - googleH - privH} textAnchor="middle" fontSize={11} fontWeight="bold" fill="#1E1B4B">
                  {d.total}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
