# Régie — centre de commande des réseaux

Programmer sur un mois les publications d'**Algeria Tech**, **Algerian Mosaic** et **Bab Djdid** (Facebook, YouTube, TikTok, Instagram).
En ligne : https://regie-bastaps.pages.dev (Cloudflare Pages, relié à ce dépôt GitHub). Protégé par mot de passe.

- `public/` : la page (aujourd'hui, calendrier, file, comptes & liens, rapport).
- `functions/` : API Cloudflare Pages (connexion, file, liens, points d'accès de l'exécuteur). Données dans le KV `REGIE`.
- `executor/` : exécuteur lancé par GitHub Actions (dépôt `algeria-tech-moteur`) ; `regie-executer.yml` = copie du workflow.
- `tools/mise-en-route.js` : pose les secrets (jamais affichés).

Règles : essai non public par défaut ; publication réelle = confirmation explicite par élément ;
Bab Djdid jamais automatique ; Avantis Motors absent. Aucun secret dans ce dépôt.

Déploiement : automatique à chaque push sur main (Cloudflare Pages relié à GitHub, accès du dépôt rétabli le 17/12/2026).
