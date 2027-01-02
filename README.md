# Bujo

Carnet d'objectifs épuré, installable sur l'écran d'accueil du téléphone : une page pour noter sa journée, une page pour suivre la semaine, le mois et l'année.

- `index.html`, `style.css`, `app.js`, `dessins.js` : l'application. Les données restent sur l'appareil, rien n'est enregistré dans ce dépôt.
- `moteur.js`, `citations.js` : calculs et citation du jour, partagés avec les rappels.
- `sw.js` : fonctionnement hors ligne et texte des rappels, composé sur le téléphone.
- `.github/workflows/rappels.yml` : deux rappels par jour. Le secret `BUJO_PUSH` contient le code copié depuis Bujo, dans Réglages. Pour plusieurs appareils, coller les codes l'un après l'autre, séparés par un espace.
