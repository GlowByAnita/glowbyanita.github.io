# Site Glow by Anita

Location de décoration et de matériel événementiel à Châtel-Guyon et dans le Puy-de-Dôme.
Adresse du site : **https://glowbyanita.github.io**

## Comment ça marche (gratuit, sans crédits)

- **Le site** : tout ce qui est dans `public/` est publié par GitHub Pages à chaque changement (onglet Actions → « Publier le site »).
- **La carte cadeau** : la cliente paie sur un lien Stripe « montant au choix ». Toutes les 10 minutes, le **robot** (onglet Actions → « Robot cartes cadeaux ») :
  1. repère les nouveaux paiements,
  2. crée un code (ex. `CADEAU-AB12CD34`) valable 1 an,
  3. envoie la carte par e-mail (à l'acheteur ou directement à la personne) et une copie à Anita,
  4. met à jour la page « Voir ma carte ».
- Les infos des cartes restent dans **Stripe** (métadonnées du paiement). Le dépôt ne contient aucune adresse e-mail de cliente : la page publique ne garde qu'une empreinte des codes.

## Quand une cliente utilise sa carte (Anita)

github.com → ce dépôt → **Actions** → **Gérer une carte cadeau** → **Run workflow** → taper le code → choisir `utilisee` → **Run workflow**.
(`annuler` = la rendre de nouveau valable, `renvoyer` = renvoyer l'e-mail.)
La liste de toutes les cartes s'affiche en bas de chaque passage du robot.

## Secrets à mettre une seule fois

Settings → Secrets and variables → Actions → New repository secret :

| Nom | Valeur |
|---|---|
| `STRIPE_SECRET_KEY` | clé Stripe (rk_live_… ou sk_live_…) |
| `GMAIL_USER` | glowbyanita9@gmail.com |
| `GMAIL_APP_PASSWORD` | mot de passe d'application Gmail (16 lettres) |

## Dossiers

| Dossier | Contenu |
|---|---|
| `public/` | Le site et ses photos, et les pages carte cadeau |
| `scripts/` | Le robot des cartes cadeaux |
| `.github/workflows/` | Publication du site, robot, gestion d'une carte |
| `netlify-redirect/` | Ancienne adresse glowbyanita.netlify.app → renvoie vers la nouvelle |
