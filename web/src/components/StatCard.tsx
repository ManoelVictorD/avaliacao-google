type Props = {
  label: string;
  value: string;
  hint: string;
  accent?: boolean;
};

export function StatCard({ label, value, hint, accent = false }: Props) {
  return (
    <div
      className={`rounded-3xl border p-5 shadow-sm ${
        accent
          ? "border-indigo/30 bg-gradient-to-br from-indigo to-verde-dark text-white"
          : "border-slate-200 bg-white"
      }`}
    >
      <p className={`text-xs font-bold uppercase tracking-widest ${accent ? "text-indigo-soft" : "text-ink-soft/70"}`}>{label}</p>
      <p className={`mt-2 font-display text-4xl font-bold ${accent ? "text-white" : "text-indigo-deep"}`}>{value}</p>
      <p className={`mt-1 text-sm ${accent ? "text-indigo-soft" : "text-ink-soft"}`}>{hint}</p>
    </div>
  );
}
