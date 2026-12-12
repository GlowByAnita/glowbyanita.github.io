// Outils partagés pour les cartes cadeaux : stockage, codes, e-mails.
import { getStore } from "@netlify/blobs";
import nodemailer from "nodemailer";

export const ANITA = "glowbyanita9@gmail.com";
export const SITE = "https://glowbyanita.netlify.app";

// Les codes collés depuis un téléphone gardent parfois un espace ou un retour à la ligne : on les enlève
export const env = k => String((globalThis.Netlify ? Netlify.env.get(k) : process.env[k]) || "").trim();

export const json = (data, status = 200) => Response.json(data, { status });
export const fail = (error, status = 400) => json({ error }, status);

// Cartes (clé = code) et index session Stripe -> code (pour ne jamais créer 2 cartes pour 1 paiement)
export const cards = () => getStore({ name: "giftcards", consistency: "strong" });
export const sessions = () => getStore({ name: "giftcard-sessions", consistency: "strong" });

const ALPHA = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export function newCode() {
  const r = crypto.getRandomValues(new Uint8Array(6));
  return "CADEAU-" + [...r].map(x => ALPHA[x % ALPHA.length]).join("");
}
export function cleanCode(s) {
  const c = String(s || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (c.startsWith("CADEAU") && c.length === 12) return "CADEAU-" + c.slice(6);
  return null;
}

export const eur = n => Number(n).toLocaleString("fr-FR") + " €";
export const day = iso => new Date(iso).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Paris" });
export function status(c) {
  if (c.usedAt) return "used";
  if (new Date(c.expiresAt) < new Date()) return "expired";
  return "valid";
}
const esc = s => String(s ?? "").replace(/[&<>"']/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));

let transport = null;
function mailer() {
  const user = env("GMAIL_USER"), pass = env("GMAIL_APP_PASSWORD");
  if (!user || !pass) throw new Error("L'envoi d'e-mails n'est pas encore configuré (GMAIL_USER / GMAIL_APP_PASSWORD).");
  transport ||= nodemailer.createTransport({ service: "gmail", auth: { user, pass: pass.replace(/\s+/g, "") } });
  return { transport, from: `"Glow by Anita" <${user}>` };
}
export async function send(to, subject, html, text) {
  const { transport, from } = mailer();
  await transport.sendMail({ from, to, replyTo: ANITA, subject, html, text });
}

// E-mail principal : la carte cadeau
export function cardMail(c) {
  const link = `${SITE}/carte-cadeau/voir/?code=${encodeURIComponent(c.code)}`;
  const hello = c.to ? `Bonjour ${c.to} 🎁` : "Bonjour 🎁";
  const who = c.from ? `${c.from} vous offre` : "Vous avez reçu";
  const text = [hello, "", `${who} une carte cadeau Glow by Anita de ${eur(c.amount)} !`,
    c.message ? `\nSon petit mot : « ${c.message} »` : "",
    "", `Votre code : ${c.code}`, `Valable jusqu'au ${day(c.expiresAt)}.`,
    "", `Voir votre carte : ${link}`,
    "", "Pour l'utiliser : réservez votre prestation sur glowbyanita.netlify.app (packs, location de matériel, décoration) et donnez ce code. Le montant est déduit de votre total, en une seule fois.",
    "", "À très vite,", "Anita — Glow by Anita", "glowbyanita9@gmail.com · 06 38 85 89 86 · Instagram @glowby_anita"].join("\n");
  const html = `<!doctype html><html><body style="margin:0;background:#fbf3ed;font-family:Georgia,'Times New Roman',serif;color:#3a2a22">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#fbf3ed"><tr><td align="center" style="padding:28px 14px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#ffffff;border:1px solid #ecdcd3;border-radius:160px 160px 20px 20px">
<tr><td align="center" style="padding:56px 28px 8px;font-family:Arial,sans-serif;font-size:11px;letter-spacing:4px;color:#b88a4e">GLOW BY ANITA</td></tr>
<tr><td align="center" style="padding:6px 28px 0;font-size:26px">${esc(hello)}</td></tr>
<tr><td align="center" style="padding:10px 28px 0;font-family:Arial,sans-serif;font-size:16px;line-height:1.5;color:#3a2a22">${esc(who)} une carte cadeau de <b>${esc(eur(c.amount))}</b>.</td></tr>
${c.message ? `<tr><td align="center" style="padding:14px 34px 0;font-style:italic;font-size:17px;color:#86736a">« ${esc(c.message)} »</td></tr>` : ""}
<tr><td align="center" style="padding:24px 22px">
  <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="max-width:360px;background:#3a2a22;border-radius:16px"><tr><td style="padding:22px 24px;border:1px solid #b88a4e;border-radius:16px">
    <div style="font-family:Arial,sans-serif;font-size:10px;letter-spacing:4px;color:#fbf3ed">GLOW BY ANITA</div>
    <div style="font-size:28px;color:#fbf3ed;padding-top:18px;line-height:1">Carte <i style="color:#e2cfc6">cadeau</i></div>
    <div style="font-size:30px;color:#fbf3ed;text-align:right;padding-top:14px">${esc(eur(c.amount))}</div>
    <div style="font-family:Arial,sans-serif;font-size:12px;color:#e2cfc6">${c.to ? "Pour " + esc(c.to) : ""}${c.to && c.from ? " · " : ""}${c.from ? "de la part de " + esc(c.from) : ""}</div>
  </td></tr></table>
</td></tr>
<tr><td align="center" style="font-family:Arial,sans-serif;font-size:13px;color:#86736a">Votre code</td></tr>
<tr><td align="center" style="padding:6px 0 4px"><span style="display:inline-block;background:#f1e1cd;border-radius:12px;padding:10px 18px;font-family:Arial,sans-serif;font-size:22px;font-weight:bold;letter-spacing:3px;color:#3a2a22">${esc(c.code)}</span></td></tr>
<tr><td align="center" style="font-family:Arial,sans-serif;font-size:14px;color:#3a2a22;padding-bottom:18px">Valable jusqu'au <b>${esc(day(c.expiresAt))}</b></td></tr>
<tr><td style="padding:0 30px;font-family:Arial,sans-serif;font-size:15px;line-height:1.55;color:#3a2a22"><b>Pour l'utiliser :</b> réservez votre prestation (packs, location de matériel, décoration) sur glowbyanita.netlify.app et donnez ce code. Le montant est déduit de votre total, en une seule fois.</td></tr>
<tr><td align="center" style="padding:22px 28px"><a href="${link}" style="display:inline-block;background:#3a2a22;color:#fbf3ed;text-decoration:none;font-family:Arial,sans-serif;font-weight:bold;font-size:15px;padding:14px 26px;border-radius:99px">Voir ma carte</a></td></tr>
<tr><td align="center" style="padding:0 28px 30px;font-family:Arial,sans-serif;font-size:12px;color:#86736a;line-height:1.6">Anita — Glow by Anita · Châtel-Guyon (63)<br>glowbyanita9@gmail.com · 06 38 85 89 86 · Instagram @glowby_anita</td></tr>
</table></td></tr></table></body></html>`;
  return { subject: "Votre carte cadeau Glow by Anita 🎁", html, text };
}

const simple = (title, lines) => ({
  text: [title, "", ...lines].join("\n"),
  html: `<!doctype html><html><body style="margin:0;background:#fbf3ed;font-family:Arial,sans-serif;color:#3a2a22"><div style="max-width:520px;margin:0 auto;padding:28px 18px"><div style="background:#fff;border:1px solid #ecdcd3;border-radius:20px;padding:24px"><div style="font-family:Georgia,serif;font-size:22px;margin-bottom:12px">${esc(title)}</div>${lines.map(l => `<p style="margin:0 0 8px;font-size:15px;line-height:1.5">${esc(l)}</p>`).join("")}</div></div></body></html>`
});

export function buyerConfirmMail(c) {
  return { subject: "Votre carte cadeau a bien été envoyée 🎁", ...simple("Merci pour votre achat !", [
    `Votre carte cadeau de ${eur(c.amount)} a bien été envoyée à ${c.recipientEmail}.`,
    `Code : ${c.code} · valable jusqu'au ${day(c.expiresAt)}.`,
    "Anita — Glow by Anita · glowbyanita9@gmail.com · 06 38 85 89 86"]) };
}
export function anitaMail(c) {
  return { subject: `Nouvelle carte cadeau vendue : ${eur(c.amount)} — ${c.code}`, ...simple("Nouvelle carte cadeau vendue 🎉", [
    `Montant : ${eur(c.amount)}`, `Code : ${c.code}`, `Pour : ${c.to || "—"} · De la part de : ${c.from || "—"}`,
    `Occasion : ${c.occasion || "—"}`, `Acheteur : ${c.buyerEmail}`,
    `Envoyée à : ${c.dest === "direct" ? c.recipientEmail : c.buyerEmail}`, `Valable jusqu'au ${day(c.expiresAt)}`,
    "Tout est automatique : tu n'as rien à faire. Quand la personne utilise sa carte, marque-la « utilisée » sur glowbyanita.netlify.app/carte-cadeau/gestion/"]) };
}
export async function sendCard(c) {
  const m = cardMail(c);
  await send(c.dest === "direct" ? c.recipientEmail : c.buyerEmail, m.subject, m.html, m.text);
}
