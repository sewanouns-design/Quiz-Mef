import { NextRequest, NextResponse } from "next/server";
import { isSameOriginRequest } from "@/lib/auth";
import { isValidEmail, normalizeEmail } from "@/lib/validation";
import { checkAndRecordRateLimit, getClientIp } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

const RATE_LIMIT_ROUTE = "lesson-subscribe";
const RATE_LIMIT_MAX = 5;
const RATE_LIMIT_WINDOW_MINUTES = 15;
const ECODIM_SUBSCRIPTIONS_URL = "https://ecodim-xi.vercel.app/api/v1/subscriptions";

/**
 * Abonnement à la "leçon du jour" par email, via le service partenaire
 * Ecodim. La clé Bearer ne quitte jamais le serveur : cette route fait
 * l'appel elle-même, le client n'envoie qu'un email.
 */
export async function POST(request: NextRequest) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: "Requête refusée (origine invalide)" }, { status: 403 });
  }

  const ip = getClientIp(request);
  if (await checkAndRecordRateLimit(ip, RATE_LIMIT_ROUTE, RATE_LIMIT_MAX, RATE_LIMIT_WINDOW_MINUTES)) {
    return NextResponse.json(
      { error: "Trop de tentatives. Réessaie dans quelques minutes." },
      { status: 429 }
    );
  }

  const body = await request.json().catch(() => ({}));
  const email = typeof body?.email === "string" ? body.email.trim() : "";

  if (!isValidEmail(email)) {
    return NextResponse.json({ error: "Le format de l'email n'est pas valide." }, { status: 400 });
  }

  const apiKey = process.env.ECODIM_SUBSCRIPTION_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { error: "Service d'abonnement indisponible pour le moment." },
      { status: 500 }
    );
  }

  let upstream: Response;
  try {
    upstream = await fetch(ECODIM_SUBSCRIPTIONS_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ email: normalizeEmail(email) }),
    });
  } catch {
    return NextResponse.json(
      { error: "Le service d'abonnement n'a pas répondu. Réessaie plus tard." },
      { status: 502 }
    );
  }

  if (upstream.status === 202) {
    return NextResponse.json({ ok: true });
  }

  if (upstream.status === 400) {
    const data = await upstream.json().catch(() => ({}));
    return NextResponse.json(
      { error: data?.message || "Cette adresse email a été refusée." },
      { status: 400 }
    );
  }

  if (upstream.status === 429) {
    const retryAfter = upstream.headers.get("Retry-After");
    return NextResponse.json(
      {
        error: retryAfter
          ? `Trop de demandes pour le moment. Réessaie dans ${retryAfter} secondes.`
          : "Trop de demandes pour le moment. Réessaie plus tard.",
      },
      { status: 429 }
    );
  }

  // 401/403 : problème de configuration côté clé, jamais la faute de
  // l'utilisateur — on ne lui montre aucun détail technique.
  console.error(`Ecodim subscription API error: HTTP ${upstream.status}`);
  return NextResponse.json(
    { error: "Une erreur est survenue. Réessaie plus tard." },
    { status: 502 }
  );
}
