// Veille du matin : titres du jour par rubrique et marchés ouverts, à partir de flux publics.
import { readFileSync, writeFileSync } from 'fs';
const E = 'https://services.lesechos.fr/rss/les-echos-', M = 'https://www.lemonde.fr/', NOM = [['lesechos', 'Les Echos'], ['lemonde', 'Le Monde'], ['bfmtv', 'BFM Business'], ['rfi', 'RFI'], ['lefigaro', 'Le Figaro'], ['leblogpatrimoine', 'Le Blog Patrimoine']];
const RUB = [ // rubrique, flux, ancienneté maximale en jours
  ['Business et économie', [E + 'economie.xml', E + 'entreprises.xml', 'https://www.bfmtv.com/rss/economie/', 'https://www.rfi.fr/fr/%C3%A9conomie/rss', M + 'afrique-economie/rss_full.xml'], 3],
  ['Argent et marchés', [E + 'finance-marches.xml', M + 'argent/rss_full.xml', 'https://www.lefigaro.fr/rss/figaro_placement.xml'], 7],
  ['Patrimoine et immobilier', [E + 'patrimoine.xml', 'https://www.bfmtv.com/rss/immobilier/', M + 'immobilier/rss_full.xml', 'https://www.leblogpatrimoine.com/feed'], 7]
];
const dec = s => s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'").replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16))).replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&amp;/g, '&').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
const bal = (x, t) => { const m = x.match(new RegExp(`<${t}[^>]*>([\\s\\S]*?)</${t}>`)); return m ? dec(m[1]) : ''; };
async function lire(u) { const r = await fetch(u, { headers: { 'user-agent': 'Mozilla/5.0 (Bujo, veille personnelle)' }, signal: AbortSignal.timeout(20000) }); if (!r.ok) throw new Error(r.status + ' ' + u.slice(0, 90)); return r; }
async function flux(u, j) {
  try {
    const x = await (await lire(u)).text(), h = (NOM.find(n => u.includes(n[0])) || ['', ''])[1];
    return [...x.matchAll(/<item[\s>][\s\S]*?<\/item>/g)].map(([i]) => { return { t: bal(i, 'title'), u: bal(i, 'link'), s: h, p: Date.parse(bal(i, 'pubDate')) || 0 }; }).filter(x => x.t.length > 20 && /^https:/.test(x.u) && Date.now() - x.p < j * 864e5);
  } catch (e) { console.log('Flux ignoré :', e.message); return []; }
}
const mots = t => new Set(t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').match(/[a-z0-9]{5,}/g) || []);
const proche = (a, b) => { const A = mots(a), B = mots(b); let n = 0; for (const x of A) if (B.has(x)) n++; return n / Math.max(1, Math.min(A.size, B.size)) > .5; };
const vus = [], rub = [];
for (const [t, L, j] of RUB) {
  const F = (await Promise.all(L.map(u => flux(u, j)))).map(l => l.sort((a, b) => b.p - a.p)), l = [];
  for (let i = 0; l.length < 6 && i < 25; i++) for (const f of F) { const x = f[i]; if (x && l.length < 6 && !vus.some(y => proche(x.t, y))) { vus.push(x.t); l.push({ t: x.t, u: x.u, s: x.s }); } }
  rub.push({ t, l });
}
// Marchés ouverts de la coopération française, publiés au Journal officiel de l'Union européenne (TED)
try {
  const l = [], auj = new Date(Date.now() + 3 * 864e5).toISOString().slice(0, 10); // trois jours au moins pour répondre
  for (const [b, s] of [['Agence française de développement', 'AFD'], ['Expertise France', 'Expertise France']]) {
    const r = await fetch('https://api.ted.europa.eu/v3/notices/search', { method: 'POST', headers: { 'content-type': 'application/json' }, signal: AbortSignal.timeout(30000), body: JSON.stringify({ query: `buyer-name ~ "${b}" SORT BY publication-date DESC`, fields: ['publication-number', 'notice-title', 'deadline-receipt-tender-date-lot', 'notice-type'], limit: 40, page: 1 }) });
    if (!r.ok) throw new Error('TED ' + r.status);
    for (const n of (await r.json()).notices || []) {
      const f = (n['deadline-receipt-tender-date-lot'] || []).map(x => x.slice(0, 10)).sort().pop(); if (!/^cn-/.test(n['notice-type'] || '') || !f || f <= auj) continue;
      const m = (n['notice-title']?.fra || n['notice-title']?.eng || '').split(' – '), t = m.length > 2 ? m.slice(2).join(' – ') : m.slice(1).join(' – '); if (!t || l.some(x => proche(x.t, t))) continue;
      l.push({ t: t.length > 160 ? t.slice(0, 157) + '…' : t, u: `https://ted.europa.eu/fr/notice/-/detail/${n['publication-number']}`, s: `${s}, réponse avant le ${new Date(f + 'T12:00:00Z').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}`, f });
    }
  }
  console.log('TED', l.length, 'marchés ouverts'); l.sort((a, b) => a.f.localeCompare(b.f)); if (l.length) rub.push({ t: 'Marchés ouverts, coopération internationale', l: l.slice(0, 12).map(({ f, ...x }) => x) });
} catch (e) { console.log('TED ignoré :', e.message); }
const n = rub.reduce((s, r) => s + r.l.length, 0); if (n < 3) { console.log('Trop peu de résultats, la veille précédente est gardée.'); process.exit(0); }
const paris = o => new Intl.DateTimeFormat('fr-CA', { timeZone: 'Europe/Paris', ...o }).format, now = new Date(), h = +new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Paris', hour: '2-digit', hourCycle: 'h23' }).format(now);
const jour = new Date(now.getTime() + (h >= 19 ? 864e5 : 0)), d = paris({ year: 'numeric', month: '2-digit', day: '2-digit' })(jour);
let V = []; try { V = JSON.parse(readFileSync('veille.json', 'utf8')); } catch { }
V = [{ d, rub }, ...V.filter(x => x.d !== d)].slice(0, 10); writeFileSync('veille.json', JSON.stringify(V, null, 1)); console.log(d, n, 'titres'); for (const r of rub) console.log(r.t, r.l.map(x => '\n  - ' + x.t + ' | ' + x.s).join(''));
