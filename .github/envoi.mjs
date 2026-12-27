// Horloge des notifications. Le texte affiché est composé sur le téléphone (sw.js) : ici, on n'envoie qu'un signal.
import { appendFileSync } from 'fs';

const HEURES = ['08:00', '13:00', '18:00', '21:00', '22:00', '23:00', '23:30', '23:50']; // heure de Paris
const MIN = 60e3;
const parts = d => Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Paris', hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }).formatToParts(d).map(x => [x.type, x.value]));
const decal = d => { const p = parts(d); return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - Math.floor(d / 1000) * 1000; };
/** Prochains envois après l'instant t (en millisecondes), changement d'heure compris. */
export function prochains(t) {
  const p = parts(new Date(t)), L = [];
  for (const j of [0, 1]) for (const h of HEURES) { const [a, b] = h.split(':').map(Number), mur = Date.UTC(p.year, p.month - 1, +p.day + j, a, b); let u = mur - decal(new Date(mur)); u = mur - decal(new Date(u)); L.push(u); }
  return L.filter(x => x > t);
}
/** Avec le minuteur (environnement « pause »), chaque relais ne reste éveillé que s'il y a un envoi dans les 40 minutes. Sans lui, il patiente de jour et s'arrête la nuit. */
export const horizon = minuteur => (minuteur ? 40 : 330) * MIN;

const sortie = (k, v) => process.env.GITHUB_OUTPUT && appendFileSync(process.env.GITHUB_OUTPUT, `${k}=${v}\n`);
async function envoyer(test) {
  const { default: webpush } = await import('web-push'); let ko = 0, morts = 0; const codes = (process.env.BUJO_PUSH || '').trim().split(/\s+/).filter(Boolean);
  for (const code of codes) {
    let c; try { c = JSON.parse(Buffer.from(code, 'base64').toString()); } catch { console.error('Le code BUJO_PUSH est incomplet : copie-le de nouveau depuis Bujo.'); ko++; continue; }
    try { await webpush.sendNotification(c.s, JSON.stringify({ test }), { TTL: 1500, urgency: 'high', vapidDetails: { subject: 'https://github.com/' + (process.env.GITHUB_REPOSITORY || ''), publicKey: c.p, privateKey: c.k } }); console.log(new Date().toISOString(), 'notification envoyée'); }
    catch (e) { ko++; if ([404, 410].includes(e.statusCode)) morts++; console.error('Refus du service de notification :', e.statusCode || e.code, [404, 410].includes(e.statusCode) ? "L'abonnement a expiré : réactive les notifications dans Bujo et remplace le secret." : ''); }
  }
  if (morts && morts === codes.length) { sortie('suite', 'non'); console.error('Plus aucun téléphone abonné : l\'horloge s\'arrête.'); process.exit(1); }
  return ko;
}

if (process.argv[1]?.endsWith('envoi.mjs')) {
  if (!process.env.BUJO_PUSH) { console.log('Secret BUJO_PUSH absent : rien à envoyer.'); sortie('suite', 'non'); process.exit(0); }
  if (process.argv[2] === 'essai') process.exit(await envoyer(true) ? 1 : 0);
  const t0 = Date.now(), minuteur = t0 - Date.parse(process.env.CREE || new Date(t0).toISOString()) > 20 * MIN, h = horizon(minuteur), fin = t0 + 335 * MIN; let suite = minuteur;
  console.log(minuteur ? 'Minuteur actif' : 'Minuteur absent : attente dans le relais');
  for (;;) {
    const n = prochains(Date.now())[0], att = n - Date.now(); if (att > h || n > fin) { suite ||= att < 9 * 60 * MIN && n <= fin + 330 * MIN && att <= 330 * MIN; break; }
    console.log('Prochain envoi', new Date(n).toISOString()); await new Promise(r => setTimeout(r, att)); await envoyer(false); suite = true;
    if (!minuteur && prochains(Date.now())[0] - Date.now() > 330 * MIN) { suite = false; break; } // la nuit
  }
  sortie('suite', suite ? 'oui' : 'non');
}
