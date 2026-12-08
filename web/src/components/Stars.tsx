type StarsProps = {
  value: number;
  onChange?: (v: number) => void;
  size?: "lg" | "md";
  readonly?: boolean;
};

const LABELS = ["", "Péssimo", "Ruim", "Ok", "Bom", "Excelente"];

/** Seletor de estrelas — o gesto central do produto. */
export function Stars({ value, onChange, size = "lg", readonly = false }: StarsProps) {
  const cls = size === "lg" ? "text-5xl" : "text-2xl";
  return (
    <div className="flex items-center gap-1" role="radiogroup" aria-label="Nota de 1 a 5 estrelas">
      {[1, 2, 3, 4, 5].map((n) => {
        const filled = n <= value;
        return (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={value === n}
            aria-label={`${n} estrela${n > 1 ? "s" : ""} — ${LABELS[n]}`}
            disabled={readonly}
            onClick={() => onChange?.(n)}
            className={`${cls} leading-none transition-transform duration-150 ${
              readonly ? "cursor-default" : "cursor-pointer hover:scale-110 active:scale-95"
            } ${filled ? "text-star" : "text-slate-300"}`}
            style={filled ? { textShadow: "0 2px 12px rgba(234,179,8,.45)" } : undefined}
          >
            ★
          </button>
        );
      })}
    </div>
  );
}

export function ratingLabel(rating: number): string {
  return LABELS[rating] ?? "";
}
