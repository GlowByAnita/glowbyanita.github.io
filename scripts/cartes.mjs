// Robot des cartes cadeaux Glow by Anita (lancé par GitHub Actions).
//   node scripts/cartes.mjs robot                 -> crée le lien Stripe si besoin, envoie les nouvelles cartes, met à jour le site
//   node scripts/cartes.mjs gerer CODE ACTION     -> ACTION = utilisee | annuler | renvoyer
// Les infos des cartes restent dans Stripe (métadonnées du paiement) : rien de personnel n'est écrit dans le dépôt.
import Stripe from "stripe";
import nodemailer from "nodemailer";
import { createHash, randomInt } from "node:crypto";
import { readFileSync, writeFileSync, appendFileSync } from "node:fs";

const SITE = "https://glowbyanita.github.io";
const ANITA = "glowbyanita9@gmail.com";
const CONFIG = "public/carte-cadeau/config.json";
const CARDS = "public/carte-cadeau/cards.json";
const env = k => String(process.env[k] || "").trim();
const say = t => { console.log(t); if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, t + "\n"); };

if (!env("STRIPE_SECRET_KEY")) { say("⏸️ Le robot attend le secret STRIPE_SECRET_KEY dans GitHub (Settings → Secrets and variables → Actions)."); process.exit(0); }
const KEY = env("STRIPE_SECRET_KEY");
// Aide au diagnostic sans jamais montrer la clé : début (public), longueur, et caractères suspects
const keyInfo = () => `la clé commence par « ${KEY.slice(0, 8)} », fait ${KEY.length} caractères${/[.…•\s]/.test(KEY) ? ", et contient des points ou des espaces (clé masquée recopiée ?)" : ""}`;
const stripe = new Stripe(KEY);

// ---------- Outils ----------
const ALPHA = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const newCode = () => "CADEAU-" + Array.from({ length: 8 }, () => ALPHA[randomInt(ALPHA.length)]).join("");
export const clean = s => { const c = String(s || "").toUpperCase().replace(/[^A-Z0-9]/g, ""); return c.startsWith("CADEAU") && c.length === 14 ? "CADEAU-" + c.slice(6) : null; };
const hash = code => createHash("sha256").update(code).digest("hex");
const eur = n => Number(n).toLocaleString("fr-FR") + " €";
const day = iso => new Date(iso).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Paris" });
const okMail = s => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s || "");
const esc = s => String(s ?? "").replace(/[&<>"']/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
const readJSON = (p, d) => { try { return JSON.parse(readFileSync(p, "utf8")); } catch { return d; } };
const field = (s, key) => (s.custom_fields || []).find(f => f.key === key)?.text?.value?.trim() || "";

// ---------- Lien de paiement Stripe (créé une seule fois) ----------
async function ensureLink() {
  const cfg = readJSON(CONFIG, {});
  if (cfg.paymentLinkId) return cfg;
  // Un lien existe peut-être déjà dans Stripe (créé par un passage précédent) : on le réutilise
  for await (const l of stripe.paymentLinks.list({ active: true, limit: 100 })) {
    if (l.metadata?.type === "giftcard") {
      const out = { paymentLinkId: l.id, url: l.url };
      writeFileSync(CONFIG, JSON.stringify(out, null, 2) + "\n");
      say(`🔗 Lien de paiement Stripe retrouvé : ${l.url}`);
      return out;
    }
  }
  const price = await stripe.prices.create({
    currency: "eur",
    custom_unit_amount: { enabled: true, minimum: 2000, maximum: 100000, preset: 5000 },
    product_data: { name: "Carte cadeau Glow by Anita" }
  });
  const link = await stripe.paymentLinks.create({
    line_items: [{ price: price.id, quantity: 1 }],
    custom_fields: [
      { key: "pour", label: { type: "custom", custom: "Pour (prénom de la personne)" }, type: "text", optional: true },
      { key: "de", label: { type: "custom", custom: "De la part de (votre prénom)" }, type: "text", optional: true },
      { key: "emaildest", label: { type: "custom", custom: "E-mail de la personne (vide = à moi)" }, type: "text", optional: true }
    ],
    after_completion: { type: "redirect", redirect: { url: `${SITE}/carte-cadeau/merci/` } },
    metadata: { type: "giftcard" }
  });
  const out = { paymentLinkId: link.id, url: link.url };
  writeFileSync(CONFIG, JSON.stringify(out, null, 2) + "\n");
  say(`✅ Lien de paiement Stripe créé : ${link.url}`);
  return out;
}

// ---------- Toutes les cartes payées ----------
async function allCards(linkId) {
  const list = [];
  for await (const s of stripe.checkout.sessions.list({ payment_link: linkId, status: "complete", limit: 100, expand: ["data.payment_intent"] })) {
    if (s.payment_status !== "paid" || !s.payment_intent || typeof s.payment_intent === "string") continue;
    list.push({ s, pi: s.payment_intent });
  }
  return list;
}
const cardOf = ({ s, pi }) => ({
  code: pi.metadata.gift_code, amount: Math.round((s.amount_total || 0) / 100), to: pi.metadata.gift_to || "", from: pi.metadata.gift_from || "",
  buyer: s.customer_details?.email || "", dest: pi.metadata.gift_dest || "", created: new Date(s.created * 1000).toISOString(),
  expires: pi.metadata.gift_expires, used: pi.metadata.gift_used || "", sent: pi.metadata.gift_sent === "1"
});

// ---------- E-mails ----------
let transport;
async function send(to, subject, html, text) {
  if (!env("GMAIL_USER") || !env("GMAIL_APP_PASSWORD")) throw new Error("Il manque GMAIL_USER ou GMAIL_APP_PASSWORD dans GitHub.");
  transport ||= nodemailer.createTransport({ service: "gmail", auth: { user: env("GMAIL_USER"), pass: env("GMAIL_APP_PASSWORD").replace(/\s+/g, "") } });
  await transport.sendMail({ from: `"Glow by Anita" <${env("GMAIL_USER")}>`, to, replyTo: ANITA, subject, html, text });
}
function cardMail(c) {
  const link = `${SITE}/carte-cadeau/voir/?code=${encodeURIComponent(c.code)}`;
  const hello = c.to ? `Bonjour ${c.to} 🎁` : "Bonjour 🎁";
  const who = c.from ? `${c.from} vous offre` : "Vous avez reçu";
  const text = [hello, "", `${who} une carte cadeau Glow by Anita de ${eur(c.amount)} !`, "", `Votre code : ${c.code}`, `Valable jusqu'au ${day(c.expires)}.`,
    "", `Voir votre carte : ${link}`, "", `Pour l'utiliser : réservez votre prestation sur ${SITE.replace("https://", "")} (packs, location de matériel, décoration) et donnez ce code. Le montant est déduit de votre total, en une seule fois.`,
    "", "À très vite,", "Anita — Glow by Anita", "glowbyanita9@gmail.com · 06 38 85 89 86 · Instagram @glowby_anita"].join("\n");
  const html = `<!doctype html><html><body style="margin:0;background:#fbf3ed;font-family:Georgia,'Times New Roman',serif;color:#3a2a22">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#fbf3ed"><tr><td align="center" style="padding:28px 14px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#ffffff;border:1px solid #ecdcd3;border-radius:160px 160px 20px 20px">
<tr><td align="center" style="padding:56px 28px 8px;font-family:Arial,sans-serif;font-size:11px;letter-spacing:4px;color:#b88a4e">GLOW BY ANITA</td></tr>
<tr><td align="center" style="padding:6px 28px 0;font-size:26px">${esc(hello)}</td></tr>
<tr><td align="center" style="padding:10px 28px 0;font-family:Arial,sans-serif;font-size:16px;line-height:1.5">${esc(who)} une carte cadeau de <b>${esc(eur(c.amount))}</b>.</td></tr>
<tr><td align="center" style="padding:24px 22px">
  <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="max-width:360px;background:#3a2a22;border-radius:16px"><tr><td style="padding:22px 24px;border:1px solid #b88a4e;border-radius:16px">
    <div style="font-family:Arial,sans-serif;font-size:10px;letter-spacing:4px;color:#fbf3ed">GLOW BY ANITA</div>
    <div style="font-size:28px;color:#fbf3ed;padding-top:18px;line-height:1">Carte <i style="color:#e2cfc6">cadeau</i></div>
    <div style="font-size:30px;color:#fbf3ed;text-align:right;padding-top:14px">${esc(eur(c.amount))}</div>
    <div style="font-family:Arial,sans-serif;font-size:12px;color:#e2cfc6">${c.to ? "Pour " + esc(c.to) : ""}${c.to && c.from ? " · " : ""}${c.from ? "de la part de " + esc(c.from) : ""}</div>
  </td></tr></table></td></tr>
<tr><td align="center" style="font-family:Arial,sans-serif;font-size:13px;color:#86736a">Votre code</td></tr>
<tr><td align="center" style="padding:6px 0 4px"><span style="display:inline-block;background:#f1e1cd;border-radius:12px;padding:10px 18px;font-family:Arial,sans-serif;font-size:20px;font-weight:bold;letter-spacing:3px">${esc(c.code)}</span></td></tr>
<tr><td align="center" style="font-family:Arial,sans-serif;font-size:14px;padding-bottom:18px">Valable jusqu'au <b>${esc(day(c.expires))}</b></td></tr>
<tr><td style="padding:0 30px;font-family:Arial,sans-serif;font-size:15px;line-height:1.55"><b>Pour l'utiliser :</b> réservez votre prestation (packs, location de matériel, décoration) et donnez ce code. Le montant est déduit de votre total, en une seule fois.</td></tr>
<tr><td align="center" style="padding:22px 28px"><a href="${link}" style="display:inline-block;background:#3a2a22;color:#fbf3ed;text-decoration:none;font-family:Arial,sans-serif;font-weight:bold;font-size:15px;padding:14px 26px;border-radius:99px">Voir ma carte</a></td></tr>
<tr><td align="center" style="padding:0 28px 30px;font-family:Arial,sans-serif;font-size:12px;color:#86736a;line-height:1.6">Anita — Glow by Anita · Châtel-Guyon (63)<br>glowbyanita9@gmail.com · 06 38 85 89 86 · Instagram @glowby_anita</td></tr>
</table></td></tr></table></body></html>`;
  return { subject: "Votre carte cadeau Glow by Anita 🎁", html, text };
}
const plain = (title, lines) => ({ text: [title, "", ...lines].join("\n"), html: `<div style="font-family:Arial,sans-serif;color:#3a2a22;max-width:520px"><h2 style="font-family:Georgia,serif;font-weight:normal">${esc(title)}</h2>${lines.map(l => `<p>${esc(l)}</p>`).join("")}</div>` });

async function sendAll(c) {
  const m = cardMail(c); await send(c.dest, m.subject, m.html, m.text);
  if (c.buyer && c.dest !== c.buyer) { const b = plain("Merci pour votre achat !", [`Votre carte cadeau de ${eur(c.amount)} a bien été envoyée à ${c.dest}.`, `Code : ${c.code} · valable jusqu'au ${day(c.expires)}.`, "Anita — Glow by Anita"]); await send(c.buyer, "Votre carte cadeau a bien été envoyée 🎁", b.html, b.text).catch(e => say(`⚠️ Confirmation acheteur non envoyée : ${e.message}`)); }
  const a = plain("Nouvelle carte cadeau vendue 🎉", [`Montant : ${eur(c.amount)}`, `Code : ${c.code}`, `Pour : ${c.to || "—"} · De la part de : ${c.from || "—"}`, `Acheteur : ${c.buyer}`, `Envoyée à : ${c.dest}`, `Valable jusqu'au ${day(c.expires)}`, "Tout est automatique. Quand la personne utilise sa carte : GitHub → Actions → « Gérer une carte cadeau »."]);
  await send(ANITA, `Nouvelle carte cadeau vendue : ${eur(c.amount)} — ${c.code}`, a.html, a.text).catch(e => say(`⚠️ Copie pour Anita non envoyée : ${e.message}`));
}

// ---------- Page publique : uniquement des empreintes de codes, jamais d'e-mails ----------
function writePublic(cards) {
  const out = {};
  for (const c of cards) if (c.code) out[hash(c.code)] = { a: c.amount, t: c.to, f: c.from, e: c.expires, u: c.used || null };
  const json = JSON.stringify(out, null, 1) + "\n";
  let old = ""; try { old = readFileSync(CARDS, "utf8"); } catch {}
  if (json !== old) writeFileSync(CARDS, json);
}
function summary(cards) {
  say(`\n### Cartes cadeaux (${cards.length})\n`);
  if (!cards.length) { say("Aucune carte vendue pour l'instant."); return; }
  say("| Code | Montant | Pour | De | Acheteur | Achetée le | Statut |\n|---|---|---|---|---|---|---|");
  for (const c of [...cards].sort((a, b) => b.created.localeCompare(a.created))) {
    const st = c.used ? `Utilisée le ${day(c.used)}` : new Date(c.expires) < new Date() ? "Expirée" : `Valable jusqu'au ${day(c.expires)}`;
    say(`| ${c.code} | ${eur(c.amount)} | ${c.to || "—"} | ${c.from || "—"} | ${c.buyer} | ${day(c.created)} | ${st}${c.sent ? "" : " ⚠️ e-mail pas encore parti"} |`);
  }
}

// ---------- Commandes ----------
async function robot() {
  const cfg = await ensureLink();
  const rows = await allCards(cfg.paymentLinkId);
  for (const r of rows) {
    const { s, pi } = r;
    if (!pi.metadata.gift_code) {
      const exp = new Date(s.created * 1000); exp.setFullYear(exp.getFullYear() + 1);
      const destTyped = field(s, "emaildest");
      const meta = { gift_code: newCode(), gift_expires: exp.toISOString(), gift_to: field(s, "pour").slice(0, 60), gift_from: field(s, "de").slice(0, 60),
        gift_dest: okMail(destTyped) ? destTyped : (s.customer_details?.email || ""), gift_sent: "0", gift_used: "" };
      r.pi = await stripe.paymentIntents.update(pi.id, { metadata: meta });
      say(`🆕 Nouvelle carte ${meta.gift_code} (${eur(Math.round(s.amount_total / 100))})`);
    }
    const c = cardOf(r);
    if (!c.sent && c.dest) {
      try { await sendAll(c); r.pi = await stripe.paymentIntents.update(r.pi.id, { metadata: { gift_sent: "1" } }); say(`📧 Carte ${c.code} envoyée à ${c.dest}`); }
      catch (e) { say(`⚠️ E-mail de la carte ${c.code} non envoyé (nouvel essai au prochain passage) : ${e.message}`); }
    }
  }
  const cards = rows.map(cardOf);
  writePublic(cards); summary(cards);
}

async function gerer(raw, action) {
  if (action === "test-email") {
    const exp = new Date(); exp.setFullYear(exp.getFullYear() + 1);
    const m = cardMail({ code: "CADEAU-EXEMPLE1", amount: 50, to: "Maman", from: "Julie", expires: exp.toISOString() });
    await send(ANITA, "[TEST] " + m.subject, m.html, m.text);
    say(`📧 E-mail de test envoyé à ${ANITA}.`); return;
  }
  const code = clean(raw);
  if (!code) { say(`❌ Ce code n'a pas le bon format : « ${raw} » (exemple : CADEAU-AB12CD34).`); process.exit(1); }
  const cfg = await ensureLink();
  const rows = await allCards(cfg.paymentLinkId);
  const r = rows.find(x => x.pi.metadata.gift_code === code);
  if (!r) { say(`❌ Aucune carte avec le code ${code}.`); process.exit(1); }
  const before = cardOf(r);
  if (action === "utilisee") {
    if (before.used) say(`ℹ️ La carte ${code} était déjà marquée utilisée le ${day(before.used)}.`);
    else if (new Date(before.expires) < new Date()) say(`⚠️ Attention : la carte ${code} est expirée depuis le ${day(before.expires)}. Elle est quand même marquée utilisée.`);
    r.pi = await stripe.paymentIntents.update(r.pi.id, { metadata: { gift_used: before.used || new Date().toISOString() } });
    say(`✅ Carte ${code} (${eur(before.amount)}) marquée comme utilisée.`);
  } else if (action === "annuler") {
    r.pi = await stripe.paymentIntents.update(r.pi.id, { metadata: { gift_used: "" } });
    say(`↩️ Carte ${code} de nouveau valable.`);
  } else if (action === "renvoyer") {
    await sendAll(before); say(`📧 E-mail de la carte ${code} renvoyé à ${before.dest}.`);
  } else { say(`❌ Action inconnue : ${action}`); process.exit(1); }
  const cards = rows.map(cardOf); writePublic(cards); summary(cards);
}

const [cmd, a1, a2] = process.argv.slice(2);
try {
  if (cmd === "robot") await robot();
  else if (cmd === "gerer") await gerer(a1, a2);
  else { console.log("Usage : node scripts/cartes.mjs robot | gerer CODE utilisee|annuler|renvoyer"); process.exit(1); }
} catch (e) {
  say(`❌ Erreur : ${e.type === "StripeAuthenticationError" ? "la clé Stripe est refusée : " + keyInfo() + ". Une vraie clé commence par rk_live_ ou sk_live_ et fait plus de 100 caractères." : e.type === "StripePermissionError" ? "la clé Stripe n'a pas assez de droits : " + e.message : e.message}`);
  process.exit(1);
}
