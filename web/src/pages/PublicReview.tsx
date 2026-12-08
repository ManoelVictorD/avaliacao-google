import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { client, type Challenge, type PublicBusiness, type ReviewResponse } from "../lib/api";
import { Stars, ratingLabel } from "../components/Stars";

type Phase = "form" | "done";

/**
 * Página pública de avaliação — o link que o negócio local envia ao cliente.
 * Mobile-first, identidade própria: índigo + verde + amarelo-estrela sobre fundo claro. Sem marca do Google:
 * o design é original; o Google aparece só como destino do botão final.
 */
export function PublicReview() {
  const { slug } = useParams<{ slug: string }>();
  const [business, setBusiness] = useState<PublicBusiness | null>(null);
  const [challenge, setChallenge] = useState<Challenge | null>(null);
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [authorName, setAuthorName] = useState("");
  const [answer, setAnswer] = useState("");
  const [phase, setPhase] = useState<Phase>("form");
  const [result, setResult] = useState<ReviewResponse | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    if (!slug) return;
    client
      .getBusiness(slug)
      .then(setBusiness)
      .catch(() => setNotFound(true));
    client.getChallenge(slug).then(setChallenge).catch(() => undefined);
  }, [slug]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!slug || !challenge) return;
    if (rating === 0) {
      setError("Escolha de 1 a 5 estrelas para avaliar.");
      return;
    }
    setError("");
    setLoading(true);
    try {
      const res = await client.submitReview(slug, {
        rating,
        comment,
        authorName,
        website: "",
        challengeId: challenge.id,
        challengeAnswer: answer,
      });
      setResult(res);
      setPhase("done");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível enviar. Tente de novo.");
      // Desafio é de uso único: pede outro.
      client.getChallenge(slug).then(setChallenge).catch(() => undefined);
    } finally {
      setLoading(false);
    }
  }

  if (notFound) {
    return (
      <Shell>
        <div className="rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <p className="font-display text-2xl font-bold text-indigo-deep">Link não encontrado</p>
          <p className="mt-2 text-ink-soft">Confira o link com o estabelecimento ou peça um novo.</p>
        </div>
      </Shell>
    );
  }

  if (phase === "done" && result) {
    const happy = result.destination === "google";
    return (
      <Shell>
        <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
          <div className="bg-gradient-to-r from-indigo to-verde-dark px-6 py-8 text-center text-white">
            <p className="text-5xl">♥</p>
            <h1 className="mt-3 font-display text-3xl font-bold">{result.thankYouMessage}</h1>
          </div>
          <div className="px-6 py-8 text-center">
            {happy ? (
              <>
                <p className="text-lg text-ink">
                  Você avaliou com <strong className="text-indigo-deep">{rating} estrela{rating > 1 ? "s" : ""}</strong> — que bom!
                  Sua avaliação pública no Google ajuda muito {business?.name ?? "a gente"} a receber novos clientes.
                </p>
                <a
                  href={result.googleUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-6 inline-block rounded-full bg-indigo px-8 py-4 text-lg font-bold text-white shadow-lg shadow-indigo/30 transition hover:bg-indigo-deep"
                >
                  Avaliar no Google →
                </a>
                <p className="mt-4 text-sm text-ink-soft">
                  Você será levado ao perfil da empresa no Google para publicar sua avaliação por lá.
                </p>
              </>
            ) : (
              <>
                <p className="text-lg text-ink">
                  Sua mensagem foi enviada <strong className="text-indigo-deep">em privado</strong> para a equipe
                  {business ? ` de ${business.name}` : ""}. Ninguém mais vai ver — e a empresa vai poder responder e melhorar.
                </p>
                <p className="mt-4 text-sm text-ink-soft">
                  Obrigado pela sinceridade: é ela que faz um negócio local ficar melhor.
                </p>
              </>
            )}
          </div>
        </div>
      </Shell>
    );
  }

  return (
    <Shell>
      <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
        <div className="bg-gradient-to-r from-indigo via-indigo-deep to-verde px-6 py-8 text-center text-white">
          <p className="text-xs font-bold uppercase tracking-[0.25em] text-indigo-soft">AvaliaBem</p>
          <h1 className="mt-2 font-display text-3xl font-bold leading-tight sm:text-4xl">
            {business ? `Como foi sua experiência em ${business.name}?` : "Carregando…"}
          </h1>
          <p className="mt-2 text-indigo-50">Sua opinião leva menos de 1 minuto — e faz diferença de verdade.</p>
        </div>

        <form onSubmit={submit} className="px-6 py-8">
          <div className="flex flex-col items-center">
            <Stars value={rating} onChange={setRating} />
            <p className="mt-2 h-6 text-sm font-semibold text-indigo-deep">{rating > 0 ? ratingLabel(rating) : "Toque nas estrelas"}</p>
          </div>

          <label className="mt-6 block">
            <span className="text-sm font-bold text-ink">Conte como foi <span className="font-normal text-ink-soft">(o que você gostou — ou o que pode melhorar)</span></span>
            <textarea
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              required
              minLength={1}
              maxLength={1000}
              rows={4}
              placeholder="Ex.: Atendimento ótimo, cheguei e fui atendido na hora…"
              className="mt-2 w-full rounded-2xl border border-slate-200 bg-fundo px-4 py-3 text-ink outline-none focus:border-indigo focus:ring-2 focus:ring-indigo/30"
            />
          </label>

          <label className="mt-4 block">
            <span className="text-sm font-bold text-ink">Seu nome <span className="font-normal text-ink-soft">(opcional)</span></span>
            <input
              value={authorName}
              onChange={(e) => setAuthorName(e.target.value)}
              maxLength={80}
              placeholder="Como você quer ser chamado"
              className="mt-2 w-full rounded-2xl border border-slate-200 bg-fundo px-4 py-3 text-ink outline-none focus:border-indigo focus:ring-2 focus:ring-indigo/30"
            />
          </label>

          {challenge && (
            <label className="mt-4 block">
              <span className="text-sm font-bold text-ink">Só para confirmar que você não é um robô: {challenge.question}</span>
              <input
                value={answer}
                onChange={(e) => setAnswer(e.target.value)}
                required
                inputMode="numeric"
                autoComplete="off"
                placeholder="Sua resposta"
                className="mt-2 w-40 rounded-2xl border border-slate-200 bg-fundo px-4 py-3 text-ink outline-none focus:border-indigo focus:ring-2 focus:ring-indigo/30"
              />
            </label>
          )}

          {/* Honeypot anti-bot: invisível para humanos. */}
          <div aria-hidden="true" className="hidden">
            <label>
              Site
              <input name="website" tabIndex={-1} autoComplete="off" />
            </label>
          </div>

          {error && (
            <p role="alert" className="mt-4 rounded-2xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading || !challenge}
            className="mt-6 w-full rounded-full bg-indigo py-4 text-lg font-bold text-white shadow-lg shadow-indigo/30 transition hover:bg-indigo-deep disabled:opacity-50"
          >
            {loading ? "Enviando…" : "Enviar minha avaliação"}
          </button>

          <p className="mt-4 text-center text-xs leading-relaxed text-ink-soft">
            Sua avaliação é registrada para a empresa. Notas 4 e 5 vão para o Google (avaliação pública);
            notas 1 a 3 vão para o canal privado da empresa. Seus dados não são vendidos nem compartilhados.
          </p>
        </form>
      </div>
    </Shell>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-fundo bg-[radial-gradient(ellipse_at_top,rgba(55,48,163,0.14),transparent_55%),radial-gradient(ellipse_at_bottom,rgba(22,163,74,0.10),transparent_55%)]">
      <main className="mx-auto w-full max-w-xl px-4 py-10 sm:py-14">{children}</main>
      <footer className="pb-8 text-center text-xs text-ink-soft">
        Feito com AvaliaBem — reputação de negócio local
      </footer>
    </div>
  );
}
