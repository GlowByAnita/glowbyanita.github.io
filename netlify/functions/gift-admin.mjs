// Espace Anita (protégé par le code PIN) : liste, marquer utilisée / annuler, renvoyer l'e-mail.
import { env, json, fail, cards, cleanCode, sendCard } from "../lib/gift.mjs";

const wait = ms => new Promise(r => setTimeout(r, ms));
function samePin(a, b) {
  const x = new TextEncoder().encode(String(a)), y = new TextEncoder().encode(String(b));
  let d = x.length ^ y.length; for (let i = 0; i < Math.max(x.length, y.length); i++) d |= (x[i] || 0) ^ (y[i] || 0);
  return d === 0;
}

export default async (req) => {
  const PIN = env("GIFT_ADMIN_PIN");
  if (!PIN) return fail("Le code PIN n'est pas encore configuré (GIFT_ADMIN_PIN).", 503);
  let b; try { b = await req.json(); } catch { return fail("Demande illisible."); }
  if (!samePin(b.pin || "", PIN)) { await wait(1500); return fail("Code PIN incorrect.", 401); }

  const store = cards();
  if (b.action === "list") {
    const { blobs } = await store.list();
    const all = (await Promise.all(blobs.map(x => store.get(x.key, { type: "json" })))).filter(Boolean);
    all.sort((a, c) => (c.createdAt || "").localeCompare(a.createdAt || ""));
    return json({ cards: all });
  }

  const code = cleanCode(b.code);
  const c = code && await store.get(code, { type: "json" });
  if (!c) return fail("Carte introuvable.", 404);

  if (b.action === "use" || b.action === "unuse") {
    c.usedAt = b.action === "use" ? new Date().toISOString() : null;
    await store.setJSON(code, c);
    return json({ ok: true, card: c });
  }
  if (b.action === "resend") {
    try { await sendCard(c); return json({ ok: true }); }
    catch (e) { console.error("Renvoi", e.message); return fail(e.message.includes("configuré") ? e.message : "L'e-mail n'a pas pu partir. Réessayez.", 502); }
  }
  return fail("Action inconnue.");
};

export const config = { path: "/api/gift-admin", method: "POST" };
