/* Bujo : l'application. Les données restent sur l'appareil (et dans ton espace privé quand Bujo tourne dans Claude). */
{
const B = self.BUJO, { iso, add, wd, nb, range, P, etat, cible, val, somme, coche, programme, journee, serie, bilan, fr } = B, { ico, scene, phase, crete, expedition } = self.DESSINS;
const $ = s => document.querySelector(s), esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';'), cl = o => JSON.parse(JSON.stringify(o)), uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const T = () => iso(new Date()), fmt = (s, o) => B.D(s).toLocaleDateString('fr-FR', o), cap = s => s ? s[0].toUpperCase() + s.slice(1) : '', pl = (n, s) => `${fr(n)} ${s}${Math.abs(n) >= 2 && !/s$/.test(s) ? 's' : ''}`, pc = r => r == null ? '–' : Math.round(r * 100) + '\u202f%';
const eur = n => Math.round(n).toLocaleString('fr-FR') + '\u00a0€';
const CLAUDE = !document.querySelector('link[rel=manifest]');
const L7 = [...'LMMJVSD'], J7 = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];
const VOL = [['Travail', [['emploi', 'Emploi', '#3f86c6', '#cfe5fa'], ['projets', 'Projets', '#6573d3', '#dadffb'], ['patrimoine', 'Patrimoine', '#2f9a78', '#cfeedd']]], ['Santé', [['corps', 'Corps', '#dc6b49', '#ffd9cb'], ['coeur', 'Cœur, cerveau', '#cf5583', '#fdd9e5'], ['religion', 'Religion', '#8065cc', '#e3daf8']]], ['Relations', [['couple', 'Couple', '#d9594f', '#ffdcd3'], ['famille', 'Famille', '#c98a16', '#ffebb5'], ['amis', 'Amis', '#a8763c', '#f8e1c4']]]];
const DOM = Object.fromEntries(VOL.flatMap(([v, l]) => l.map(([id, n, k, c]) => [id, { id, n, k, c, v }])));
const kst = it => `--k:${(DOM[it.dom] || DOM.emploi).k}`;
const PN = { j: 'par jour', s: 'par semaine', m: 'par mois', b: 'tous les 2 mois' }, PC = { s: 'cette semaine', m: 'ce mois-ci', b: 'sur ces deux mois', a: 'cette année' }, PU = { j: 'jour', s: 'semaine', m: 'mois', b: 'période' };
const VUE = { s: { n: 'Semaine', t: a => `${fmt(a, { day: 'numeric', ...(a.slice(0, 7) === add(a, 6).slice(0, 7) ? {} : { month: 'short' }) })} au ${fmt(add(a, 6), { day: 'numeric', month: 'long' })}`, av: 'la semaine précédente' }, m: { n: 'Mois', t: a => cap(fmt(a, { month: 'long', year: 'numeric' })), av: 'le mois précédent' }, a: { n: 'Année', t: a => a.slice(0, 4), av: 'l’année précédente' } };
const HUM = ['Très bas', 'Bas', 'Neutre', 'Bien', 'Excellent'], face = i => `<svg viewBox="0 0 34 34" aria-hidden="true"><circle cx="17" cy="17" r="14.500"/><path d="M12 13v1.500M22 13v1.500"/><path fill="none" d="M10.500 ${[24, 22.5, 21.5, 20.5, 19.5][i]}Q17 ${[17, 20, 21.5, 25, 28][i]} 23.500 ${[24, 22.5, 21.5, 20.5, 19.5][i]}"/></svg>`;
const POURQUOI = [['temps', 'Manque de temps'], ['energie', 'Fatigue'], ['depl', 'Déplacement'], ['oubli', 'Oubli'], ['prio', 'Autre priorité']];

/* ---------- Données ---------- */
const BASE = () => ({ v: 2, at: 0, items: [], days: {}, fin: {}, cap: {}, vis: {}, rev: {}, ans: [], push: null, cle: '', saved: null });
let S = BASE(), idb = null, nuage = null, nuageOk = false, demo = null, ui = { tab: 'jour', d: T(), vv: 's', vk: P.s.a(T()), bv: 's', bk: P.s.a(T()), b1: '', b2: '', col: -1 }, und = null, tt, hier = T(), V = null, rep = null;
const openDb = () => new Promise((ok, ko) => { const o = indexedDB.open('bujo', 1); o.onupgradeneeded = () => o.result.createObjectStore('kv'); o.onsuccess = () => ok(o.result); o.onerror = () => ko(o.error); setTimeout(() => ko('lent'), 4000); });
const rd = () => new Promise((ok, ko) => { const r = idb.transaction('kv').objectStore('kv').get('s'); r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error); });
/* Reprise des données de la première version : notes, humeur, nuits, photos, phrases et notes sur 10 sont gardées */
function reprise(o) {
  if (!o) return null; if (o.v === 2) return { ...BASE(), ...o };
  const n = { ...BASE(), at: 1, cap: o.cap || {}, push: o.push || null, saved: o.saved || null, ancien: { habits: o.habits, goals: o.goals, tr: o.tr, nums: o.nums } };
  for (const d in o.days || {}) { const x = o.days[d], y = {}; if (x.note) y.note = x.note; if (x.t && x.t.humeur) y.hum = x.t.humeur; if (x.t && x.t.nuit === 1) y.v = { nuits: 1 }; if (x.h || x.t) y.v1 = { h: x.h, t: x.t }; if (Object.keys(y).length) n.days[d] = y; }
  if (o.mot) n.vis['a|' + P.a.a(add(T(), 40))] = { t: o.mot, d: o.devise || '' };
  return n;
}
let photos = {}, minu, envoi = false;
function save() {
  if (demo) return; S.at = Date.now();
  if (idb) { const t = idb.transaction('kv', 'readwrite'); t.objectStore('kv').put(cl(S), 's'); t.onerror = t.onabort = () => toast('L’enregistrement a échoué. Fais une copie dans Réglages.'); } else try { localStorage.setItem('bujo', JSON.stringify(S)); } catch { }
  if (nuage && nuageOk) { clearTimeout(minu); minu = setTimeout(versNuage, 900); } badge();
}
async function versNuage() {
  if (envoi) { clearTimeout(minu); minu = setTimeout(versNuage, 900); return; } envoi = true;
  try { const o = cl(S); delete o.push; delete o.cle; for (const k in o.cap) { const i = o.cap[k].img; if (i && photos[k] !== i) { await nuage.doc('photos/' + k).set({ src: i }); photos[k] = i; } if (i) o.cap[k].img = 1; } await nuage.doc('bujo/etat').set({ j: JSON.stringify(o), at: S.at }); } catch (e) { toast('Sauvegarde en ligne indisponible. Tes données restent sur cet appareil.'); } envoi = false;
}
async function depuisNuage() {
  if (!CLAUDE || !self.claude?.use) return; const at0 = S.at;
  try {
    const db = await self.claude.use('db'); if (!db) return; const s = await db.doc('bujo/etat').get();
    if (s.exists) { const r = s.data(); if (r.at > at0) { const n = reprise(JSON.parse(r.j)); for (const k in n.cap) if (n.cap[k].img === 1) { const p = await db.doc('photos/' + k).get(); if (p.exists) photos[k] = n.cap[k].img = p.data().src; else delete n.cap[k].img; } if (!demo) S = n; else demo = n; if (!dlg.open) render(); } }
    else if (s.metadata?.fromCache) return;
    nuage = db; nuageOk = true; if (S.at > at0 || (S.at && !s.exists)) save();
  } catch { }
}
const badge = () => { try { if (!S.push) return; const n = programme(S, T()).faire.filter(x => x.it.push !== false && !coche(S, x.it, T())).length; n ? navigator.setAppBadge?.(n) : navigator.clearAppBadge?.(); } catch { } };
const jour = d => S.days[d] ??= {}, poser = (id, d, v) => { const j = jour(d); j.v ??= {}; if (v > 0) j.v[id] = Math.round(v * 100) / 100; else delete j.v[id]; };
const IT = id => S.items.find(x => x.id === id), actifs = () => S.items.filter(x => !x.arch);
let journal = [];

/* ---------- Textes d'état ---------- */
const uni = (it, n) => it.k === 'num' ? `${fr(n)} ${it.u || ''}`.trim() : fr(n), un = (it, n) => it.k === 'num' ? uni(it, n) : it.per === 'j' ? pl(n, 'jour') : fr(n);
const but = it => { const v = cible(it, P[it.per].a(T())), n = uni(it, v); if (it.per === 'j') return (it.k === 'num' ? n + ' ' : '') + (it.days === 'o' ? 'chaque jour ouvré' : it.days ? 'les ' + it.days.map(d => J7[d] + 's').join(', ') : 'chaque jour'); return `${n}${it.k === 'num' ? '' : ' fois'} ${it.op === 'max' ? 'au plus' : 'au moins'} ${PN[it.per]}`; };
function txt(it, e, d) {
  const auj = d === T();
  if (it.per === 'j') { const s = serie(S, it, d); if (it.k === 'num' && e.fait) return `${uni(it, e.fait)} sur ${uni(it, e.tg)}`; return s.n > 1 && (e.fait || !auj) || s.n > 2 ? `${s.n} jours de suite${s.jok ? `, ${pl(s.jok, 'joker')}` : ''}` : e.fait ? 'Fait' : it.k === 'num' ? `Au moins ${uni(it, e.tg)}` : auj ? 'À faire aujourd’hui' : 'Prévu ce jour-là'; }
  const r = uni(it, e.reste), pq = pl(e.jours, 'jour');
  return { ok: `<span class="goodt">Objectif atteint</span>`, bonus: `<span class="goodt">${uni(it, e.trop)} au-delà, un joker gagné</span>`, cours: it.op === 'max' ? `Encore ${pl(e.reste, 'possible')}` : e.fait ? `Dans le rythme, encore ${r}` : `${cap(PC[it.per])}`, retard: `<span class="warn">À rattraper : ${r} en ${pq}</span>`, court: `<span class="warn">Vise ${uni(it, Math.min(e.tg, e.fait + e.jours * B.pas(it)))} d’ici ${it.per === 's' ? 'dimanche' : 'la fin du mois'}</span>`, amorce: `Compte dès ${it.per === 's' ? 'lundi' : 'le 1er ' + fmt(add(e.b, 1), { month: 'long' })}${e.fait ? `, déjà ${uni(it, e.fait)}` : ''}`, trop: `<span class="badt">${uni(it, e.trop)} de trop</span>`, plafond: '<span class="warn">Plafond atteint</span>', attention: `<span class="warn">Plus que ${pl(e.reste, 'possible')}</span>` }[e.st];
}
function jauge(it, e) {
  if (it.per === 'j') return ''; const f = `${fr(e.fait)}/${fr(e.tg)}${it.k === 'num' && it.u ? ' ' + esc(it.u) : ''}`;
  if (it.k !== 'num' && e.tg <= 7 && e.tg > 1) { let s = ''; for (let i = 0; i < Math.max(e.tg, Math.min(e.fait, 8)); i++) s += `<i class="${i < e.fait ? (i >= e.tg ? (it.op === 'max' ? 'x' : 'g') : 'f') : ''}"></i>`; return `<div class="ja">${f}<span class="dots">${s}</span></div>`; }
  return `<div class="ja">${f}<span class="jb"><i style="width:${Math.min(100, e.fait / e.tg * 100)}%"></i></span></div>`;
}
function ligne(it, d, c = '') {
  const e = etat(S, it, d), on = coche(S, it, d), nt = S.days[d]?.n?.[it.id];
  return `<div class="r ${c} ${on ? 'on' + (c === 'lg' ? '' : ' ok') : ''}" style="${kst(it)}"><button class="bu" id="b-${it.id}" data-tap="${it.id}" aria-pressed="${on}" aria-label="${on ? 'Décocher' : 'Cocher'} ${esc(it.n)}"><span>${ico(on ? 'ok' : it.ic || it.dom)}</span></button><button class="tx" data-su="${it.id}" aria-label="Détail de ${esc(it.n)}"><b>${esc(it.n)}</b><span>${nt ? esc(nt) : txt(it, e, d)}</span></button>${jauge(it, e)}</div>`;
}

/* ---------- En-tête ---------- */
const nav = (a, b, fin, td) => `<div class="nv">${td ? `<button class="td" data-td>${td}</button>` : ''}<button data-mv="-1" aria-label="${a}">${ico('g')}</button><button data-mv="1" aria-label="${b}" ${fin ? 'disabled' : ''}>${ico('d')}</button></div>`;
const sombre = () => document.documentElement.dataset.theme === 'dark' || (!document.documentElement.dataset.theme && matchMedia('(prefers-color-scheme:dark)').matches);
function head() {
  const t = T(), d = ui.d; let h, fond = '';
  if (ui.tab === 'jour') { const j = journee(S, d), ph = sombre() ? 'nuit' : d === t ? phase(new Date().getHours()) : 'jour'; fond = { matin: '#ffd2bf', jour: '#a8dcff', soir: '#b9a6ec', nuit: '#1c2650' }[ph]; h = `<div class="hero ${ph === 'nuit' ? 'n' : ''}">${scene(j.r || 0, ph, j.n ? `Ascension du jour : ${j.k} étapes sur ${j.n}` : 'Paysage du jour')}<div class="hd"><div><p>${cap(fmt(d, { weekday: 'long' }))}</p><h1>${fmt(d, { day: 'numeric', month: 'long' })}</h1></div>${nav('Jour précédent', 'Jour suivant', d >= t, d === t ? '' : 'Aujourd’hui')}</div></div>`; }
  else {
    let p, x, n = '';
    if (ui.tab === 'vision') { p = 'Ma vision'; x = VUE[ui.vv].t(ui.vk); n = nav('Période précédente', 'Période suivante', P[ui.vv].mv(ui.vk, -1) > t); }
    else if (ui.tab === 'bilan') { p = 'Bilan'; x = ui.bv === 'd' ? 'Entre deux dates' : VUE[ui.bv].t(ui.bk); if (ui.bv !== 'd') n = nav('Période précédente', 'Période suivante', P[ui.bv].mv(ui.bk, 1) > t); }
    else [p, x] = ui.tab === 'infos' ? ['Module IA', 'Infos et résumés'] : ['Bujo', 'Réglages'];
    h = `<div class="wrap bar"><div><p>${p}</p><h1>${x}</h1></div>${n}</div>${crete()}`;
  }
  $('#top').innerHTML = h; $('#top').style.background = fond;
}

/* ---------- Jour ---------- */
function vJour() {
  const d = ui.d, t = T(), auj = d === t, J = S.days[d] || {}, p = programme(S, d), vus = new Set(p.faire.concat(p.idees).map(x => x.it.id)), fait = p.faire.filter(x => coche(S, x.it, d)).length;
  const c = B.citation(d), l = P.s.a(d), sj = B.serieJours(S, t), alt = B.altitude(S, t), som = B.ETAPES.find(e => e.cum > alt), reste = S.items.filter(it => B.vit(it, d) && !vus.has(it.id) && it.per !== 'j' && it.sp !== 'tt');
  const nuits = S.items.find(it => it.id === 'nuits' && B.vit(it, d)), tl = S.items.find(it => it.sp === 'tt' && B.vit(it, d)), autres = reste.filter(it => it !== nuits), gs = per => {
    const L = autres.filter(it => it.per === per), G = {}, o = []; for (const it of L) if (it.grp) (G[it.grp] ??= (o.push(it.grp), [])).push(it); else o.push(it);
    return o.map(x => typeof x === 'string' ? `<div class="grp" style="${kst(G[x][0])}"><b>${esc(x)}</b><div class="ch">${G[x].map(it => { const e = etat(S, it, d), ok = e.fait >= e.tg; return `<button class="chip ${ok ? 'fait' : ''}" id="b-${it.id}" data-tap="${it.id}" aria-pressed="${coche(S, it, d)}">${ok ? ico('ok') : ''}${esc(it.court || it.n)}</button>`; }).join('')}</div></div>` : ligne(x, d, 'lg')).join('');
  };
  const blocs = [['s', 'Cette semaine'], ['m', 'Ce mois-ci'], ['b', 'Sur deux mois']].map(([k, n]) => { const h = gs(k); return h ? `<section><div class="sh"><h2>${n}</h2></div><div class="lst">${h}</div></section>` : ''; }).join('');
  const compteur = it => { const e = etat(S, it, d); return `${fr(e.fait)} sur ${fr(e.tg)} ${it.op === 'max' ? 'au plus' : 'au moins'} ce mois-ci`; };
  return `${avis()}<div class="box"><div class="wk">${range(l, add(l, 6)).map((x, i) => { const r = x <= t ? journee(S, x).r : null; return `<button data-d="${x}" class="${r >= 1 ? 'full' : ''} ${x > t ? 'fut' : ''}" ${x > t ? 'disabled' : ''} ${x === d ? 'aria-current="date"' : ''} aria-label="${fmt(x, { weekday: 'long', day: 'numeric' })}, ${pc(r || 0)}">${L7[i]}<span class="o" style="--p:${(r || 0) * 100}"><i>${B.D(x).getDate()}</i></span></button>`; }).join('')}</div>
  <div class="st"><span>${ico('flamme')}<b>${sj.n}</b>${sj.n > 1 ? 'jours tenus' : 'jour tenu'}</span>${sj.jok ? `<span>${ico('joker')}<b>${sj.jok}</b>${sj.jok > 1 ? 'jokers' : 'joker'}</span>` : ''}<span>${ico('mont')}<b>${alt.toLocaleString('fr-FR')} m</b>${som ? `${som.n} dans ${(som.cum - alt).toLocaleString('fr-FR')} m` : 'Everest atteint'}</span></div></div>
  ${c ? `<div class="cit"><p>${esc(c[0])}</p><span>${esc(c[1])}</span></div>` : ''}
  ${S.items.length ? `<section style="margin-top:16px"><div class="sh"><h2>Au programme</h2><span class="soft">${p.faire.length ? `${fait} sur ${p.faire.length}` : ''}</span></div>${p.faire.map(x => ligne(x.it, d)).join('') || `<p class="soft">${S.items.some(it => B.vit(it, d)) ? (auj ? 'Rien d’obligatoire aujourd’hui, tu es en avance.' : 'Rien de prévu ce jour-là.') : 'Le suivi de tes objectifs actuels commence plus tard.'}</p>`}${p.idees.length ? `<p class="soft" style="display:flex;gap:6px;align-items:center;margin:14px 2px 8px">${ico('idee')}Bonne occasion aujourd’hui</p>${p.idees.map(x => ligne(x.it, d, 'ide')).join('')}` : ''}</section>
  <section><div class="sh"><h2>Ma journée</h2></div><div class="ctx" role="group" aria-label="Type de journée">${[['b', 'Bureau', 'bureau'], ['t', 'Télétravail', 'maison'], ['d', 'Déplacement', 'train'], ['c', 'Congé', 'conge']].map(([k, n, i]) => `<button data-ctx="${k}" id="ctx${k}" aria-pressed="${J.ctx === k}">${ico(i)}${n}</button>`).join('')}</div>
  ${nuits ? `<button class="nuit" id="b-nuits" data-tap="nuits" aria-pressed="${val(S, nuits, d) > 0}">${ico('lune')}<span><b>${esc(nuits.n)}</b><span class="soft">${compteur(nuits)}${etat(S, nuits, d).st === 'trop' ? `, <span class="badt">${etat(S, nuits, d).trop} de trop</span>` : etat(S, nuits, d).st === 'plafond' ? ', <span class="warn">plafond atteint</span>' : ''}</span></span><span class="sw"></span></button>` : ''}
  ${tl ? `<p class="soft" style="margin:9px 2px 0">Télétravail : ${compteur(tl)}${etat(S, tl, d).st === 'retard' ? ' <span class="warn">à planifier</span>' : ''}</p>` : ''}</section>
  ${blocs}
  <section><div class="sh"><h2>Mot du jour</h2></div><div class="box"><div class="mood" role="group" aria-label="Humeur de la journée">${HUM.map((m, i) => `<button data-hum="${i + 1}" id="hum${i}" aria-pressed="${J.hum === i + 1}" aria-label="${m}">${face(i)}</button>`).join('')}</div><label for="nt" class="soft" style="display:block;margin:10px 0 6px">Commentaire</label><textarea id="nt" maxlength="4000" placeholder="Un fait marquant, un blocage, une gratitude">${esc(J.note)}</textarea></div></section>` : ''}`;
}
/* Bandeaux : démarrage, revue de semaine, notifications */
function avis() {
  const t = T(), h = new Date().getHours();
  if (demo) return `<div class="note"><h3>Exemple rempli</h3>Rien n’est enregistré ici.<br><button class="btn" data-demo>Revenir à mes données</button></div>`;
  if (!S.items.length) return `<div class="note"><h3>Bienvenue</h3>Bujo attend tes objectifs. Colle la copie prise dans ta version Claude, ou pars d’un exemple à modifier.<br><button class="btn" data-coller>Coller ma copie</button> <button class="btn l" data-exemple>Partir d’un exemple</button></div>`;
  let o = ''; const w = wd(t) === 6 && h >= 17 ? P.s.a(t) : wd(t) < 3 ? P.s.mv(P.s.a(t), -1) : null;
  if (w && !S.rev['s|' + w]?.fait && ui.d === t && range(w, add(w, 6)).filter(d => S.days[d]?.v).length > 2) o += `<div class="note"><h3>Le point de la semaine</h3>${pc(bilan(S, w, add(w, 6), t).r)} de tes engagements tenus. Deux minutes pour comprendre et choisir ton cap.<br><button class="btn" data-rev="${w}">Faire le point</button></div>`;
  if (!CLAUDE && !demo && (!S.push || S.push.lost) && !ui.sansPush) o += `<div class="note"><h3>${S.push ? 'Notifications coupées' : 'Rappels pas encore branchés'}</h3>Quelques réglages, une seule fois.<br><button class="btn" data-go="reg">${S.push ? 'Réactiver' : 'Activer les notifications'}</button></div>`;
  return o;
}

/* ---------- Vision ---------- */
const seg = (o, v, k) => `<div class="seg">${o.map(([a, n]) => `<button data-${k}="${a}" id="${k}${a}" aria-pressed="${a === v}">${n}</button>`).join('')}</div>`;
function avance(it, v, a) {
  const b = P[v].b(a), t = T(), au = b < t ? b : t; if (it.c > b || (it.arch && it.arch <= a) || a > t) return null;
  if (v === 'a') { const x = bilan({ ...S, items: [it] }, a, b, t).items[it.id]; return x && x.r != null ? { r: x.r, ok: x.r >= .999, trop: it.op === 'max' && x.r < 1 } : { r: 0, ok: false }; }
  if (it.per === 'j') { const ds = range(it.c > a ? it.c : a, b).filter(d => B.du(S, it, d)), k = ds.filter(d => d <= au && B.ok(S, it, d)).length; return ds.length ? { r: k / ds.length, ok: k >= ds.length, reste: ds.length - k, u: 'jour' } : null; }
  if (it.per === 's' && v === 'm') { const L = []; for (let w = P.s.a(a); w <= b; w = P.s.mv(w, 1)) if (P.s.b(w) >= a && P.s.b(w) <= b && P.s.b(w) >= it.c) L.push(w <= t ? Math.min(1, somme(S, it, w, P.s.b(w) < t ? P.s.b(w) : t) / cible(it, w)) : 0); return L.length ? { r: B.moy(L), ok: L.every(x => x >= 1), e: P.s.a(t) >= a && t <= b ? etat(S, it, au) : null } : null; }
  const e = etat(S, it, au); return { r: it.op === 'max' ? Math.min(1, e.fait / e.tg) : e.r, ok: it.op === 'max' ? e.fait <= e.tg : e.fait >= e.tg, trop: it.op === 'max' && e.fait > e.tg, e, max: it.op === 'max' };
}
function vVision() {
  const v = ui.vv, a = ui.vk, b = P[v].b(a), t = T(), I = S.vis[v + '|' + a] || {}, q = { s: ['Mon cap de la semaine', 'La chose qui rendra cette semaine réussie'], m: ['Mon cap du mois', 'Ce que je veux avoir fait avancer'], a: ['Mon mot de l’année', 'La personne que je veux devenir'] }[v], courant = a <= t && b >= t;
  let h = seg(Object.entries(VUE).map(([k, x]) => [k, x.n]), v, 'vv') + `<button class="mot" data-cap><b>${esc(I.t) || q[0]}</b><span>${esc(I.d) || (I.t ? '' : q[1])}</span></button><div class="vb">`;
  const faire = [];
  h += Object.values(DOM).map(x => {
    const L = S.items.filter(it => it.dom === x.id).map(it => [it, avance(it, v, a)]).filter(y => y[1]), c = S.cap[x.id] || {}, r = L.length ? B.moy(L.map(([, y]) => y.max ? (y.ok ? 1 : 0) : y.r)) : null;
    if (courant && v !== 'a') for (const [it, y] of L) { if (y.max || y.ok) continue; const e = y.e; if (it.per === 'j') faire.push([it, pl(y.reste, 'jour')]); else if (it.per === v && e && e.reste) faire.push([it, it.k === 'num' ? uni(it, e.reste) : fr(e.reste) + ' fois']); }
    return `<button class="tile" data-dom="${x.id}" style="--c:${x.c};--k:${x.k}" aria-label="${x.n}, ${pc(r)}">${c.img ? `<img src="${esc(c.img)}" alt="">` : ico(x.id)}${r != null ? `<span class="pc">${pc(r)}</span>` : ''}<span class="in"><b>${x.n}</b><p>${esc(c.but) || 'Ajoute ta phrase'}</p><span class="sgm">${L.map(([, y]) => `<i class="${y.trop ? 'x' : ''}"><u style="width:${Math.round(y.r * 100)}%"></u></i>`).join('') || '<i></i>'}</span></span></button>`;
  }).join('') + '</div>';
  if (v === 'a') { const m = B.altitude(S, b < t ? b : t < a ? a : t); h += `<section style="margin-top:22px"><div class="sh"><h2>Mon expédition ${a.slice(0, 4)}</h2><b>${m.toLocaleString('fr-FR')} m</b></div><div class="box">${expedition(B.ETAPES, a > t ? 0 : m)}<p class="soft" style="margin-top:6px">Chaque étape vaut 10 m, un objectif de semaine 25 m, un objectif de mois 60 m. En tenant ton cap toute l’année, tu arrives en haut de l’Everest.</p></div></section>`; }
  else if (courant) h += `<section style="margin-top:22px"><div class="sh"><h2>Reste à faire ${v === 's' ? 'cette semaine' : 'ce mois-ci'}</h2></div><div class="box">${faire.length ? `<ul class="todo">${faire.map(([it, n]) => `<li style="${kst(it)}"><span class="pt"></span><span>${esc(it.n)}</span><span>${n}</span></li>`).join('')}</ul>` : '<p>Tout est bouclé. Profites-en.</p>'}</div></section>`;
  return h;
}

/* ---------- Bilan ---------- */
const vers = n => n.startsWith('les ') ? 'aux ' + n.slice(4) : n.startsWith('le ') ? 'au ' + n.slice(3) : 'à ' + n;
function plage() { const t = T(), v = ui.bv; if (v !== 'd') { const a = ui.bk, b = P[v].b(a), p = P[v].mv(a, -1); return { a, b, pa: p, pb: P[v].b(p), n: VUE[v].av }; } const b = ui.b2 || t, a = ui.b1 || add(b, -27), l = nb(a, b); return { a, b, pa: add(a, -l - 1), pb: add(a, -1), n: `les ${l + 1} jours précédents` }; }
function analyse(a, b, pa, pb, nom) {
  const t = T(), C = bilan(S, a, b, t), A = bilan(S, pa, pb, t), L = Object.values(C.items), o = [], push = (i, x, w) => o.push([i, x, w]);
  const deb = S.items.reduce((m, x) => x.c < m ? x.c : m, t), d0 = a > deb ? a : deb; if (C.r != null && (d0 > t || nb(d0, b < t ? b : t) < 1)) C.r = null;
  if (C.r == null) return { C, A, o: [['idee', 'Pas encore assez de données sur cette période. L’analyse apparaît dès le deuxième jour.']] };
  if (A.r != null) { const g = Math.round((C.r - A.r) * 100); push(g > 2 ? 'haut' : g < -2 ? 'bas' : 'plat', g > 2 ? `Tu progresses de ${pl(g, 'point')} par rapport ${vers(nom)}.` : g < -2 ? `Tu recules de ${pl(-g, 'point')} par rapport ${vers(nom)}.` : `Tu es stable par rapport ${vers(nom)}.`, g < -2); }
  const fo = Object.entries(C.dom).filter(x => x[1] >= .85).sort((x, y) => y[1] - x[1]).slice(0, 3).map(x => DOM[x[0]].n); if (fo.length) push('etoile', `Tes points forts : ${fo.join(', ')}.`);
  const ev = L.filter(x => x.r != null && A.items[x.it.id]?.r != null).map(x => [x.it, x.r - A.items[x.it.id].r]).sort((x, y) => y[1] - x[1]);
  if (ev[0] && ev[0][1] >= .15) push('haut', `Plus belle progression : ${esc(ev[0][0].n)}, de ${pc(A.items[ev[0][0].id].r)} à ${pc(C.items[ev[0][0].id].r)}.`);
  const de = ev[ev.length - 1]; if (de && de[1] <= -.15) push('bas', `Ça se relâche : ${esc(de[0].n)}, de ${pc(A.items[de[0].id].r)} à ${pc(C.items[de[0].id].r)}.`, 1);
  const fa = L.filter(x => x.r != null && x.r < .65 && x.it.op !== 'max').sort((x, y) => x.r - y.r)[0];
  if (fa) { const m = {}; for (const k in S.rev) if (k.slice(2) >= a && k.slice(2) <= b) { const w = S.rev[k].why?.[fa.it.id]; if (w) m[w] = (m[w] || 0) + 1; } const w = Object.entries(m).sort((x, y) => y[1] - x[1])[0]; push('idee', `Ta priorité : ${esc(fa.it.n)} (${pc(fa.r)}).${w ? ` Cause la plus citée : ${POURQUOI.find(p => p[0] === w[0])[1].toLowerCase()}.` : ' Cale-le à l’avance dans ton agenda, à un moment fixe.'}`, 1); }
  for (const x of L.filter(x => x.it.op === 'max')) { const y = x.L.filter(p => p.fait > p.tg); if (y.length) push('alerte', `${esc(x.it.n)} : plafond dépassé ${y.length > 1 ? `sur ${pl(y.length, 'mois')}` : `de ${fr(y[0].fait - y[0].tg)}`}. Vise ${fr(Math.max(0, y[0].tg - (y[0].fait - y[0].tg)))} sur la période suivante pour compenser.`, 1); }
  const bo = L.filter(x => x.it.op !== 'max' && x.it.per !== 'j' && x.L.filter(p => p.fait > p.tg).length >= Math.max(1, x.L.length / 2)).map(x => esc(x.it.n)); if (bo.length) push('joker', `Au-delà de l’objectif : ${bo.slice(0, 3).join(', ')}.`);
  const H = range(a, b < t ? b : t).filter(d => S.days[d]?.hum); let best = null;
  for (const it of S.items) if (it.op !== 'max' && !it.sp) { const y = H.filter(d => coche(S, it, d)), n = H.filter(d => !coche(S, it, d)); if (y.length >= 5 && n.length >= 5) { const g = B.moy(y.map(d => S.days[d].hum)) - B.moy(n.map(d => S.days[d].hum)); if (g >= .4 && (!best || g > best[1])) best = [it, g, B.moy(y.map(d => S.days[d].hum)), B.moy(n.map(d => S.days[d].hum))]; } }
  if (best) push('coeur', `À observer : les jours avec « ${esc(best[0].n)} », ton humeur est à ${fr(Math.round(best[2] * 10) / 10)} sur 5, contre ${fr(Math.round(best[3] * 10) / 10)} les autres jours.`);
  const F = Object.keys(S.fin).filter(m => m >= a.slice(0, 7) && m <= b.slice(0, 7)).sort().pop(); if (F) { const f = finance(F); if (f.txt) push(f.g < 0 ? 'bas' : 'patrimoine', f.txt, f.g < 0); }
  return { C, A, o };
}
function finance(m) {
  const M = Object.keys(S.fin).sort(), i = M.indexOf(m), f = S.fin[m], p = S.fin[M[i - 1]]; if (!f || !p) return { txt: f ? `Premier point épargne : ${eur(f.tot)}. L’évolution s’affichera au prochain.` : '' };
  const g = f.tot - p.tot, r = g - (f.ver || 0), x = p.tot ? r / p.tot : 0; return { g, r, x, txt: `Ton épargne ${g >= 0 ? 'augmente' : 'baisse'} de ${eur(Math.abs(g))} depuis le point précédent : ${eur(f.ver || 0)} versés, ${r >= 0 ? 'et' : 'mais'} ${eur(Math.abs(r))} de ${r >= 0 ? 'gains' : 'pertes'} (${r >= 0 ? '+' : '−'}${fr(Math.round(Math.abs(x) * 1000) / 10)} %).` };
}
function colonnes(a, b) {
  const t = T(), l = nb(a, b) + 1; let L;
  if (l <= 14) L = range(a, b).map(d => ({ x: l <= 7 ? L7[wd(d)] : B.D(d).getDate(), n: cap(fmt(d, { weekday: 'long', day: 'numeric' })), r: d <= t ? journee(S, d).r : null }));
  else { const u = l <= 130 ? 's' : 'm'; L = []; for (let k = P[u].a(a); k <= b; k = P[u].mv(k, 1)) { const e = P[u].b(k); L.push({ x: u === 's' ? fmt(k, { day: 'numeric' }) : fmt(k, { month: 'narrow' }), n: u === 's' ? 'Semaine du ' + fmt(k, { day: 'numeric', month: 'long' }) : cap(fmt(k, { month: 'long' })), r: k <= t ? bilan(S, k, e, t).r : null }); } }
  const mx = L.reduce((m, x, i) => x.r != null && (m < 0 || x.r > L[m].r) ? i : m, -1), der = L.reduce((m, x, i) => x.r != null ? i : m, -1), s = ui.col;
  if (L.filter(x => x.r != null).length < 2) return '';
  return `<section><div class="sh"><h2>Évolution</h2><span class="soft">${l <= 14 ? 'Programme du jour tenu' : 'Engagements tenus'}</span></div><div class="box"><div class="cols">${L.map((x, i) => `<button data-col="${i}" aria-pressed="${s === i}" class="${x.r == null ? 'v' : ''}" aria-label="${x.n} : ${pc(x.r)}">${i === mx || i === der || i === s ? pc(x.r).replace(' ', ' ') : ''}<i style="height:${(x.r || 0) * 82}%"></i></button>`).join('')}</div><div class="xl">${L.map((x, i) => `<span>${L.length > 13 && i % 2 ? '' : x.x}</span>`).join('')}</div><p class="leg soft">${s >= 0 && L[s] ? `${L[s].n} : ${pc(L[s].r)}` : 'Touche une barre pour le détail.'}</p></div></section>`;
}
function vBilan() {
  const t = T(), v = ui.bv, { a, b, pa, pb, n } = plage(), R = analyse(a, b, pa, pb, n), { C, A } = R, g = C.r != null && A.r != null ? Math.round((C.r - A.r) * 100) : null;
  let h = seg([['s', 'Semaine'], ['m', 'Mois'], ['a', 'Année'], ['d', 'Dates']], v, 'bv');
  if (v === 'd') h += `<div class="row" style="margin-bottom:18px"><label class="k soft">Du<input type="date" id="d1" value="${a}" max="${b}"></label><label class="k soft">Au<input type="date" id="d2" value="${b}" min="${a}" max="${t}"></label></div>`;
  h += `<section><div class="score"><b>${C.r == null ? '–' : Math.round(C.r * 100)}</b><p>% de tes engagements tenus${g != null ? `<br><span class="${g < 0 ? 'warn' : 'goodt'}">${g > 0 ? '+' : g < 0 ? '−' : ''}${pl(Math.abs(g), 'point')}</span> <span class="soft">par rapport ${vers(n)}</span>` : ''}</p></div><div class="box"><ul class="ana">${R.o.map(([i, x, w]) => `<li class="${w ? 'w' : ''}">${ico(i)}<span>${x}</span></li>`).join('')}</ul></div>${C.r != null ? `<button class="btn l" style="width:100%;margin-top:12px" data-iab>${ico('infos')}Approfondir avec l’IA</button><div id="iab"></div>` : ''}</section>`;
  h += colonnes(a, b);
  if (v === 's') { const ds = range(a, b), L = S.items.filter(it => it.c <= b && !(it.arch && it.arch <= a) && it.sp !== 'fin' && (it.per === 'j' || it.per === 's')); if (L.length) h += `<section><div class="sh"><h2>Jour par jour</h2></div><div class="box"><table class="gr"><thead><tr><th></th>${ds.map((d, i) => `<th scope="col">${L7[i]}</th>`).join('')}</tr></thead><tbody>${L.map(it => `<tr><td>${esc(it.n)}</td>${ds.map(d => { const x = val(S, it, d); return `<td>${x ? (it.k === 'num' ? fr(x) : ico('ok')) : d < t && it.per === 'j' && B.du(S, it, d) ? '<span class="soft">–</span>' : ''}</td>`; }).join('')}</tr>`).join('')}</tbody></table></div></section>`; }
  if (v === 'm') h += `<section><div class="sh"><h2>Mon mois</h2></div><div class="box"><div class="cal">${L7.map(x => `<span>${x}</span>`).join('')}${'<div></div>'.repeat(wd(a))}${range(a, b).map(d => { const r = d <= t ? journee(S, d).r : null; return `<button data-d="${d}" ${d > t ? 'disabled' : ''} class="${r >= 1 ? 'c3' : r >= .5 ? 'c2' : r > 0 ? 'c1' : ''} ${d === t ? 'now' : ''} ${d > t ? 'fut' : ''}" aria-label="${fmt(d, { day: 'numeric', month: 'long' })}, ${pc(r)}">${B.D(d).getDate()}</button>`; }).join('')}</div></div></section>`;
  const O = Object.values(C.items).filter(x => x.it.c <= b); if (O.length) h += `<section><div class="sh"><h2>Objectif par objectif</h2></div><div class="box">${VOL.flatMap(x => x[1]).flatMap(([id]) => O.filter(x => x.it.dom === id)).map(x => { const p = A.items[x.it.id]?.r, dl = x.r != null && p != null ? Math.round((x.r - p) * 100) : null, s = x.it.per === 'j' ? (x.it.k === 'num' ? `${fr(x.fait)} ${x.it.u || ''}, ${x.ok} ${x.ok > 1 ? 'jours tenus' : 'jour tenu'} sur ${x.tot}` : `${x.ok} sur ${pl(x.tot, 'jour')}`) : x.L.length > 1 ? `${uni(x.it, x.fait)} au total${x.tot ? `, ${pl(x.ok, PU[x.it.per])} sur ${x.tot}` : ''}` : `${uni(x.it, x.L[0].fait)} sur ${uni(x.it, x.L[0].tg)} ${x.it.op === 'max' ? 'au plus' : ''}`; return `<button class="ob" data-su="${x.it.id}" style="${kst(x.it)}"><b>${esc(x.it.n)}</b><span class="d">${pc(x.r)}</span><span class="b"><i style="width:${(x.r || 0) * 100}%"></i></span><span>${s}</span><span class="${dl < 0 ? 'warn' : ''}">${dl == null || !dl ? '' : (dl > 0 ? '+' : '−') + Math.abs(dl) + ' pts'}</span></button>`; }).join('')}</div></section>`;
  const K = actifs().map(it => [it, B.conseil(S, it, t)]).filter(x => x[1]); if (K.length && b >= P.s.a(t)) h += `<section><div class="sh"><h2>Ajuster mes objectifs</h2></div>${K.map(carteConseil).join('')}</section>`;
  const M = Object.keys(S.fin).sort().slice(-12); if (M.length > 1 && v !== 's') h += courbe(M);
  const N = range(a, b < t ? b : t).reverse().flatMap(d => { const J = S.days[d] || {}; return [...Object.entries(J.n || {}).filter(([k, x]) => x && IT(k)).map(([k, x]) => [d, IT(k).n, x]), ...(J.note ? [[d, 'Commentaire', J.note]] : [])]; });
  if (N.length) h += `<section><div class="sh"><h2>Journal</h2><button class="lk" data-cpj>Copier</button></div><div class="box"><ul class="jr">${N.map(([d, x, y]) => `<li><span>${cap(fmt(d, { weekday: 'short', day: 'numeric', month: 'short' }))}, ${esc(x)}</span><p>${esc(y)}</p></li>`).join('')}</ul></div></section>`; journal = N;
  return h;
}
const carteConseil = ([it, c]) => `<div class="box" style="margin-bottom:10px;${kst(it)}"><b>${esc(it.n)}</b><p style="margin:3px 0 12px">${{ alleger: `Manqué ${c.n} fois de suite. Un objectif tenable vaut mieux qu’un objectif parfait : passe à ${uni(it, c.v)}, puis remonte.`, monter: `Dépassé ${c.n} fois de suite. Tu es prêt pour ${uni(it, c.v)}.`, baisser: `Tu restes sous ton plafond depuis ${c.n} périodes. Tu peux le fixer à ${uni(it, c.v)}.` }[c.sens]}</p><button class="btn l" data-aj="${it.id}|${c.v}">Passer à ${uni(it, c.v)}</button></div>`;
function courbe(M) {
  const V = M.map(m => S.fin[m].tot), mn = Math.min(...V), mx = Math.max(...V), e = (mx - mn) || mx || 1, W = 340, H = 150, x = i => 12 + i * (W - 24) / (M.length - 1), y = v => 24 + (1 - (v - mn) / e) * (H - 58), n = M.length - 1;
  return `<section><div class="sh"><h2>Mon épargne</h2><b>${eur(V[n])}</b></div><div class="box"><svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto" role="img" aria-label="Évolution de l’épargne : ${M.map((m, i) => fmt(m + '-01', { month: 'long' }) + ' ' + eur(V[i])).join(', ')}"><path d="M12 ${H - 26}H${W - 12}" stroke="var(--line)"/><path d="M${V.map((v, i) => x(i) + ' ' + y(v)).join('L')}L${x(n)} ${H - 26}L12 ${H - 26}Z" fill="#2f9a78" opacity=".12"/><path d="M${V.map((v, i) => x(i) + ' ' + y(v)).join('L')}" fill="none" stroke="#2f9a78" stroke-width="2.500" stroke-linejoin="round" stroke-linecap="round"/>${V.map((v, i) => `<circle cx="${x(i)}" cy="${y(v)}" r="4.500" fill="#2f9a78" stroke="var(--card)" stroke-width="2"><title>${fmt(M[i] + '-01', { month: 'long', year: 'numeric' })} : ${eur(v)}</title></circle>`).join('')}<text x="12" y="${y(V[0]) - 11}" font-size="13" fill="var(--soft)">${eur(V[0])}</text><text x="12" y="${H - 8}" font-size="13" fill="var(--soft)">${fmt(M[0] + '-01', { month: 'short' })}</text><text x="${W - 12}" y="${H - 8}" font-size="13" text-anchor="end" fill="var(--soft)">${fmt(M[n] + '-01', { month: 'short' })}</text></svg><p class="soft">${finance(M[n]).txt}</p></div></section>`;
}

/* ---------- Infos : veille et module IA ---------- */
const SUJETS = [['Résume la veille du jour', () => `Résume pour moi la veille du jour en français, en trois rubriques : business et économie, argent et épargne, patrimoine (immobilier, fiscalité, placements). Pour chaque rubrique : 3 points essentiels et, à la fin, « Ce que ça change pour toi » en une phrase. Cherche les informations des dernières 24 à 48 heures en France et à l’international.${V?.[0] ? `\n\nTitres déjà repérés :\n${V[0].rub.flatMap(r => r.l.slice(0, 6).map(x => '- ' + x.t)).join('\n')}` : ''}`],
  ['Missions et appels d’offres à regarder', () => 'Cherche les appels d’offres et missions de conseil ouverts en ce moment auprès de l’Agence française de développement et d’Expertise France, dans l’eau, l’assainissement, les infrastructures, le montage et le financement de projets. Donne pour chacun : objet, pays, date limite, lien. Écarte ceux qui sont clos. Termine par les 2 plus pertinents pour un consultant individuel et pourquoi.'],
  ['Taux, épargne et placements', () => 'Fais le point en français sur les taux et rendements actuels en France : Livret A, LDDS, fonds en euros, crédits immobiliers, SCPI, obligations d’État, indice MSCI World depuis le 1er janvier. Donne les chiffres avec leur date et leur source. Informations factuelles seulement.'],
  ['Prépare mon temps de recherche', () => 'Je dispose de 45 minutes pour développer mon activité de conseil en infrastructures et financement de projets. Propose un plan minuté : quoi chercher, où (sites précis), qui contacter, et le livrable à avoir à la fin.']];
function md(t) { let l = 0, o = ''; for (let s of String(t).split('\n')) { s = esc(s.trim()).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\[([^\]]+)\]\((https:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>'); const li = s.match(/^([-*•]|\d+[.)])\s+(.*)/), hh = s.match(/^#+\s+(.*)/); if (li) { if (!l) { o += '<ul>'; l = 1; } o += `<li>${li[2]}</li>`; continue; } if (l) { o += '</ul>'; l = 0; } if (hh) o += `<h3>${hh[1]}</h3>`; else if (s && !/^-{3,}$/.test(s)) o += `<p>${s}</p>`; } return o + (l ? '</ul>' : ''); }
const srcs = l => { l = (l || []).filter(x => /^https:\/\//.test(x.url)).slice(0, 8); return l.length ? `<h3>Sources</h3><ul class="inf" style="list-style:none;padding:0">${l.map(x => `<li><a href="${esc(x.url)}" target="_blank" rel="noopener">${esc(x.title || x.url)}</a></li>`).join('')}</ul>` : ''; };
function vInfos() {
  const vi = S.items.find(it => it.lien === 'veille' && !it.arch), lu = vi && coche(S, vi, T()), v = V?.[0], R = rep;
  return `<section><div class="sh"><h2>Demander à l’IA</h2></div><div class="box"><form id="fq" class="f" style="gap:10px"><label for="q" class="soft">Une question, un sujet à creuser, un résumé</label><textarea id="q" maxlength="1500" placeholder="Que dit la loi de finances sur l’assurance-vie ?">${esc(ui.q)}</textarea><button class="btn" ${R?.on ? 'disabled' : ''}>${ico('infos')}Chercher et résumer</button></form><div class="ch" style="margin-top:14px">${SUJETS.map((x, i) => `<button class="chip" data-sj="${i}" ${R?.on ? 'disabled' : ''}>${x[0]}</button>`).join('')}</div></div>
  ${R ? `<div class="box rep" style="margin-top:12px" id="rep"><h3 style="margin-top:0">${esc(R.q)}</h3><div id="rt">${R.on && !R.t ? '<p class="think">Je cherche et je résume</p>' : md(R.t)}</div>${R.on ? '' : srcs(R.s)}</div>` : ''}</section>
  <section><div class="sh"><h2>Veille du jour</h2>${v ? `<span class="soft">${cap(fmt(v.d, { weekday: 'long', day: 'numeric', month: 'long' }))}</span>` : ''}</div>${v ? `${v.rub.filter(r => r.l.length).map(r => `<div class="box" style="margin-bottom:10px"><h3>${esc(r.t)}</h3>${r.r ? `<p style="margin:4px 0 8px">${esc(r.r)}</p>` : ''}<ul class="inf">${r.l.slice(0, 12).map(x => `<li><a href="${esc(/^https:\/\//.test(x.u) ? x.u : '#')}" target="_blank" rel="noopener">${esc(x.t)}<span>${esc(x.s || '')}</span></a></li>`).join('')}</ul></div>`).join('')}` : `<div class="box"><p>${V === null ? 'Chargement de la veille…' : CLAUDE ? 'Touche « Résume la veille du jour » : l’IA cherche les nouvelles du matin et les résume ici.' : 'La veille du matin arrive ici les jours ouvrés. En attendant, touche « Résume la veille du jour ».'}</p></div>`}${vi ? `<button class="btn ${lu ? 'l' : ''}" style="width:100%;margin-top:4px" data-tap="${vi.id}">${ico('ok')}${lu ? 'Veille lue aujourd’hui' : 'J’ai lu ma veille'}</button>` : ''}</section>
  ${S.ans.length ? `<section><div class="sh"><h2>Réponses gardées</h2></div><div class="lst">${S.ans.map((x, i) => `<button class="set" data-an="${i}">${ico('infos')}<span><b>${esc(x.q)}</b><span class="soft">${fmt(x.d, { day: 'numeric', month: 'long' })}</span></span>${ico('d')}</button>`).join('')}</div></section>` : ''}`;
}
/* L'IA : celle de Claude quand Bujo tourne dans Claude, sinon ta clé, sinon on copie la question */
async function ia(prompt, web, onT) {
  const sys = `Tu es l’assistant de Bujo. Réponds en français, tutoie, va droit au but, phrases courtes, lisible sur téléphone (300 mots au plus). Date du jour : ${fmt(T(), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}. Cite des faits vérifiables, dis-le quand tu n’es pas sûr. Pas de conseil en investissement personnalisé.\n\n`;
  const s = CLAUDE && self.claude?.use ? await self.claude.use('sample') : null;
  if (s) { const lim = await s.limits?.().catch(() => null), o = { onText: x => onT?.(x.text), cache: false }; let p = sys + prompt; if (web && lim?.webSearch) o.webSearch = true; else if (web) p += '\n\nTu n’as pas accès au web ici : dis-le dans la première phrase, réponds avec ce que tu sais et indique ce qu’il faut vérifier.'; const r = await s(p, o); return { t: r.text, s: r.sources || [] }; }
  if (S.cle) {
    const m = [{ role: 'user', content: prompt }], out = []; let src = [];
    for (let i = 0; i < 4; i++) {
      const r = await fetch('https://api.anthropic.com/v1/messages', { method: 'POST', headers: { 'content-type': 'application/json', 'x-api-key': S.cle, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' }, body: JSON.stringify({ model: 'claude-sonnet-5-6', max_tokens: 3000, system: sys, messages: m, ...(web ? { tools: [{ type: 'web_search_20250305', name: 'web_search', max_uses: 5, user_location: { type: 'approximate', country: 'FR', timezone: 'Europe/Paris' } }] } : {}) }) }), j = await r.json();
      if (!r.ok) throw new Error(r.status === 401 ? 'Clé refusée. Vérifie-la dans Réglages.' : j.error?.message || 'Réponse indisponible');
      for (const c of j.content) if (c.type === 'text') { out.push(c.text); for (const z of c.citations || []) if (z.url && !src.some(q => q.url === z.url)) src.push({ url: z.url, title: z.title }); }
      onT?.(out.join('')); if (j.stop_reason !== 'pause_turn') break; m.push({ role: 'assistant', content: j.content });
    } return { t: out.join(''), s: src };
  }
  throw { sans: true };
}
const erreurIA = e => e?.code === 'rate_limited' ? 'Trop de demandes à la suite. Réessaie dans quelques minutes.' : e?.code === 'not_granted' ? 'L’accès à l’IA a été refusé pour cette page.' : e?.message || 'Réponse indisponible pour le moment.';
async function demander(q, p) {
  rep = { q, t: '', on: true }; render(); $('#rep')?.scrollIntoView({ block: 'nearest' });
  try { const r = await ia(p, true, t => { rep.t = t; const x = $('#rt'); if (x && t) x.innerHTML = md(t); }); rep = { q, t: r.t, s: r.s }; S.ans.unshift({ q, d: T(), t: r.t, s: r.s.slice(0, 8) }); S.ans = S.ans.slice(0, 12); save(); }
  catch (e) { rep = null; if (e?.sans) versClaude(p); else toast(erreurIA(e)); } if (ui.tab === 'infos') render();
}
const versClaude = p => { show(`<div class="f"><h2>Poser la question à Claude</h2><p>Copie la question, ouvre Claude et colle-la. Pour avoir la réponse directement dans Bujo, ajoute une clé dans Réglages ou utilise ta version Claude.</p><textarea readonly rows="5" id="qp">${esc(p)}</textarea><button class="btn" data-cpq>Copier la question</button><a class="btn l" href="https://claude.ai/new" target="_blank" rel="noopener">Ouvrir Claude</a><button class="lk" data-x>Fermer</button></div>`); };
async function charger() { try { const r = await fetch('veille.json', { cache: 'no-store' }); V = r.ok ? await r.json() : []; } catch { V = []; } if (ui.tab === 'infos' && !dlg.open && document.activeElement?.id !== 'q') render(); }

/* ---------- Réglages ---------- */
const seul = () => navigator.standalone || matchMedia('(display-mode:standalone)').matches, peutPush = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const DEPOT = location.hostname.endsWith('.github.io') ? `https://github.com/${location.hostname.split('.')[0]}/${location.pathname.split('/')[1] || 'bujo'}` : null;
function vReg() {
  const A = actifs(), p = S.push, ok = p && !p.lost, a = (u, t) => `<a href="${DEPOT || 'https://github.com'}${u}" target="_blank" rel="noopener">${t}</a>`;
  return `${demo ? avis() : ''}<section><div class="sh"><h2>Mes objectifs</h2><button class="lk" data-nv>Ajouter</button></div>${VOL.map(([v, l]) => { const L = l.flatMap(([id]) => A.filter(it => it.dom === id)); return L.length ? `<p class="soft" style="margin:10px 2px 6px;font-weight:700">${v}</p><div class="lst">${L.map(it => `<button class="set" data-ei="${it.id}" style="${kst(it)}">${ico(it.ic || it.dom)}<span><b>${esc(it.n)}</b><span class="soft">${cap(but(it))}${it.push === false ? ', sans rappel' : ''}</span></span>${ico('d')}</button>`).join('')}</div>` : ''; }).join('') || '<p class="soft">Aucun objectif pour le moment.</p>'}</section>
  <section><div class="sh"><h2>Comment Bujo compte</h2></div><div class="box"><ul class="ana"><li>${ico('jour')}<span>Le programme du jour répartit chaque fréquence sur la semaine. Il se recalcule si tu prends de l’avance ou du retard.</span></li><li>${ico('joker')}<span>Au-delà de l’objectif, tu gagnes un joker, deux au plus. Un joker protège ta série la fois où tu passes à côté. Le surplus ne se reporte pas : chaque semaine repart à zéro.</span></li><li>${ico('idee')}<span>En dessous, tu notes la cause au point de la semaine. Après trois manques de suite, Bujo propose d’alléger. Après quatre dépassements, de monter.</span></li><li>${ico('train')}<span>En déplacement, seuls les objectifs faisables loin de la maison restent au programme.</span></li></ul></div></section>
  <section id="notif"><div class="sh"><h2>Notifications</h2></div><div class="box">${CLAUDE ? '<p>Les notifications sur le téléphone sont dans l’appli installée depuis GitHub. Copie tes données ci-dessous pour l’y transférer.</p>' : `<p>8 h : ta phrase du jour. 13 h et 18 h : ce qu’il reste à faire selon tes fréquences. Dès 21 h : le compte à rebours, seulement pour ce qui ne peut pas attendre demain. Dimanche 18 h : le point de la semaine.</p><ol class="et"><li class="${seul() ? 'dn' : ''}"><b>Installer Bujo</b><br><span class="soft">${seul() ? 'Fait.' : 'Safari : Partager, puis « Sur l’écran d’accueil ». Ouvre ensuite Bujo depuis son icône.'}</span></li><li class="${ok ? 'dn' : ''}"><b>Autoriser les notifications</b><br><button class="btn ${ok ? 'l' : ''}" data-push ${peutPush() ? '' : 'disabled'}>${ok ? 'Refaire' : 'Autoriser'}</button>${ok ? ' <button class="btn l" data-try>Voir un exemple</button>' : ''}</li><li><b>Relier l’envoi</b><br><span class="soft">Copie ton code, puis colle-le dans « Secret » avec le nom <code>BUJO_PUSH</code>.</span><br><button class="btn" data-code ${ok ? '' : 'disabled'}>Copier mon code</button><p style="margin-top:12px">${a('/settings/secrets/actions/new', 'Ouvrir la page du secret')}</p></li><li><b>Régler l’horloge</b><br><span class="soft">${a('/settings/environments/new', 'Crée un environnement')} nommé <code>pause</code>, coche « Wait timer », écris 30, enregistre.</span></li><li><b>Démarrer</b><br><span class="soft">${a('/actions/workflows/rappels.yml', 'Ouvre Rappels')}, puis « Run workflow ». Une notification d’essai arrive et les rappels se lancent.</span></li></ol>`}</div></section>
  ${CLAUDE ? '' : `<section><div class="sh"><h2>Module IA</h2></div><div class="box"><p>Dans ta version Claude, l’IA est incluse. Pour l’avoir ici aussi, colle une clé de l’API Claude. Elle reste sur ce téléphone et son usage est facturé à part.</p><form id="fk" class="row" style="margin-top:12px"><input type="password" id="kk" autocomplete="off" aria-label="Clé API" placeholder="${S.cle ? 'Clé enregistrée' : 'sk-ant-…'}"><button class="btn">${S.cle ? 'Remplacer' : 'Enregistrer'}</button></form>${S.cle ? '<button class="lk" data-kx>Retirer la clé</button>' : ''}</div></section>`}
  <section><div class="sh"><h2>Mes données</h2></div><div class="box"><p>${CLAUDE ? 'Tes données sont gardées dans ton espace privé Claude.' : 'Tes données restent sur ce téléphone.'} ${S.saved ? `Dernière copie : ${fmt(S.saved, { day: 'numeric', month: 'long' })}.` : ''}</p><div class="ch" style="margin-top:12px"><button class="btn" data-cpy>${CLAUDE ? 'Copier pour l’appli installée' : 'Copier mes données'}</button>${CLAUDE ? '' : '<button class="btn l" data-exp>Enregistrer un fichier</button>'}<button class="btn l" data-coller>Restaurer</button><button class="btn l" data-demo>${demo ? 'Quitter l’exemple' : 'Voir un exemple rempli'}</button></div></div></section>`;
}

/* ---------- Rendu ---------- */
const TABS = [['jour', 'Jour'], ['vision', 'Vision'], ['bilan', 'Bilan'], ['infos', 'Infos'], ['reg', 'Réglages']];
function render() {
  const f = document.activeElement?.id; head(); decompte(); $('nav div').innerHTML = TABS.map(([k, n]) => `<button data-go="${k}" id="n-${k}" ${ui.tab === k ? 'aria-current="page"' : ''}>${ico(k)}${n}</button>`).join('');
  $('#v').innerHTML = { jour: vJour, vision: vVision, bilan: vBilan, infos: vInfos, reg: vReg }[ui.tab](); if (f && !dlg.open) document.getElementById(f)?.focus({ preventScroll: true });
}
function decompte() {
  const n = new Date(), e = $('#cd'), L = n.getHours() >= 21 && ui.tab === 'jour' && ui.d === T() && S.items.length ? programme(S, T()).faire.filter(x => x.crit && !coche(S, x.it, T())) : []; e.hidden = !L.length; if (!L.length) return;
  const s = 86400 - n.getHours() * 3600 - n.getMinutes() * 60 - n.getSeconds(), z = x => String(x).padStart(2, '0'); e.querySelector('b').textContent = `${Math.floor(s / 3600)}:${z(Math.floor(s / 60) % 60)}:${z(s % 60)}`; const t = L.length > 1 ? `${L.length} étapes à cocher avant minuit` : `« ${L[0].it.n} » avant minuit`, p = e.querySelector('p'); if (p.textContent !== t) p.textContent = t;
}
function toast(t, a, n = 'Annuler') { und = a || null; const e = $('#toast'); e.innerHTML = `<span>${esc(t)}</span>${a ? `<button data-undo>${n}</button>` : ''}`; e.hidden = false; clearTimeout(tt); tt = setTimeout(() => e.hidden = true, a ? 6000 : 3500); }
function fete() { if (matchMedia('(prefers-reduced-motion:reduce)').matches) return; for (let i = 0; i < 70; i++) { const c = document.createElement('i'); c.className = 'cf'; c.style.cssText = `left:${Math.random() * 100}vw;background:${['#f59bb0', '#ffd766', '#63c79b', '#9db5e0', '#c3a4f0'][i % 5]};animation-delay:${Math.random() * .4}s`; document.body.append(c); setTimeout(() => c.remove(), 2500); } }
const revenir = () => { const s = cl(S); return () => { const p = S.push; S = s; S.push = p; save(); render(); }; };

/* Cocher : un geste, une réponse */
function taper(id) {
  const it = IT(id), d = ui.tab === 'jour' ? ui.d : T(), v = val(S, it, d); if (it.sp === 'fin') return eFin(d);
  const a0 = B.altitude(S, T()), j0 = journee(S, d).r, avant = it.per === 'j' ? null : etat(S, it, d), back = revenir();
  if (it.sp === 'tt') { jour(d).ctx = v ? undefined : 't'; save(); return render(); }
  if (v > 0) { poser(id, d, 0); save(); render(); return toast('Décoché', back); }
  if (it.k === 'num' && it.per !== 'j') return eSuivi(id); if (it.nt === 2) return eSuivi(id, true);
  poser(id, d, it.k === 'num' ? cible(it, d) : 1); save(); render(); recompense(it, d, a0, j0, avant);
}
function recompense(it, d, a0, j0, avant) {
  const a = B.altitude(S, T()), s = B.ETAPES.filter(e => e.cum > a0 && e.cum <= a).pop(), j = journee(S, d).r, e = avant && etat(S, it, d), note = () => eSuivi(it.id, true);
  if (s) { fete(); return toast(`Sommet franchi : ${s.n}, ${s.h.toLocaleString('fr-FR')} m`); } if (j === 1 && j0 !== 1) { fete(); return toast('Programme bouclé, tu es au sommet !'); }
  if (it.op === 'max') return e.st === 'trop' ? toast(`Plafond dépassé : ${fr(e.fait)} pour ${fr(e.tg)} au plus`) : e.st === 'plafond' ? toast('Plafond atteint pour ce mois') : null;
  if (e && avant.fait < e.tg && e.fait > e.tg) return toast('Objectif dépassé : un joker gagné'); if (e && avant.fait < e.tg && e.fait >= e.tg) return toast(`Objectif ${it.per === 's' ? 'de la semaine' : it.per === 'm' ? 'du mois' : 'des deux mois'} atteint`, it.q ? note : null, 'Noter'); if (e && e.fait > e.tg) return toast('Au-delà de l’objectif : un joker gagné'); if (it.q) return toast('C’est noté', note, 'Ajouter un mot');
  if (it.per === 'j') { const n = serie(S, it, d).n; if ([7, 21, 30, 50, 66, 100, 200, 300].includes(n)) toast(`${it.n} : ${n} jours de suite`); }
}

/* ---------- Fenêtres ---------- */
const dlg = $('#dlg'), shut = () => dlg.open && dlg.close(), show = h => { dlg.innerHTML = h; if (!dlg.open) dlg.showModal(); dlg.scrollTop = 0; };
const rad = (n, o, v) => `<div class="op">${o.map(([a, t]) => `<label><input type="radio" name="${n}" value="${a}" ${String(a) === String(v) ? 'checked' : ''}><span>${t}</span></label>`).join('')}</div>`;
const pied = (del, n = 'Enregistrer') => `<div class="row"><button type="button" class="btn l" data-x>Annuler</button><button class="btn">${n}</button></div>${del ? `<button type="button" class="btn l bad" data-del>${del}</button>` : ''}`;
function form(h, ok, del) { show(`<form novalidate class="f">${h}</form>`); const f = dlg.querySelector('form'); f.onsubmit = e => { e.preventDefault(); const r = ok(new FormData(f)); if (r) { let p = f.querySelector('.er'); if (!p) { p = document.createElement('p'); p.className = 'er badt'; p.setAttribute('role', 'alert'); f.lastElementChild.before(p); } p.textContent = r; return; } save(); shut(); render(); }; const b = dlg.querySelector('[data-del]'); if (b) b.onclick = () => { const back = revenir(); del(); save(); shut(); render(); toast('Retiré', back); }; return f; }
/* Suivi d'un objectif : valeur du jour, mot, historique */
function histo(it) {
  const t = T(), L = []; if (it.per === 'j') { for (let i = -5; i <= 0; i++) { const w = P.s.mv(P.s.a(t), i), ds = range(w, add(w, 6)).filter(d => d <= t && B.du(S, it, d)); if (ds.length) L.push({ x: fmt(w, { day: 'numeric', month: 'numeric' }), v: ds.filter(d => B.ok(S, it, d)).length, tg: ds.length }); } }
  else for (let i = -5; i <= 0; i++) { const a = P[it.per].mv(P[it.per].a(t), i), b = P[it.per].b(a); if (b >= it.c) L.push({ x: it.per === 's' ? fmt(a, { day: 'numeric', month: 'numeric' }) : fmt(a, { month: 'short' }), v: somme(S, it, a, b < t ? b : t), tg: cible(it, a) }); }
  if (L.length < 2) return ''; const mx = Math.max(...L.map(x => Math.max(x.v, x.tg))) || 1;
  return `<div><h3>${it.per === 'j' ? 'Jours tenus par semaine' : `Mes derniers ${it.per === 's' ? 'résultats par semaine' : 'mois'}`}</h3><div class="cols" style="height:96px;margin-top:8px">${L.map(x => `<button type="button" tabindex="-1" style="cursor:default">${fr(x.v)}<i style="height:${x.v / mx * 72}%;background:${it.op === 'max' ? (x.v > x.tg ? 'var(--badfill)' : 'var(--good)') : x.v >= x.tg ? 'var(--good)' : 'var(--gold)'}"></i></button>`).join('')}</div><div class="xl">${L.map(x => `<span>${x.x}</span>`).join('')}</div><p class="soft" style="margin-top:4px">${it.per === 'j' ? '' : `Objectif : ${uni(it, L[L.length - 1].tg)} ${it.op === 'max' ? 'au plus' : 'au moins'}.`}</p></div>`;
}
function eSuivi(id, mot) {
  const it = IT(id); if (it.sp === 'fin') return eFin(ui.tab === 'jour' ? ui.d : T()); const d = ui.tab === 'jour' ? ui.d : T(), v = val(S, it, d), e = etat(S, it, d), s = serie(S, it, T()), n = S.days[d]?.n?.[id] || '', num = it.k === 'num', a0 = B.altitude(S, T()), j0 = journee(S, d).r, u = PU[it.per], rapide = it.per === 'j' ? [cible(it, d), cible(it, d) * 1.5, cible(it, d) * 2] : it.qk || [3, 5, 7, 10];
  const f = form(`<div style="display:flex;gap:12px;align-items:center;${kst(it)}"><span style="color:var(--k)">${ico(it.ic || it.dom)}</span><div><h2>${esc(it.n)}</h2><p class="soft">${cap(but(it))}</p></div></div>
  ${it.sp === 'tt' ? `<p>${fr(e.fait)} sur ${fr(e.tg)} ce mois-ci. Choisis « Télétravail » en haut de la journée pour l’ajouter.</p>` : num ? `<label class="k big" for="fv">${d === T() ? 'Aujourd’hui' : cap(fmt(d, { weekday: 'long', day: 'numeric', month: 'long' }))}${it.u ? ` (${esc(it.u)})` : ''}<input type="number" id="fv" name="v" inputmode="decimal" step="any" min="0" value="${v || ''}" placeholder="0"></label><div class="ch">${rapide.map(q => `<button type="button" class="chip" data-q="${q}">${it.per === 'j' ? '' : '+'}${fr(q)}</button>`).join('')}</div>` : `<div class="step"><button type="button" data-st="-1" aria-label="Retirer un">${ico('plat')}</button><output id="ov">${mot && !v ? 1 : v}</output><button type="button" data-st="1" aria-label="Ajouter un">${ico('plus')}</button></div>`}
  ${it.q ? `<label class="k" for="fn">${esc(it.q)}<textarea id="fn" name="n" maxlength="600">${esc(n)}</textarea></label>` : ''}
  ${s.n ? `<p style="display:flex;gap:8px;align-items:center">${ico('flamme')}<span>${pl(s.n, u)} de suite${s.jok ? `, ${pl(s.jok, 'joker')} en réserve` : ''}. Record : ${s.best}.</span></p>` : ''}${histo(it)}${it.sp === 'tt' ? '<button type="button" class="btn l" data-x>Fermer</button>' : pied()}<button type="button" class="lk" data-ei="${it.id}">Régler cet objectif</button>`, F => {
    if (it.sp === 'tt') return; const x = num ? +String(F.get('v') || 0).replace(',', '.') : +$('#ov').textContent; if (!(x >= 0)) return 'Entre un nombre.'; poser(id, d, x); const m = (F.get('n') || '').trim(), J = jour(d); if (it.q) { J.n ??= {}; if (m) J.n[id] = m; else delete J.n[id]; } setTimeout(() => x > v && recompense({ ...it, q: null }, d, a0, j0, it.per === 'j' ? null : e), 30);
  });
  f.addEventListener('click', ev => { const b = ev.target.closest('button'); if (!b) return; if (b.dataset.q) { const i = $('#fv'); i.value = it.per === 'j' ? +b.dataset.q : Math.round(((+i.value || 0) + +b.dataset.q) * 100) / 100; } if (b.dataset.st) $('#ov').textContent = Math.max(0, +$('#ov').textContent + +b.dataset.st); }); if (mot && it.q) $('#fn').focus();
}
function eFin(d) {
  const m = d.slice(0, 7), f = S.fin[m] || {}, p = Object.keys(S.fin).filter(x => x < m).sort().pop(), it = S.items.find(x => x.sp === 'fin');
  form(`<h2>Point épargne de ${fmt(m + '-01', { month: 'long' })}</h2><p class="soft">${p ? `Point précédent : ${eur(S.fin[p].tot)} en ${fmt(p + '-01', { month: 'long' })}.` : 'Ce premier point sert de référence.'} Ces montants ne sont visibles que par toi.</p><label class="k" for="ft">Total épargne et placements (€)<input type="number" id="ft" name="t" inputmode="decimal" step="any" min="0" value="${f.tot ?? ''}"></label><label class="k" for="fw">Versé depuis le point précédent (€)<input type="number" id="fw" name="w" inputmode="decimal" step="any" value="${f.ver ?? ''}" placeholder="0"></label><label class="k" for="fo">Ma décision du mois<textarea id="fo" name="o" maxlength="600">${esc(f.note)}</textarea></label><p id="fr" class="goodt" hidden></p>${pied(f.d ? 'Effacer ce point' : '')}`, F => { const t = F.get('t'); if (t === '' || !(+t >= 0)) return 'Entre le total de ton épargne.'; S.fin[m] = { tot: +t, ver: +F.get('w') || 0, note: (F.get('o') || '').trim(), d: f.d || d }; const x = finance(m); setTimeout(() => show(`<div class="f"><h2>${p ? (x.g >= 0 ? 'Ça augmente' : 'Ça baisse') : 'Référence posée'}</h2><p>${x.txt}</p>${p ? `<p class="soft">Les versements et les gains sont séparés : c’est le second chiffre qui dit si tes placements travaillent.</p>` : ''}<button class="btn" data-x>Continuer</button></div>`), 60); }, () => delete S.fin[m]);
}
/* Réglage d'un objectif : un changement de cible vaut à partir de la période en cours */
function eItem(id) {
  const it = IT(id), v = it || { n: '', dom: 'corps', k: 'check', per: 's', op: 'min', tg: [['', 3]], push: true, dep: true }, tg = it ? cible(it, P[it.per].a(T())) : 3, j = v.days === 'o' ? 'o' : v.days ? 'x' : 't';
  const f = form(`<h2>${it ? 'Régler l’objectif' : 'Nouvel objectif'}</h2>${v.grp ? `<label class="k" for="fc">Prénom<input type="text" id="fc" name="c" maxlength="30" value="${esc(v.court)}"></label>` : `<label class="k" for="fn">Nom<input type="text" id="fn" name="n" maxlength="80" value="${esc(v.n)}" placeholder="Lire 10 pages"></label>`}
  <label class="k" for="fd">Domaine<select id="fd" name="d">${VOL.map(([n, l]) => `<optgroup label="${n}">${l.map(([i, t]) => `<option value="${i}" ${v.dom === i ? 'selected' : ''}>${t}</option>`).join('')}</optgroup>`).join('')}</select></label>
  ${v.sp ? '' : `<fieldset><legend>Je suis</legend>${rad('k', [['check', 'Fait ou pas fait'], ['num', 'Un nombre']], v.k)}</fieldset>`}
  ${v.sp === 'fin' ? '' : `<div class="row"><label class="k" for="ft">Cible<input type="number" id="ft" name="t" min="0" step="any" inputmode="decimal" value="${tg}"></label><label class="k" for="fu" id="lu" ${v.k === 'num' ? '' : 'hidden'}>Unité<input type="text" id="fu" name="u" maxlength="12" value="${esc(v.u)}" placeholder="km, min, pages"></label></div><fieldset><legend>Sens</legend>${rad('o', [['min', 'Au moins'], ['max', 'Au plus']], v.op)}</fieldset>`}
  ${v.sp ? '' : `<fieldset><legend>Fréquence</legend>${rad('p', [['j', 'Jour'], ['s', 'Semaine'], ['m', 'Mois'], ['b', '2 mois']], v.per)}</fieldset><fieldset id="fj" ${v.per === 'j' ? '' : 'hidden'}><legend>Jours concernés</legend>${rad('j', [['t', 'Tous'], ['o', 'Jours ouvrés']].concat(j === 'x' ? [['x', 'Choix actuel']] : []), j)}</fieldset>`}
  <fieldset><legend>Rappels</legend>${rad('r', [['1', 'Oui'], ['0', 'Non']], v.push === false ? '0' : '1')}</fieldset><fieldset><legend>Faisable en déplacement</legend>${rad('l', [['1', 'Oui'], ['0', 'Non']], v.dep ? '1' : '0')}</fieldset>
  ${v.sp ? '' : `<label class="k" for="fq">Question à noter<input type="text" id="fq" name="q" maxlength="60" value="${esc(v.q)}" placeholder="Facultatif : Avec qui ?"></label>`}${pied(it ? 'Arrêter cet objectif' : '')}`, F => {
    const x = {}, g = k => (F.get(k) || '').trim(); if (v.grp) { if (!g('c')) return 'Entre un prénom.'; x.court = g('c'); x.n = 'Temps de qualité avec ' + g('c'); } else { if (!g('n')) return 'Donne un nom à ton objectif.'; x.n = g('n'); }
    x.dom = g('d'); x.push = g('r') === '1'; x.dep = g('l') === '1'; let t = tg; if (v.sp !== 'fin') { t = +g('t').replace(',', '.'); if (!(t > 0)) return 'La cible doit être supérieure à zéro.'; x.op = g('o'); } if (!v.sp) { x.k = g('k'); x.u = x.k === 'num' ? g('u') : ''; x.per = g('p'); x.q = g('q'); if (g('j') !== 'x') x.days = x.per === 'j' && g('j') === 'o' ? 'o' : null; if (x.op === 'max' && x.per === 'j') return 'Un plafond se compte par semaine ou par mois.'; x.ch = x.k === 'num' && x.per !== 'j' ? (it && it.k === 'num' && it.ch) || Math.max(1, Math.round(t / 3)) : 1; }
    if (!it) { S.items.push({ id: uid(), c: T(), tg: [[T(), t]], ...x }); return; } const per = it.per; Object.assign(it, x); if (x.per && x.per !== per) it.pd = null; if (t !== tg) { const a = P[it.per].a(T()); it.tg = it.tg.filter(y => y[0] < a).concat([[a, t]]); }
  }, () => { if (Object.values(S.days).some(d => d.v?.[id])) it.arch = T(); else S.items = S.items.filter(x => x !== it); });
  f.addEventListener('change', () => { const F = new FormData(f); if ($('#fj')) $('#fj').hidden = F.get('p') !== 'j'; if ($('#lu')) $('#lu').hidden = F.get('k') !== 'num'; });
}
function eDom(id) {
  let img = null; const x = DOM[id], c = S.cap[id] || {}, L = S.items.filter(it => it.dom === id && !it.arch);
  form(`<h2>${x.n}</h2>${L.length ? `<div class="lst">${L.map(it => { const e = etat(S, it, T()); return `<button type="button" class="set" data-su="${it.id}" style="${kst(it)}">${ico(it.ic || it.dom)}<span><b>${esc(it.n)}</b><span class="soft">${txt(it, e, T())}</span></span>${jauge(it, e)}</button>`; }).join('')}</div>` : ''}<label class="k" for="fbut">Qui je veux être dans ce domaine<textarea id="fbut" name="but" maxlength="300">${esc(c.but)}</textarea></label><label class="k" for="fimg">Ma photo<input type="file" id="fimg" accept="image/*"></label>${c.img ? '<label><input type="checkbox" name="non" value="1"> Retirer la photo actuelle</label>' : ''}${pied()}`, F => { const o = S.cap[id] ??= {}; o.but = (F.get('but') || '').trim(); if (F.get('non')) { delete o.img; delete photos[id]; } if (img) o.img = img; });
  $('#fimg').onchange = async e => { const f = e.target.files[0], b = dlg.querySelector('.btn:not(.l)'); if (!f) return; b.disabled = true; try { img = await reduire(f); } catch { e.target.value = ''; toast('Photo illisible, essaie une autre.'); } b.disabled = false; };
}
const reduire = f => new Promise((ok, ko) => { const u = URL.createObjectURL(f), i = new Image(); i.onload = () => { const k = Math.min(1, 560 / Math.max(i.width, i.height)), c = document.createElement('canvas'); c.width = Math.round(i.width * k); c.height = Math.round(i.height * k); c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); URL.revokeObjectURL(u); ok(c.toDataURL('image/jpeg', .75)); }; i.onerror = ko; i.src = u; });
function eCap() { const k = ui.vv + '|' + ui.vk, o = S.vis[k] || {}, a = ui.vv === 'a'; form(`<h2>${{ s: 'Mon cap de la semaine', m: 'Mon cap du mois', a: 'Mon mot de l’année' }[ui.vv]}</h2><label class="k" for="ct">${a ? 'Un mot ou une courte phrase' : 'Une seule chose, la plus importante'}<input type="text" id="ct" name="t" maxlength="70" value="${esc(o.t)}"></label><label class="k" for="cd2">${a ? 'La personne que je veux devenir' : 'Pourquoi c’est important'}<textarea id="cd2" name="d" maxlength="220">${esc(o.d)}</textarea></label>${pied()}`, F => { const t = F.get('t').trim(), d = F.get('d').trim(); if (t || d) S.vis[k] = { t, d }; else delete S.vis[k]; }); }
/* Le point de la semaine : comprendre ce qui a manqué, ajuster, choisir le cap suivant */
function eRevue(w) {
  const t = T(), b = add(w, 6), C = bilan(S, w, b, add(b, 1)), nx = P.s.mv(w, 1), R = S.rev['s|' + w] || {}, L = Object.values(C.items).filter(x => x.it.op !== 'max' && x.r != null && (x.it.per === 's' ? !x.L[0].ok : x.it.per === 'j' && x.r < .7)), K = actifs().map(it => [it, B.conseil(S, it, nx)]).filter(x => x[1] && x[0].per === 's'), top = Object.values(C.items).filter(x => x.r >= 1).map(x => x.it.n);
  form(`<h2>Le point de la semaine</h2><div class="score" style="margin:0"><b>${C.r == null ? '–' : Math.round(C.r * 100)}</b><p>% tenus${top.length ? `<br><span class="soft">Réussis : ${esc(top.slice(0, 4).join(', '))}${top.length > 4 ? '…' : ''}</span>` : ''}</p></div>${L.length ? `<p>Qu’est-ce qui a bloqué ? Un appui suffit, sans te juger.</p>${L.slice(0, 5).map(x => `<fieldset><legend>${esc(x.it.n)} <span class="soft">${x.it.per === 's' ? `${fr(x.L[0].fait)} sur ${fr(x.L[0].tg)}` : `${x.ok} sur ${pl(x.tot, 'jour')}`}</span></legend>${rad('w_' + x.it.id, POURQUOI, R.why?.[x.it.id])}</fieldset>`).join('')}` : '<p>Rien à rattraper. Belle semaine.</p>'}${K.length ? `<p class="soft">Bujo te propose aussi d’ajuster ${esc(K.map(x => x[0].n).join(', '))} : tu trouveras le choix dans Bilan.</p>` : ''}<label class="k" for="rc">Mon cap pour la semaine du ${fmt(nx, { day: 'numeric', month: 'long' })}<input type="text" id="rc" name="cap" maxlength="70" value="${esc(S.vis['s|' + nx]?.t)}" placeholder="Une seule chose, la plus importante"></label>${pied('', 'Terminer')}`, F => { const why = {}; for (const [k, v] of F) if (k.startsWith('w_')) why[k.slice(2)] = v; S.rev['s|' + w] = { why, fait: t }; const c = F.get('cap').trim(); if (c) S.vis['s|' + nx] = { ...S.vis['s|' + nx], t: c }; setTimeout(() => toast('Semaine clôturée. Nouveau départ.'), 30); });
}

/* ---------- Notifications ---------- */
const b64 = u => btoa(String.fromCharCode(...new Uint8Array(u))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
async function pushOn() {
  if (!peutPush()) return toast('Ouvre Bujo depuis son icône pour activer les notifications.');
  try { if (await Notification.requestPermission() !== 'granted') return toast('Autorisation refusée. Réglages de l’iPhone, Notifications, Bujo pour la rétablir.'); const reg = await navigator.serviceWorker.ready, old = await reg.pushManager.getSubscription(); if (old) await old.unsubscribe(); const k = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign']), raw = await crypto.subtle.exportKey('raw', k.publicKey), jwk = await crypto.subtle.exportKey('jwk', k.privateKey), sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: new Uint8Array(raw) }); S.push = { end: sub.endpoint, code: btoa(JSON.stringify({ s: sub.toJSON(), p: b64(raw), k: jwk.d })) }; save(); render(); toast('Notifications autorisées. Passe à l’étape suivante.'); } catch (e) { toast('Activation impossible : ' + (e.message || e)); }
}
async function verifPush() { if (!S.push || !peutPush()) return; try { const s = await (await navigator.serviceWorker.ready).pushManager.getSubscription(), l = !s || s.endpoint !== S.push.end || Notification.permission !== 'granted'; if (!!S.push.lost !== l) { S.push.lost = l; save(); render(); } } catch { } }

/* ---------- Copie, reprise, exemple ---------- */
const copier = (t, m) => (navigator.clipboard?.writeText(t) || Promise.reject()).then(() => toast(m), () => { show(`<div class="f"><h2>Copie manuelle</h2><p>Appuie longuement dans le texte, puis « Tout sélectionner » et « Copier ».</p><textarea readonly rows="6">${esc(t)}</textarea><button class="btn" data-x>Fermer</button></div>`); dlg.querySelector('textarea').select(); });
const copie = () => JSON.stringify({ ...S, push: null, cle: '', ancien: undefined });
function appliquer(txt) { const o = reprise(JSON.parse(txt)); if (!o || !Array.isArray(o.items) || typeof o.days !== 'object') throw 0; const back = revenir(); if (demo) demo = null; S = { ...o, push: S.push, cle: S.cle }; save(); shut(); ui.tab = 'jour'; render(); toast('Tes données sont en place', back); }
function eColler() {
  const f = form(`<h2>Restaurer une copie</h2><p>Elle remplacera ce que contient Bujo sur cet appareil.</p><button type="button" class="btn" id="cp">Coller ma copie</button><label class="k" for="rf">Ou choisir un fichier<input type="file" id="rf" accept=".json,application/json,text/plain"></label><label class="k" for="rt2">Ou coller le texte ici<textarea id="rt2" name="t" rows="3"></textarea></label>${pied('', 'Restaurer')}`, () => 0);
  const essai = async g => { try { appliquer(await g()); } catch { toast('Ce contenu n’est pas une copie de Bujo.'); } }; f.onsubmit = e => { e.preventDefault(); const x = $('#rf').files[0]; essai(async () => x ? x.text() : $('#rt2').value); };
  $('#cp').onclick = () => { if (!navigator.clipboard?.readText) return $('#rt2').focus(); navigator.clipboard.readText().then(t => essai(async () => t), () => { $('#rt2').focus(); toast('Colle le texte dans le champ ci-dessous.'); }); };
}
const EXEMPLE = [['corps', 'Courir', 's', 15, { k: 'num', u: 'km', ch: 5, ic: 'courir' }], ['corps', 'Renforcement', 's', 3, {}], ['coeur', 'Marcher', 'j', 30, { k: 'num', u: 'min', ic: 'velo' }], ['coeur', 'Lire 10 pages', 'j', 1, { ic: 'livre' }], ['projets', 'Avancer sur mon projet', 's', 2, { q: 'Sur quoi ?' }], ['patrimoine', 'Point épargne et rentabilité', 'm', 1, { sp: 'fin' }], ['amis', 'Appeler un ami', 's', 1, { q: 'Avec qui ?' }]];
const depart = () => EXEMPLE.map(([dom, n, per, v, x], i) => ({ id: 'ex' + i, n, dom, k: 'check', per, op: 'min', tg: [[T(), v]], push: true, dep: true, c: T(), ...x }));
function exempleRempli() {
  const t = T(), deb = P.s.a(add(t, -98)), src = S.items.length ? cl(S.items).filter(x => !x.arch) : depart(), X = { ...BASE(), v: 2, items: src.map(it => ({ ...it, c: deb, tg: [[deb, cible(it, t)]] })), cap: cl(S.cap) }; let g = 11; const al = () => (g = g * 16807 % 2147483647) / 2147483647, sauve = S; S = X;
  range(deb, t).forEach((d, i, A) => { const f = .3 + .42 * i / A.length, J = X.days[d] = { v: {} }, w = wd(d); J.ctx = w > 4 ? undefined : al() < .22 ? 't' : al() < .1 ? 'd' : 'b'; for (const it of X.items) { if (it.sp) continue; if (it.op === 'max') { if (J.ctx === 'd') J.v[it.id] = 1; continue; } const p = programme(X, d), x = p.faire.some(y => y.it === it) || p.idees.some(y => y.it === it); if (x && al() < (it.per === 'j' ? f + .2 : it.per === 's' ? f + .1 : f * .5)) { J.v[it.id] = it.k === 'num' ? Math.round(cible(it, d) / (it.per === 'j' ? 1 : 3) * (.8 + al() * .6)) : 1; } } const n = Object.keys(J.v).length; J.hum = Math.max(1, Math.min(5, Math.round(2.300 + n * .32 + al()))); });
  let tot = 41200; for (let m = P.m.a(deb); m <= t; m = P.m.mv(m, 1)) { const r = al() * .02 - .004; X.fin[m.slice(0, 7)] = { tot: Math.round(tot), ver: m === P.m.a(deb) ? 0 : 600, d: add(m, 2) <= t ? add(m, 2) : t }; tot = tot * (1 + r) + 600; }
  X.vis['s|' + P.s.a(t)] = { t: 'Boucler l’offre avant jeudi', d: 'Pour garder mon vendredi libre' }; X.vis['m|' + P.m.a(t)] = { t: 'Courir sans interruption', d: '' }; X.vis['a|' + P.a.a(t)] = { t: 'Constance', d: 'Un pas chaque jour' }; X.rev['s|' + P.s.mv(P.s.a(t), -1)] = { why: {}, fait: t }; S = sauve; return X;
}
function basculer() { if (demo) { S = demo; demo = null; } else { const x = exempleRempli(); demo = S; S = x; } shut(); ui.tab = 'jour'; ui.d = T(); render(); scrollTo(0, 0); }

/* ---------- Actions ---------- */
const statsIA = () => { const { a, b, pa, pb } = plage(), t = T(), C = bilan(S, a, b, t), A = bilan(S, pa, pb, t); return `Voici mes résultats de suivi d’habitudes du ${fmt(a, { day: 'numeric', month: 'long' })} au ${fmt(b, { day: 'numeric', month: 'long', year: 'numeric' })} (pourcentage d’engagement tenu, puis période précédente) :\n${Object.values(C.items).map(x => `- ${x.it.n} (${but(x.it)}) : ${pc(x.r)}, avant ${pc(A.items[x.it.id]?.r)}`).join('\n')}\nCauses notées : ${Object.values(S.rev).flatMap(r => Object.values(r.why || {})).join(', ') || 'aucune'}\n\nAnalyse mon évolution avec bienveillance et franchise : 1) ce qui marche et pourquoi, 2) le point faible qui compte le plus, 3) trois actions concrètes et petites pour la période suivante, avec le moment de la journée où les placer.`; };
document.addEventListener('click', async e => {
  const b = e.target.closest('button'); if (e.target === dlg) return shut(); if (!b) return; const d = b.dataset, a = k => k in d;
  if (a('x')) return shut(); if (d.go) { ui.tab = d.go; if (d.go === 'jour') ui.d = T(); ui.col = -1; render(); scrollTo(0, 0); if (b.closest('.note')) $('#notif')?.scrollIntoView(); return; }
  if (d.tap) return taper(d.tap); if (d.su) return eSuivi(d.su); if (d.ei) return eItem(d.ei); if (a('nv')) return eItem(); if (d.dom) return eDom(d.dom); if (a('cap')) return eCap(); if (d.rev) return eRevue(d.rev);
  if (d.d) { ui.d = d.d; ui.tab = 'jour'; render(); if (b.closest('.cal')) scrollTo(0, 0); return; } if (a('td')) { ui.d = T(); return render(); }
  if (d.mv) { const n = +d.mv; if (ui.tab === 'jour') ui.d = add(ui.d, n); else if (ui.tab === 'vision') ui.vk = P[ui.vv].mv(ui.vk, n); else ui.bk = P[ui.bv].mv(ui.bk, n); ui.col = -1; return render(); }
  if (d.ctx) { const J = jour(ui.d); J.ctx = J.ctx === d.ctx ? undefined : d.ctx; save(); render(); if (J.ctx === 'd') toast('Mode déplacement : programme allégé'); return; }
  if (d.hum) { const J = jour(ui.d); J.hum = J.hum === +d.hum ? undefined : +d.hum; save(); return render(); }
  if (d.vv) { ui.vv = d.vv; ui.vk = P[d.vv].a(d.vv === 'a' && T().slice(5) > '12-14' && !demo ? add(T(), 20) : T()); return render(); } if (d.bv) { ui.bv = d.bv; ui.col = -1; if (d.bv !== 'd') ui.bk = P[d.bv].a(T()); return render(); } if (d.col) { ui.col = ui.col === +d.col ? -1 : +d.col; return render(); }
  if (d.aj) { const [id, v] = d.aj.split('|'), it = IT(id), back = revenir(), s = P[it.per].a(T()); it.tg = it.tg.filter(y => y[0] < s).concat([[s, +v]]); save(); render(); return toast('Objectif ajusté', back); }
  if (a('undo')) { const f = und; und = null; $('#toast').hidden = true; return f?.(); }
  if (d.sj) { const x = SUJETS[+d.sj]; return demander(x[0], x[1]()); } if (d.an) { const x = S.ans[+d.an]; return show(`<div class="f rep"><h2>${esc(x.q)}</h2><div>${md(x.t)}${srcs(x.s)}</div><button class="btn" data-x>Fermer</button></div>`); }
  if (a('iab')) { const z = $('#iab'), p = statsIA(); b.disabled = true; z.innerHTML = '<div class="box rep" style="margin-top:12px"><p class="think">J’analyse ton évolution</p></div>'; try { const r = await ia(p, false, t => { if (t && z.isConnected) z.firstChild.innerHTML = md(t); }); if (z.isConnected) z.firstChild.innerHTML = md(r.t); S.ans.unshift({ q: 'Analyse de mon évolution', d: T(), t: r.t, s: [] }); S.ans = S.ans.slice(0, 12); save(); } catch (x) { z.innerHTML = ''; if (x?.sans) versClaude(p); else toast(erreurIA(x)); } b.disabled = false; return; }
  if (a('cpq')) return copier($('#qp').value, 'Question copiée'); if (a('cpj')) return copier(journal.map(([x, y, z]) => `${fmt(x, { day: '2-digit', month: '2-digit', year: 'numeric' })} ${y} : ${z}`).join('\n'), 'Journal copié');
  if (a('push')) return pushOn(); if (a('code')) return copier(S.push.code, 'Code copié. Colle-le dans GitHub, il est personnel.'); if (a('try')) { const m = B.message(S, new Date()); return navigator.serviceWorker.ready.then(r => r.showNotification(m.t, { body: m.b, tag: 'bujo', icon: 'icones/icone-192.png' })).catch(() => toast('Exemple indisponible')); }
  if (a('kx')) { S.cle = ''; save(); return render(); } if (a('coller')) return eColler(); if (a('demo')) return basculer(); if (a('exemple')) { S.items = depart(); save(); return render(); }
  if (a('cpy')) { S.saved = T(); save(); return copier(copie(), CLAUDE ? 'Copié. Ouvre l’appli installée et touche « Coller ma copie ».' : 'Copie prête à coller'); }
  if (a('exp')) { const f = new File([copie()], `bujo-${T()}.json`, { type: 'application/json' }), ok = () => { S.saved = T(); save(); render(); }; if (navigator.canShare?.({ files: [f] })) navigator.share({ files: [f] }).then(ok, () => { }); else { const l = document.createElement('a'); l.href = URL.createObjectURL(f); l.download = f.name; l.click(); ok(); } }
});
document.addEventListener('submit', e => { if (e.target.id === 'fq') { e.preventDefault(); const q = $('#q').value.trim(); if (!q) return $('#q').focus(); ui.q = ''; demander(q, q); } if (e.target.id === 'fk') { e.preventDefault(); const k = $('#kk').value.trim(); if (!k.startsWith('sk-')) return toast('Une clé commence par « sk- ».'); S.cle = k; save(); render(); toast('Clé enregistrée sur ce téléphone'); } });
document.addEventListener('input', e => { if (e.target.id === 'nt') { jour(ui.d).note = e.target.value; save(); } if (e.target.id === 'q') ui.q = e.target.value; });
document.addEventListener('change', e => { if (e.target.id === 'd1' || e.target.id === 'd2') { const p = plage(); ui.b1 = $('#d1').value || p.a; ui.b2 = $('#d2').value || p.b; if (ui.b1 > ui.b2) [ui.b1, ui.b2] = [ui.b2, ui.b1]; ui.col = -1; render(); } });
setInterval(() => { decompte(); const t = T(); if (t !== hier) { if (ui.d === hier) ui.d = t; if (ui.vk === P[ui.vv].a(hier)) ui.vk = P[ui.vv].a(t); if (ui.bv !== 'd' && ui.bk === P[ui.bv].a(hier)) ui.bk = P[ui.bv].a(t); hier = t; if (!dlg.open && !/TEXTAREA|INPUT/.test(document.activeElement?.tagName)) render(); } }, 1000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) { verifPush(); badge(); charger(); } });
(async () => {
  try { idb = await openDb(); const s = reprise(await rd()); if (s) S = s; } catch { idb = null; try { const s = reprise(JSON.parse(localStorage.getItem('bujo'))); if (s) S = s; } catch { } }
  if (!S.items.length && self.BUJO_PERSO) S.items = self.BUJO_PERSO.map(x => ({ ...x, c: T(), tg: [[T(), x.v]] }));
  if (location.hash === '#infos') ui.tab = 'infos'; render(); charger(); depuisNuage(); try { navigator.storage?.persist?.().catch(() => { }); } catch { }
  if (!CLAUDE && 'serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').then(verifPush).catch(() => { });
})();
}
