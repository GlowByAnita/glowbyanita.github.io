// Stripe prévient ici quand un paiement est terminé : on crée la carte et on envoie les e-mails.
import Stripe from "stripe";
import { env, json, cards, sessions, newCode, send, sendCard, buyerConfirmMail, anitaMail, ANITA } from "../lib/gift.mjs";

export default async (req) => {
  const key = env("STRIPE_SECRET_KEY"), secret = env("STRIPE_WEBHOOK_SECRET");
  if (!key || !secret) return json({ error: "Stripe n'est pas configuré." }, 503);

  const raw = await req.text();
  let event;
  try { event = new Stripe(key).webhooks.constructEvent(raw, req.headers.get("stripe-signature"), secret); }
  catch (e) { console.error("Signature Stripe invalide", e.message); return json({ error: "Signature invalide" }, 400); }

  if (event.type !== "checkout.session.completed") return json({ ok: true });
  const s = event.data.object, m = s.metadata || {};
  if (m.type !== "giftcard" || s.payment_status !== "paid") return json({ ok: true });

  // Une seule carte par paiement, même si Stripe renvoie l'événement plusieurs fois
  const idx = sessions();
  if (await idx.get(s.id)) return json({ ok: true, duplicate: true });

  const store = cards();
  let code; do { code = newCode(); } while (await store.getMetadata(code));
  const now = new Date(), exp = new Date(now); exp.setFullYear(exp.getFullYear() + 1);
  const c = {
    code, amount: Number(m.amount) || Math.round((s.amount_total || 0) / 100), occasion: m.occ || "", from: m.from || "", to: m.to || "",
    message: m.msg || "", buyerEmail: m.email || s.customer_details?.email || "", recipientEmail: m.tomail || "",
    dest: m.dest === "direct" && m.tomail ? "direct" : "me", createdAt: now.toISOString(), expiresAt: exp.toISOString(),
    usedAt: null, stripeSessionId: s.id
  };
  const { modified } = await idx.set(s.id, code, { onlyIfNew: true });
  if (!modified) return json({ ok: true, duplicate: true });
  await store.setJSON(code, c);

  // Les e-mails : un échec n'empêche pas la carte d'exister (elle peut être renvoyée depuis la page de gestion)
  const tries = [
    ["carte", () => sendCard(c)],
    ...(c.dest === "direct" ? [["confirmation acheteur", () => { const b = buyerConfirmMail(c); return send(c.buyerEmail, b.subject, b.html, b.text); }]] : []),
    ["copie Anita", () => { const a = anitaMail(c); return send(ANITA, a.subject, a.html, a.text); }]
  ];
  for (const [name, fn] of tries) { try { await fn(); } catch (e) { console.error(`E-mail ${name} non envoyé pour ${code}`, e.message); } }
  return json({ ok: true, code });
};

export const config = { path: "/api/stripe-webhook", method: "POST" };
