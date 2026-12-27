// Veille du matin : titres du jour par rubrique et marchés ouverts, à partir de flux publics.
import { readFileSync, writeFileSync } from 'fs';
const gn = q => `https://news.google.com/rss/search?q=${encodeURIComponent(q)}&hl=fr&gl=FR&ceid=FR:fr`;
const RUB = [
  ['Business et économie', ['https://www.lemonde.fr/economie/rss_full.xml', gn('économie entreprises marchés when:1d'), gn('infrastructures financement de projets international when:3d')]],
  ['Argent et épargne', ['https://www.lemonde.fr/argent/rss_full.xml', gn('"livret A" OR "assurance-vie" OR épargne OR "taux d\'intérêt" when:2d')]],
  ['Patrimoine', [gn('"crédit immobilier" OR SCPI OR "immobilier locatif" when:3d'), gn('fiscalité patrimoine OR succession OR "impôt sur le revenu" when:3d')]]
];
const dec = s => s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'").replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&amp;/g, '&').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
const bal = (x, t) => { const m = x.match(new RegExp(`<${t}[^>]*>([\\s\\S]*?)</${t}>`)); return m ? dec(m[1]) : ''; };
async function lire(u) { const r = await fetch(u, { headers: { 'user-agent': 'Mozilla/5.0 (Bujo, veille personnelle)' }, signal: AbortSignal.timeout(20000) }); if (!r.ok) throw new Error(r.status + ' ' + u.slice(0, 90)); return r; }
async function flux(u) {
  try {
    const x = await (await lire(u)).text(), h = u.includes('lemonde') ? 'Le Monde' : '';
    return [...x.matchAll(/<item[\s>][\s\S]*?<\/item>/g)].map(([i]) => { const s = bal(i, 'source') || h; let t = bal(i, 'title'); if (s && t.endsWith(' - ' + s)) t = t.slice(0, -s.length - 3); return { t, u: bal(i, 'link'), s, p: Date.parse(bal(i, 'pubDate')) || 0 }; }).filter(x => x.t.length > 20 && /^https:/.test(x.u) && Date.now() - x.p < 4 * 864e5);
  } catch (e) { console.log('Flux ignoré :', e.message); return []; }
}
const mots = t => new Set(t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').match(/[a-z0-9]{5,}/g) || []);
const proche = (a, b) => { const A = mots(a), B = mots(b); let n = 0; for (const x of A) if (B.has(x)) n++; return n / Math.max(1, Math.min(A.size, B.size)) > .5; };
const vus = [], rub = [];
for (const [t, L] of RUB) {
  const F = (await Promise.all(L.map(flux))).map(l => l.sort((a, b) => b.p - a.p)), l = [];
  for (let i = 0; l.length < 6 && i < 25; i++) for (const f of F) { const x = f[i]; if (x && l.length < 6 && !vus.some(y => proche(x.t, y))) { vus.push(x.t); l.push({ t: x.t, u: x.u, s: x.s }); } }
  rub.push({ t, l });
}
// Marchés publics ouverts des acteurs français de la coopération (données ouvertes BOAMP)
try {
  const q = new URLSearchParams({ limit: '30', order_by: 'dateparution desc', where: '(nomacheteur like "Expertise France" or nomacheteur like "Agence française de développement") and datelimitereponse > now()' });
  const j = await (await lire('https://boamp-datadila.opendatasoft.com/api/explore/v2.1/catalog/datasets/boamp/records?' + q)).json();
  const l = (j.results || []).filter(x => x.objet && x.url_avis).slice(0, 6).map(x => ({ t: x.objet.length > 150 ? x.objet.slice(0, 147) + '…' : x.objet, u: x.url_avis.replace(/^http:/, 'https:'), s: `${x.nomacheteur}, réponse avant le ${new Date(x.datelimitereponse).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', timeZone: 'Europe/Paris' })}` }));
  console.log('BOAMP', j.total_count, 'résultats'); if (l.length) rub.push({ t: 'Marchés ouverts, coopération internationale', l });
} catch (e) { console.log('BOAMP ignoré :', e.message); }
const n = rub.reduce((s, r) => s + r.l.length, 0); if (n < 3) { console.log('Trop peu de résultats, la veille précédente est gardée.'); process.exit(0); }
const paris = o => new Intl.DateTimeFormat('fr-CA', { timeZone: 'Europe/Paris', ...o }).format, now = new Date(), h = +new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Paris', hour: '2-digit', hourCycle: 'h23' }).format(now);
const jour = new Date(now.getTime() + (h >= 19 ? 864e5 : 0)), d = paris({ year: 'numeric', month: '2-digit', day: '2-digit' })(jour);
let V = []; try { V = JSON.parse(readFileSync('veille.json', 'utf8')); } catch { }
V = [{ d, rub }, ...V.filter(x => x.d !== d)].slice(0, 10); writeFileSync('veille.json', JSON.stringify(V, null, 1)); console.log(d, n, 'titres'); for (const r of rub) console.log(r.t, r.l.map(x => '\n  - ' + x.t + ' | ' + x.s).join(''));
