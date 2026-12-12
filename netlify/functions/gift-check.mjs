// Page publique « Voir ma carte » : renvoie la carte sans aucune adresse e-mail.
import { json, fail, cards, cleanCode, status } from "../lib/gift.mjs";

export default async (req) => {
  const code = cleanCode(new URL(req.url).searchParams.get("code"));
  if (!code) return fail("Ce code n'a pas le bon format (ex. CADEAU-AB12CD).");
  const c = await cards().get(code, { type: "json" });
  if (!c) { await new Promise(r => setTimeout(r, 600)); return fail("Je ne trouve pas ce code. Vérifiez-le, ou écrivez à Anita.", 404); }
  return json({ code: c.code, amount: c.amount, from: c.from, to: c.to, message: c.message, occasion: c.occasion, expiresAt: c.expiresAt, usedAt: c.usedAt, status: status(c) });
};

export const config = { path: "/api/gift-check", method: "GET" };
