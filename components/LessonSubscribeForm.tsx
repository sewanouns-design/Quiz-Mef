"use client";

import { useState } from "react";

export default function LessonSubscribeForm() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/lesson-subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
        body: JSON.stringify({ email }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || "Une erreur est survenue.");
      }
      setSent(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Une erreur est survenue.");
    } finally {
      setLoading(false);
    }
  }

  if (sent) {
    return (
      <div className="mt-12 rounded-3xl border border-green-100 bg-green-50 p-6 text-center shadow-sm sm:p-8">
        <p className="text-lg font-semibold text-green-800">
          ✅ Vérifie ta boîte mail pour confirmer ton abonnement à la leçon du jour.
        </p>
      </div>
    );
  }

  return (
    <div className="mt-12 rounded-3xl border border-blue-100 bg-white p-6 text-center shadow-sm sm:p-8">
      <p className="text-lg font-semibold text-slate-700">
        Reçois la leçon du jour chaque matin, directement par email.
      </p>
      <form onSubmit={handleSubmit} className="mx-auto mt-5 flex max-w-md flex-col gap-3 sm:flex-row">
        <input
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="ton.email@exemple.com"
          className="input-field flex-1"
        />
        <button type="submit" className="btn-accent whitespace-nowrap" disabled={loading}>
          {loading ? "Envoi..." : "S'abonner"}
        </button>
      </form>
      {error && <p className="mt-3 text-sm font-medium text-red-600">{error}</p>}
    </div>
  );
}
