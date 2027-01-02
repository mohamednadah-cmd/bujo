// Deux rappels par jour. Le texte est composé sur le téléphone (sw.js) : ici, on n'envoie qu'un signal.
// GitHub démarre ses tâches avec plusieurs heures de retard : on en programme une par heure,
// et la première qui arrive dans les trois heures avant un rappel attend l'heure exacte.
const HEURES = ['13:00', '20:30'], MIN = 60e3; // heure de Paris
export const AVANT = 180 * MIN, APRES = 60 * MIN;
const parts = d => Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Paris', hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }).formatToParts(d).map(x => [x.type, x.value]));
const decal = d => { const p = parts(d); return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - Math.floor(d / 1000) * 1000; };
/** Le rappel à traiter à l'instant t, ou null. */
export function cible(t) {
  const p = parts(new Date(t)); for (const h of HEURES) { const [a, b] = h.split(':').map(Number), mur = Date.UTC(p.year, p.month - 1, p.day, a, b); let u = mur - decal(new Date(mur)); u = mur - decal(new Date(u)); if (t >= u - AVANT && t <= u + APRES) return u; } return null;
}
/** Un autre passage était-il déjà à l'œuvre à l'heure dite ? */
export const dejaFait = (runs, moi, u) => runs.some(r => String(r.id) !== String(moi) && r.conclusion === 'success' && Date.parse(r.run_started_at) <= u && Date.parse(r.updated_at) >= u);

async function envoyer(test) {
  const { default: webpush } = await import('web-push'); let ko = 0;
  for (const code of process.env.BUJO_PUSH.trim().split(/\s+/)) {
    let c; try { c = JSON.parse(Buffer.from(code, 'base64').toString()); } catch { console.error('Le code BUJO_PUSH est incomplet : copie-le de nouveau depuis Bujo.'); ko++; continue; }
    try { await webpush.sendNotification(c.s, JSON.stringify({ test }), { TTL: 3600, urgency: 'high', vapidDetails: { subject: 'https://github.com/' + process.env.GITHUB_REPOSITORY, publicKey: c.p, privateKey: c.k } }); console.log(new Date().toISOString(), 'rappel envoyé'); }
    catch (e) { ko++; console.error('Refus du service de notification :', e.statusCode || e.code, [404, 410].includes(e.statusCode) ? 'Autorise à nouveau les rappels dans Bujo et remplace le secret.' : ''); }
  }
  return ko;
}
if (process.argv[1]?.endsWith('envoi.mjs')) {
  if (process.argv[2] === 'essai') process.exit(await envoyer(true) ? 1 : 0);
  const u = cible(Date.now()); if (!u) { console.log('Aucun rappel dans les trois heures.'); process.exit(0); }
  const r = await fetch(`https://api.github.com/repos/${process.env.GITHUB_REPOSITORY}/actions/workflows/rappels.yml/runs?per_page=30&event=schedule`, { headers: { authorization: 'Bearer ' + process.env.GH_TOKEN, accept: 'application/vnd.github+json' } });
  if (Date.now() > u && r.ok && dejaFait((await r.json()).workflow_runs, process.env.GITHUB_RUN_ID, u)) { console.log('Rappel déjà envoyé.'); process.exit(0); }
  console.log('Rappel prévu à', new Date(u).toISOString()); await new Promise(ok => setTimeout(ok, Math.max(0, u - Date.now()))); process.exit(await envoyer(false) ? 1 : 0);
}
