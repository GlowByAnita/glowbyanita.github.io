#!/usr/bin/env bash
# Enregistre les fichiers publics des cartes et republie le site s'ils ont changé.
# Une fois par mois, laisse aussi une petite trace pour que GitHub ne mette pas le robot en pause.
set -e
git config user.name "Robot Glow by Anita"
git config user.email "41898282+github-actions[bot]@users.noreply.github.com"
last=$(git log -1 --format=%ct)
if [ $(( $(date +%s) - last )) -gt $(( 40 * 86400 )) ]; then date -u +%F > scripts/derniere-verification.txt; fi
for f in public/carte-cadeau/cards.json public/carte-cadeau/config.json scripts/derniere-verification.txt; do [ -e "$f" ] && git add "$f"; done
if git diff --cached --quiet; then echo "Rien de nouveau."; exit 0; fi
git commit -m "Cartes cadeaux : mise à jour automatique"
for i in 1 2 3; do git pull --rebase -q origin main && git push -q origin HEAD:main && break; sleep 5; done
gh workflow run site.yml --ref main
echo "Site republié."
