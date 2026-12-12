export type Destination = "google" | "private";

export type PublicBusiness = {
  name: string;
  slug: string;
  thankYouMessage: string;
};

export type Challenge = { id: string; question: string };

export type ReviewResponse = {
  ok: boolean;
  destination: Destination;
  googleUrl?: string;
  thankYouMessage: string;
};

export type Stats = {
  total: number;
  average: number;
  toGoogle: number;
  privateCount: number;
  googleShare: number;
  byRating: Record<string, number>;
  evolution: { day: string; total: number; toGoogle: number; privateCount: number }[];
  pendingAlerts: number;
};

export type Review = {
  id: string;
  rating: number;
  comment: string;
  authorName: string | null;
  destination: Destination;
  alertAcknowledged: boolean;
  createdAt: string;
};

export type Alert = {
  id: string;
  rating: number;
  comment: string;
  authorName: string | null;
  createdAt: string;
};

export type BusinessInfo = {
  id: string;
  slug: string;
  name: string;
  googleUrl: string;
  thankYouMessage: string;
  inviteUrl: string;
};

async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    credentials: "include",
    headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
    ...init,
  });
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) throw new Error(data.error ?? `Erro ${res.status}`);
  return data as T;
}

export const client = {
  getBusiness: (slug: string) => api<PublicBusiness>(`/api/public/${slug}`),
  getChallenge: (slug: string) => api<Challenge>(`/api/public/${slug}/challenge`),
  submitReview: (slug: string, body: Record<string, unknown>) =>
    api<ReviewResponse>(`/api/public/${slug}/review`, { method: "POST", body: JSON.stringify(body) }),
  login: (body: { email: string; password: string; totpCode?: string }) =>
    api<{ ok: boolean; totpEnabled: boolean }>("/api/auth/login", { method: "POST", body: JSON.stringify(body) }),
  logout: () => api<{ ok: boolean }>("/api/auth/logout", { method: "POST", body: "{}" }),
  me: () => api<{ email: string; businessId: string }>("/api/auth/me"),
  getStats: () => api<Stats>("/api/admin/stats"),
  getReviews: (filter: string) => api<{ reviews: Review[] }>(`/api/admin/reviews?filter=${filter}`),
  getAlerts: () => api<{ alerts: Alert[] }>("/api/admin/alerts"),
  ackAlert: (id: string) => api<{ ok: boolean }>(`/api/admin/alerts/${id}/ack`, { method: "POST", body: "{}" }),
  deleteReview: (id: string) =>
    api<{ ok: boolean }>(`/api/admin/reviews/${id}`, { method: "DELETE" }),
  getBusinessInfo: () => api<BusinessInfo>("/api/admin/business"),
  updateBusiness: (body: Record<string, unknown>) =>
    api<{ ok: boolean }>("/api/admin/business", { method: "PATCH", body: JSON.stringify(body) }),
  getAudit: () => api<{ entries: { actor: string; action: string; resource: string; created_at: string }[] }>("/api/admin/audit"),
  totpSetup: (currentPassword: string, currentCode?: string) =>
    api<{ secret: string; otpauthUrl: string }>("/api/admin/totp/setup", {
      method: "POST",
      body: JSON.stringify({ currentPassword, currentCode: currentCode || undefined }),
    }),
  totpConfirm: (code: string, currentPassword: string, currentCode?: string) =>
    api<{ ok: boolean }>("/api/admin/totp/confirm", {
      method: "POST",
      body: JSON.stringify({ code, currentPassword, currentCode: currentCode || undefined }),
    }),
  changePassword: (currentPassword: string, newPassword: string) =>
    api<{ ok: boolean }>("/api/admin/password", { method: "POST", body: JSON.stringify({ currentPassword, newPassword }) }),
};
