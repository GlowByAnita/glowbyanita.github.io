// Crée le paiement Stripe d'une carte cadeau puis renvoie l'adresse de la page de paiement.
import Stripe from "stripe";
import { env, json, fail, SITE } from "../lib/gift.mjs";

const OCC = ["Noël", "Saint-Valentin", "Fête des grands-mères", "Fête des mères", "Fête des pères", "Anniversaire", "Mariage", "Naissance / baby shower", "Juste pour faire plaisir"];
const okMail = s => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s) && s.length <= 120;
const cut = (s, n) => String(s || "").trim().slice(0, n);

export default async (req) => {
  const key = env("STRIPE_SECRET_KEY");
  if (!key) return fail("Le paiement en ligne n'est pas encore configuré. Écrivez à Anita : glowbyanita9@gmail.com", 503);
  let b; try { b = await req.json(); } catch { return fail("Demande illisible."); }

  const amount = Math.round(Number(b.amount));
  if (!(amount >= 20 && amount <= 1000)) return fail("Choisissez un montant entre 20 et 1000 €.");
  const email = cut(b.email, 120), dest = b.dest === "direct" ? "direct" : "me", tomail = cut(b.tomail, 120);
  if (!okMail(email)) return fail("Indiquez votre e-mail.");
  if (dest === "direct" && !okMail(tomail)) return fail("Indiquez l'e-mail de la personne qui reçoit la carte.");
  const occ = OCC.includes(b.occ) ? b.occ : "Juste pour faire plaisir";

  const origin = env("URL") || SITE;
  try {
    const stripe = new Stripe(key);
    const s = await stripe.checkout.sessions.create({
      mode: "payment",
      locale: "fr",
      customer_email: email,
      line_items: [{ quantity: 1, price_data: { currency: "eur", unit_amount: amount * 100,
        product_data: { name: "Carte cadeau Glow by Anita", description: `${occ} · valable 1 an` } } }],
      metadata: { type: "giftcard", amount: String(amount), occ, from: cut(b.from, 60), to: cut(b.to, 60), msg: cut(b.msg, 300), email, dest, tomail: dest === "direct" ? tomail : "" },
      success_url: `${origin}/carte-cadeau/merci/`,
      cancel_url: `${origin}/carte-cadeau/`
    });
    return json({ url: s.url });
  } catch (e) {
    console.error("Stripe checkout", e.type, e.code, e.message);
    const why = e.type === "StripeAuthenticationError" ? "clé Stripe refusée"
      : e.type === "StripePermissionError" ? "la clé Stripe n'a pas le droit de créer un paiement"
      : (e.code || e.type || "erreur inconnue");
    return json({ error: "Le paiement n'a pas pu s'ouvrir. Réessayez dans un instant.", detail: why, stripe: String(e.message || "").slice(0, 200) }, 502);
  }
};

export const config = { path: "/api/gift-checkout", method: "POST" };
