// Envoie le signal de notification au téléphone. Le texte affiché est composé sur le téléphone (sw.js).
import webpush from 'web-push';

// Horaires en heure de Paris. [décalage UTC attendu, rendez-vous]. Chaque horaire existe en version hiver (+1) et été (+2).
const NUIT = ['21:00', '22:00', '23:00', '23:30', '23:50'];
const PLAN = {
  '43 6 * * *': [1, ['08:00']],   '43 5 * * *': [2, ['08:00']],
  '43 11 * * *': [1, ['13:00']],  '43 10 * * *': [2, ['13:00']],
  '43 16 * * *': [1, ['18:00']],  '43 15 * * *': [2, ['18:00']],
  '23 19 * * *': [1, NUIT],       '23 18 * * *': [2, NUIT],
  '13 20 * * *': [1, NUIT],       '13 19 * * *': [2, NUIT], // secours si le premier passage du soir est sauté
};
export function paris(d) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Paris', hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }).formatToParts(d).map(x => [x.type, x.value]));
  const mur = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return { decalage: Math.round((mur - d) / 36e5), sec: +p.hour * 3600 + +p.minute * 60 + +p.second };
}
// Renvoie les attentes en secondes avant chaque envoi.
export function attentes(cron, d) {
  const plan = PLAN[cron], p = paris(d);
  if (!plan || plan[0] !== p.decalage) return [];
  const delais = plan[1].map(h => { const [a, b] = h.split(':'); return a * 3600 + b * 60 - p.sec; });
  const avenir = delais.filter(x => x >= 0), rates = delais.filter(x => x < 0);
  if (plan[1].length === 1) return avenir.length ? avenir : rates[0] > -2.5 * 3600 ? [0] : [];
  // Soirée : en cas de démarrage tardif, un rattrapage immédiat, sauf si le suivant est proche.
  return rates.length && avenir.length && avenir[0] > 600 ? [0, ...avenir] : avenir;
}

async function envoyer(test) {
  let ko = 0;
  for (const code of (process.env.BUJO_PUSH || '').trim().split(/\s+/).filter(Boolean)) {
    let c;
    try { c = JSON.parse(Buffer.from(code, 'base64').toString()); } catch { console.error('Le code BUJO_PUSH est incomplet : copie-le de nouveau depuis Bujo.'); ko++; continue; }
    try {
      await webpush.sendNotification(c.s, JSON.stringify({ test }), { TTL: 1200, urgency: 'high', vapidDetails: { subject: 'https://github.com/' + (process.env.GITHUB_REPOSITORY || ''), publicKey: c.p, privateKey: c.k } });
      console.log('Notification envoyée');
    } catch (e) { ko++; console.error('Refus du service de notification :', e.statusCode || e.code, [404, 410].includes(e.statusCode) ? "L'abonnement a expiré : réactive les notifications dans Bujo et remplace le secret." : ''); }
  }
  return ko;
}

if (process.argv[1]?.endsWith('envoi.mjs')) {
  if (!process.env.BUJO_PUSH) { console.log("Secret BUJO_PUSH absent : rien à envoyer."); process.exit(0); }
  let ko = 0;
  if (process.env.MANUEL === 'true') ko = await envoyer(true);
  else {
    const t0 = Date.now();
    for (const s of attentes(process.env.CRON, new Date())) {
      await new Promise(r => setTimeout(r, Math.max(0, t0 + s * 1000 - Date.now())));
      ko += await envoyer(false);
    }
  }
  process.exit(ko ? 1 : 0);
}
