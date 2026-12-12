# Site Glow by Anita

Site de Glow by Anita : location de décoration et de matériel événementiel à Châtel-Guyon et dans le Puy-de-Dôme.
Adresse : https://glowbyanita.netlify.app

## Comment ça marche

- Chaque changement envoyé sur GitHub (branche `main`) met le site à jour tout seul sur Netlify, en 1 à 2 minutes.
- Pas de crédits d'IA Netlify utilisés : Netlify ne fait que publier les fichiers.

## Ce qu'il y a dans le dépôt

| Dossier | Contenu |
|---|---|
| `public/index.html` | Le site (accueil, boutique, tarifs, fidélité, carte cadeau, FAQ, contact) |
| `public/img/` | Les photos du site |
| `public/carte-cadeau/` | Pages carte cadeau : commander, merci, voir ma carte, gestion (Anita) |
| `netlify/functions/` | Le « moteur » : paiement Stripe, envoi des e-mails, vérification des codes |

## Réglages à faire une seule fois dans Netlify

Netlify → projet **glowbyanita** → **Project configuration** → **Environment variables** :

| Nom | Valeur |
|---|---|
| `STRIPE_SECRET_KEY` | Clé secrète Stripe (commence par `sk_live_`) |
| `STRIPE_WEBHOOK_SECRET` | Secret du webhook Stripe (commence par `whsec_`) |
| `GMAIL_USER` | glowbyanita9@gmail.com |
| `GMAIL_APP_PASSWORD` | Mot de passe d'application Gmail (16 lettres) |
| `GIFT_ADMIN_PIN` | Ton code PIN pour la page de gestion |

Webhook Stripe : `https://glowbyanita.netlify.app/api/stripe-webhook`, événement **checkout.session.completed**.

## Pages utiles

- Commander une carte : https://glowbyanita.netlify.app/carte-cadeau/
- Voir une carte : https://glowbyanita.netlify.app/carte-cadeau/voir/
- Gestion (Anita) : https://glowbyanita.netlify.app/carte-cadeau/gestion/

_Dernière mise à jour des réglages : 12 décembre 2026._
