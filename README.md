# Bujo

Carnet d'habitudes et d'objectifs, installable sur l'écran d'accueil du téléphone.

- `index.html` : l'application. Les données restent sur l'appareil, rien n'est enregistré dans ce dépôt.
- `sw.js` : fonctionnement hors ligne et texte des notifications, composé sur le téléphone.
- `.github/workflows/rappels.yml` et `.github/envoi.mjs` : envoi des signaux de notification aux heures de Paris.

Le secret `BUJO_PUSH` (Settings, Secrets and variables, Actions) contient le code copié depuis Bujo, dans Réglages. Pour plusieurs appareils, coller les codes l'un après l'autre, séparés par un espace.
