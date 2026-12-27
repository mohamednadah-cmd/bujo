# Bujo

Carnet d'objectifs et d'habitudes, installable sur l'écran d'accueil du téléphone.

- `index.html`, `style.css`, `app.js`, `dessins.js` : l'application. Les données restent sur l'appareil, rien n'est enregistré dans ce dépôt.
- `moteur.js`, `citations.js` : calcul du programme, des séries, des bilans, et phrase du jour. Partagés avec les notifications.
- `sw.js` : fonctionnement hors ligne et texte des notifications, composé sur le téléphone.
- `.github/workflows/rappels.yml` : notification d'essai et démarrage de l'horloge.
- `.github/workflows/relais.yml` : l'horloge. L'environnement `pause` (Wait timer, 30 minutes) évite d'occuper une machine entre deux envois.
- `.github/workflows/veille.yml` : titres du matin, enregistrés dans `veille.json`.

Le secret `BUJO_PUSH` contient le code copié depuis Bujo, dans Réglages. Pour plusieurs appareils, coller les codes l'un après l'autre, séparés par un espace.
