/* Bujo : deux pages, Jour et Suivi. Les données restent sur l'appareil (et dans ton espace privé quand Bujo tourne dans Claude). */
{
const B = self.BUJO, { iso, D, add, wd, nb, range, P, cible, val, somme, etat, periodes, taux, score, moy } = B, { ico, paysage } = self.DESSINS;
const $ = s => document.querySelector(s), esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';'), cl = o => JSON.parse(JSON.stringify(o)), uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const T = () => iso(new Date()), fmt = (s, o) => D(s).toLocaleDateString('fr-FR', o), cap = s => s ? s[0].toUpperCase() + s.slice(1) : '', nf = n => (Math.round(n * 100) / 100).toLocaleString('fr-FR'), pl = (n, s) => `${nf(n)} ${s}${n >= 2 && !/s$/.test(s) ? 's' : ''}`, eur = n => Math.round(n).toLocaleString('fr-FR') + '\u00a0€';
const CLAUDE = !document.querySelector('link[rel=manifest]'), DEBUT = '2027-01-01';
const FAM = [['corps', 'Corps'], ['esprit', 'Esprit'], ['travail', 'Travail'], ['relations', 'Relations']];
const PN = { j: 'chaque jour', s: 'par semaine', m: 'par mois', t: 'par trimestre' }, VUE = { s: 'Semaine', m: 'Mois', a: 'Année' };

/* ---------- Données ---------- */
const BASE = () => ({ v: 3, at: 0, items: [], days: {}, mis: [], fin: {}, push: null, saved: null });
let S = BASE(), idb = null, nuage = null, nuageOk = false, reel = null, ui = { p: 'jour', d: T(), f: 'corps', v: 's', k: P.s.a(T()) }, und = null, tt, hier = T();
const openDb = () => new Promise((ok, ko) => { const o = indexedDB.open('bujo', 1); o.onupgradeneeded = () => o.result.createObjectStore('kv'); o.onsuccess = () => ok(o.result); o.onerror = () => ko(o.error); setTimeout(() => ko('lent'), 4000); });
const rd = () => new Promise((ok, ko) => { const r = idb.transaction('kv').objectStore('kv').get('s'); r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error); });
/* Un objectif ajouté après coup à la liste de départ rejoint les données déjà saisies, une seule fois */
const DERNIER = Math.max(0, ...(self.BUJO_PERSO || []).map(x => x.aj || 0));
function completer(o) { if (!o.items.length || (o.aj || 0) >= DERNIER) return o; for (const x of self.BUJO_PERSO) if ((x.aj || 0) > (o.aj || 0) && !o.items.some(i => i.id === x.id)) { const k = o.items.findIndex(i => i.id === x.apres), [n] = poserListe([x]); o.items.splice(k < 0 ? o.items.length : k + 1, 0, n); } o.aj = DERNIER; return o; }
/* Reprise des versions précédentes : ce qui a été coché, les commentaires et l'abonnement aux rappels sont gardés */
const NOMS = { brainhq: 'cerveau', veille: 'revue', epargne: 'placements', soiree: 'couple1', cheche: 'couple2', enf1: 'enfants', enf2: 'enfants', enf3: 'enfants' };
function reprise(o) {
  if (!o) return null; if (o.v === 3) return completer({ ...BASE(), ...o });
  const n = { ...BASE(), at: 1, push: o.push || null, fin: o.fin || {}, ancien: { cap: o.cap, vis: o.vis } };
  for (const d in o.days || {}) { const x = o.days[d], v = {}, t = {}; for (const k in x.v || {}) v[NOMS[k] || k] = (v[NOMS[k] || k] || 0) + x.v[k] * (k === 'pompes' ? 100 : 1); if (x.ctx === 't') v.tt = 1; if (x.t && x.t.nuit === 1) v.nuits = 1; for (const k in x.n || {}) t[NOMS[k] || k] = x.n[k]; if (v.missions) { n.mis.push({ id: uid(), t: t.missions || 'Mission', f: d }); delete v.missions; } const y = {}; if (Object.keys(v).length) y.v = v; if (Object.keys(t).length) y.n = t; if (x.note) y.note = x.note; if (Object.keys(y).length) n.days[d] = y; }
  return n;
}
let minu, envoi = false;
function save() {
  if (reel) return; S.at = Date.now();
  if (idb) { const t = idb.transaction('kv', 'readwrite'); t.objectStore('kv').put(cl(S), 's'); t.onerror = t.onabort = () => toast('L’enregistrement a échoué. Fais une copie dans Réglages.'); } else try { localStorage.setItem('bujo', JSON.stringify(S)); } catch { }
  if (nuage && nuageOk) { clearTimeout(minu); minu = setTimeout(versNuage, 800); }
}
async function versNuage() { if (envoi) { clearTimeout(minu); minu = setTimeout(versNuage, 800); return; } envoi = true; try { await nuage.doc('bujo/etat').set({ j: JSON.stringify({ ...S, push: null }), at: S.at }); } catch { toast('Sauvegarde en ligne indisponible. Tes données restent sur cet appareil.'); } envoi = false; }
async function depuisNuage() {
  if (!CLAUDE || !self.claude?.use) return; const at0 = S.at;
  try { const db = await self.claude.use('db'); if (!db) return; const s = await db.doc('bujo/etat').get(); if (!s.exists && s.metadata?.fromCache) return;
    if (s.exists && s.data().at > at0) { const n = reprise(JSON.parse(s.data().j)); if (reel) reel = n; else S = n; if (!dlg.open && document.activeElement?.id !== 'nt') render(); }
    nuage = db; nuageOk = true; if (S.at > at0 || (S.at && !s.exists)) save(); } catch { }
}
const IT = id => S.items.find(x => x.id === id), jour = d => S.days[d] ??= {}, vifs = () => S.items.filter(x => !x.arch), defaire = () => { const s = cl(S); return () => { const p = S.push; S = s; S.push = p; save(); render(); }; };
function poser(it, d, n) { const j = jour(d); j.v ??= {}; if (n > 0) j.v[it.id] = Math.round(n * 100) / 100; else { delete j.v[it.id]; if (j.n) delete j.n[it.id]; } save(); }
const un = (it, n) => `${nf(n)}${it.u ? '\u00a0' + it.u : ''}`, but = it => { const v = cible(it, T()); return it.per === 'j' ? (it.k === 'num' ? `${un(it, v)} ou plus chaque jour` : 'Chaque jour') : `${un(it, v)}${it.u ? '' : ' fois'} ${it.op === 'max' ? 'au plus' : 'ou plus'} ${PN[it.per]}`; };

/* ---------- Jour ---------- */
const sombre = () => { const t = document.documentElement.dataset.theme; return t ? t === 'dark' : matchMedia('(prefers-color-scheme:dark)').matches; };
function vJour() {
  const t = T(), h = add(t, -1), d = ui.d, c = B.citation(d), l = c[0].length, Q = vifs().filter(i => i.per === 'j'), r = Q.length ? Q.filter(i => val(S, i, d) >= cible(i, d)).length / Q.length : 0, J = S.days[d] || {}, autre = d !== t && d !== h;
  const fam = f => S.items.filter(i => i.fam === f && B.vit(i, d));
  return `<header class="ciel">${paysage(r, sombre())}<div class="w"><div class="jj">${autre ? `<button aria-pressed="true">${cap(fmt(d, { weekday: 'long', day: 'numeric', month: 'long' }))}</button>` : `<button data-d="${h}" aria-pressed="${d === h}">Hier${d !== h && S.items.length && !B.rempli(S, h) ? '<i role="img" aria-label="à compléter"></i>' : ''}</button>`}<button data-d="${t}" aria-pressed="${d === t}">Aujourd’hui</button></div>
  <blockquote style="--q:${l < 50 ? 42 : l < 85 ? 35 : l < 110 ? 31 : 28}px"><p>${esc(c[0])}</p><cite>${esc(c[1])}</cite></blockquote></div></header>
  <div class="w">${avis()}${S.items.length ? `<div class="ong" role="tablist">${FAM.map(([k, n]) => `<button role="tab" class="${k}" data-f="${k}" id="f-${k}" aria-selected="${ui.f === k}">${ico(k)}${n}${fam(k).some(i => val(S, i, d) > 0) ? '<u></u>' : ''}</button>`).join('')}</div>
  <div class="gr ${ui.f}" id="gr">${fam(ui.f).map(i => carte(i, d)).join('')}</div><textarea class="mot" id="nt" rows="1" maxlength="2000" aria-label="Un mot sur la journée" placeholder="Un mot sur ${d === t ? 'ta journée' : 'cette journée'}">${esc(J.note)}</textarea>` : ''}</div>`;
}
function carte(it, d) {
  const v = val(S, it, d), num = it.k === 'num', on = v > 0, plein = num && it.per === 'j' ? v >= cible(it, d) : on, e = it.per !== 'j' ? etat(S, it, P[it.per].a(d), d) : null, n = S.days[d]?.n?.[it.id];
  const bas = it.per !== 'j' && (on || it.k === 'liste') ? `${nf(e.fait)} sur ${un(it, e.tg)} ${{ s: 'cette semaine', m: 'ce mois-ci', t: 'ce trimestre' }[it.per]}` : n ? esc(n) : '';
  return `<button class="c ${on ? 'on' : ''}" id="c-${it.id}" data-c="${it.id}" aria-pressed="${on}"><span class="h">${num && on ? `<span class="n">${nf(v)} <span>${esc(it.u || '')}</span></span>` : ico(it.ic || it.fam)}<span class="p">${plein ? ico('ok') : ''}</span></span><b>${esc(it.n)}${bas ? `<small>${bas}</small>` : ''}</b></button>`;
}
function avis() {
  if (reel) return '<div class="av">Tu regardes un exemple rempli. Rien n’est enregistré.<button class="btn" data-ex>Revenir à mes données</button></div>';
  if (!S.items.length) return '<div class="av" style="margin-top:16px">Colle la copie faite dans ta version Claude pour retrouver tes objectifs.<button class="btn" data-coller>Coller ma copie</button><button class="btn g" data-modele style="margin-top:10px;width:100%">Commencer avec un modèle</button></div>'; return '';
}
/* Un appui coche ; un nombre ouvre des valeurs rapides */
function toucher(id) {
  const it = IT(id), d = ui.d, v = val(S, it, d); if (it.k === 'liste') return eMissions(); if (it.sp === 'fin') return ePlacements(); if (it.k === 'num') return eNombre(it);
  if (v && (it.multi || it.q)) return eDetail(it); const back = defaire(); poser(it, d, v ? 0 : 1); render(); if (!v) fini(it, d, 0, back);
}
function fini(it, d, avant, back) {
  const e = etat(S, it, P[it.per].a(d), d), mot = it.q ? () => eDetail(it) : null;
  if (it.op === 'max') return e.fait >= e.tg ? toast(e.fait > e.tg ? `${nf(e.plus)} de plus que ton maximum` : 'Ton maximum est atteint', back) : null;
  if (it.per !== 'j' && e.ok && e.fait - (val(S, it, d) - avant) < e.tg) return toast(`Objectif ${{ s: 'de la semaine', m: 'du mois', t: 'du trimestre' }[it.per]} atteint`, mot, 'Ajouter un mot');
  if (mot) toast('C’est noté', mot, 'Ajouter un mot');
}

/* ---------- Suivi ---------- */
const val2 = (it, e) => it.op === 'max' ? [`${nf(e.fait)} sur ${nf(e.tg)} au plus`, e.plus ? 'tr' : ''] : e.ok ? [e.plus ? `${un(it, e.fait)}, soit ${nf(e.plus)} de plus` : `${nf(e.fait)} sur ${un(it, e.tg)}`, 'ok'] : [`${nf(e.fait)} sur ${un(it, e.tg)}`, e.retard ? 're' : ''];
const barre = (it, e) => { if (it.k !== 'num' && e.tg > 1 && e.tg <= 8) return `<span class="b">${range2(Math.max(e.tg, Math.min(e.fait, 8))).map(i => `<i class="${i >= e.tg && it.op === 'max' ? 'x' : ''}"><u style="width:${i < e.fait ? 100 : 0}%"></u></i>`).join('')}</span>`; return `<span class="b"><i class="${e.plus && it.op === 'max' ? 'x' : ''}"><u style="width:${Math.min(100, e.fait / e.tg * 100)}%"></u></i></span>`; }, range2 = n => Array.from({ length: n }, (_, i) => i);
const rang = (it, t, c, b) => `<button class="l ${it.fam}" data-h="${it.id}"><span><b>${esc(it.n)}</b><em class="${c}">${t}</em></span>${b}</button>`;
const ordre = L => FAM.flatMap(([f]) => L.filter(i => i.fam === f)), grp = (t, h) => h ? `<section class="gp"><h3>${t}</h3>${h}</section>` : '';
function vSuivi() {
  const t = T(), v = ui.v, a = ui.k, b = P[v].b(a), fini = b < t, L = ordre(S.items.filter(i => i.c <= b && !(i.arch && i.arch <= a))), titre = v === 's' ? `${fmt(a, { day: 'numeric', ...(a.slice(0, 7) === b.slice(0, 7) ? {} : { month: 'short' }) })} au ${fmt(b, { day: 'numeric', month: 'long' })}` : v === 'm' ? cap(fmt(a, { month: 'long', year: 'numeric' })) : a.slice(0, 4);
  let h = `<div class="tete"><div class="seg">${Object.entries(VUE).map(([k, n]) => `<button data-v="${k}" id="v${k}" aria-pressed="${k === v}">${n}</button>`).join('')}</div><button class="rd" data-reg aria-label="Réglages">${ico('reg')}</button></div>${avis()}<div class="per"><button class="rd" data-mv="-1" aria-label="Période précédente" ${P[v].mv(a, 0) <= P[v].a(DEBUT) ? 'disabled' : ''}>${ico('g')}</button><span>${titre}</span><button class="rd" data-mv="1" aria-label="Période suivante" ${P[v].mv(a, 1) > t ? 'disabled' : ''}>${ico('d')}</button></div>`;
  if (v === 'a') {
    const M = range2(12).map(i => P.m.mv(a, i)), R = M.map(m => m > t ? null : score(S, m, P.m.b(m), t)), g = score(S, a, b, t), mx = R.reduce((m, x, i) => x != null ? i : m, -1);
    h += `<div class="bil"><h1>${g == null ? 'L’année commence.' : `${Math.round(g * 100)}\u00a0% de tes objectifs tenus.`}</h1><p>${g == null ? 'Tes douze mois se dessineront ici.' : 'Moyenne de tous tes objectifs depuis janvier.'}</p></div><div class="an" role="img" aria-label="${M.map((m, i) => `${fmt(m, { month: 'long' })} : ${R[i] == null ? 'à venir' : Math.round(R[i] * 100) + ' %'}`).join(', ')}">${R.map((r, i) => `<span class="${r == null ? 'v' : ''}">${i === mx ? Math.round(r * 100) : ''}<i style="height:${(r || 0) * 80}%"></i></span>`).join('')}</div><div class="mo" aria-hidden="true">${M.map(m => `<span>${fmt(m, { month: 'narrow' })}</span>`).join('')}</div>`;
    h += FAM.map(([f, n]) => grp(n, L.filter(i => i.fam === f).map(i => { const C = i.per === 't' ? range2(4).map(k => P.t.mv(a, k)) : M, p = i.per === 't' ? 't' : 'm', r = taux(S, i, a, b, t); return rang(i, r == null ? '' : Math.round(r * 100) + '\u00a0%', r >= .999 ? 'ok' : '', `<span class="b">${C.map(m => { const x = m > t ? null : taux(S, i, m, P[p].b(m), t); return `<i class="${x == null ? 'q' : ''}"><u style="opacity:${x >= .999 ? 1 : x >= .6 ? .6 : .3};width:${x ? 100 : 0}%"></u></i>`; }).join('')}</span>`); }).join(''))).join('') + '<p class="s">Une case par mois. Plus elle est foncée, mieux l’objectif est tenu.</p>';
    return `<div class="w">${h}</div>`;
  }
  const E = L.filter(i => v === 's' ? i.per === 's' : i.per === 'm' || i.per === 't').map(i => [i, etat(S, i, P[i.per].a(fini ? b : t), fini ? b : t)]), ret = E.filter(x => x[1].retard), ok = E.filter(x => x[1].ok && x[0].op !== 'max').length, trop = E.filter(x => x[1].op !== 'max' && x[0].op === 'max' && x[1].plus), Q = L.filter(i => i.per === 'j'), faits = Q.length && range(a, fini ? b : t).some(d => B.rempli(S, d));
  const rate = i => range(a < i.c ? i.c : a, b).filter(d => d < t && val(S, i, d) < cible(i, d)).length, man = v === 's' ? Q.filter(i => rate(i) > 1).map(i => [i]) : [], sur = man.concat(ret, trop);
  const g = score(S, a, b, t), A = sur.length;
  h += `<div class="bil"><h1>${fini ? (g == null ? 'Rien de noté.' : `${Math.round(g * 100)}\u00a0% de tenu.`) : A ? `${A === 1 ? 'Un objectif' : A + ' objectifs'} à surveiller.` : faits ? 'Tu es dans le rythme.' : v === 's' ? 'Une semaine pour avancer.' : 'Un mois pour avancer.'}</h1><p>${fini ? `${pl(ok, 'objectif')} atteint${ok > 1 ? 's' : ''} sur ${E.filter(x => x[0].op !== 'max').length}.` : A ? esc(sur.slice(0, 3).map(x => x[0].n).join(', ')) + (A > 3 ? '…' : '.') : ok ? `${pl(ok, 'objectif')} déjà atteint${ok > 1 ? 's' : ''}.` : 'Un pas après l’autre.'}</p></div>`;
  if (v === 's') {
    const ds = range(a, b); h += `<section class="gp"><h3>Chaque jour</h3><div class="let">${ds.map(d => `<button data-d="${d}" class="${d === t ? 'auj' : ''}" ${d > t || d < DEBUT ? 'disabled' : ''} aria-label="Ouvrir ${fmt(d, { weekday: 'long', day: 'numeric' })}">${fmt(d, { weekday: 'narrow' }).toUpperCase()}</button>`).join('')}</div>${Q.map(i => { const k = ds.filter(d => d <= t && val(S, i, d) >= cible(i, d)).length; const r = rate(i); return rang(i, !fini && r > 1 ? pl(r, 'jour') + ' manqués' : pl(k, 'jour') + (fini ? ' sur 7' : ''), k >= 7 ? 'ok' : !fini && r > 1 ? 're' : '', `<span class="b" style="gap:5px">${ds.map(d => { const x = val(S, i, d); return `<i class="${d >= t && !x ? 'q' : ''}"><u style="opacity:${x >= cible(i, d) ? 1 : .4};width:${x ? 100 : 0}%"></u></i>`; }).join('')}</span>`); }).join('')}</section>`;
    h += grp('Dans la semaine', E.map(([i, e]) => rang(i, ...val2(i, e), barre(i, e))).join(''));
  } else {
    h += grp('Dans le mois', E.filter(x => x[0].per === 'm').map(([i, e]) => rang(i, ...val2(i, e), barre(i, e))).join('')) + grp('Dans le trimestre', E.filter(x => x[0].per === 't').map(([i, e]) => rang(i, ...val2(i, e), barre(i, e))).join(''));
    h += grp('Mes habitudes ce mois-ci', L.filter(i => i.per === 'j' || i.per === 's').map(i => { const X = periodes(S, i, a, b, t), k = X.filter(x => x.ok).length; if (i.per === 'j') { const n = Math.max(1, X.length); return rang(i, X.length ? `${k} sur ${pl(X.length, 'jour')}` : '', X.length && k === X.length ? 'ok' : '', `<span class="b"><i><u style="width:${k / n * 100}%"></u></i></span>`); } const W = []; for (let w = P.s.a(a); w <= b; w = add(w, 7)) if (P.s.b(w) >= a && P.s.b(w) <= b && (w >= i.c || P.s.b(w) >= i.c)) W.push(w); return rang(i, `${pl(k, 'semaine')} sur ${W.length}`, k && k === W.length ? 'ok' : '', `<span class="b">${W.map(w => { const e = w > t ? null : etat(S, i, w, t); return `<i class="${!e ? 'q' : ''}"><u style="opacity:${e?.ok ? 1 : .4};width:${e ? Math.min(100, e.fait / e.tg * 100) : 0}%"></u></i>`; }).join('')}</span>`); }).join(''));
  }
  return `<div class="w">${h}</div>`;
}

/* ---------- Réglages ---------- */
const seul = () => navigator.standalone || matchMedia('(display-mode:standalone)').matches, peutPush = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const DEPOT = location.hostname.endsWith('.github.io') ? `https://github.com/${location.hostname.split('.')[0]}/${location.pathname.split('/')[1] || 'bujo'}` : 'https://github.com';
function vReg() {
  const ok = S.push && !S.push.lost;
  return `<div class="w"><div class="tete"><h1>Réglages</h1><button class="rd" data-go="suivi" aria-label="Fermer">${ico('x')}</button></div>
  <section class="bl"><h2>Mes objectifs</h2>${ordre(vifs()).map(i => `<button class="li ${i.fam}" data-ei="${i.id}">${ico(i.ic || i.fam)}<span><b>${esc(i.n)}</b><span class="s">${but(i)}</span></span></button>`).join('')}<button class="btn g" data-nv style="width:100%">${ico('plus')}Ajouter un objectif</button></section>
  <section class="bl"><h2>Rappels</h2>${CLAUDE ? '<p>Les rappels de l’appli installée partent deux fois par jour, à 13 h et 20 h 30. Ici, demande à Claude de te les programmer.</p>' : `<p>Deux par jour, à 13 h et 20 h 30, avec ta citation.</p><ol><li>${seul() ? 'Bujo est installé.' : 'Dans Safari : Partager, puis « Sur l’écran d’accueil ». Ouvre ensuite Bujo depuis son icône.'}</li><li>Autorise les rappels ci-dessous et copie ton code.</li><li><a href="${DEPOT}/settings/secrets/actions/new" target="_blank" rel="noopener">Ouvre cette page</a>, écris le nom <code>BUJO_PUSH</code>, colle le code, valide.</li><li><a href="${DEPOT}/actions/workflows/rappels.yml" target="_blank" rel="noopener">Lance un essai</a> avec « Run workflow ».</li></ol><button class="btn" style="width:100%" data-push ${peutPush() ? '' : 'disabled'}>${ok ? 'Autoriser à nouveau' : 'Autoriser les rappels'}</button>${ok ? '<button class="btn g" style="width:100%" data-code>Copier mon code</button>' : ''}`}</section>
  <section class="bl"><h2>Mes données</h2><p>${CLAUDE ? 'Gardées dans ton espace privé Claude.' : 'Gardées sur ce téléphone.'}</p><button class="btn g" style="width:100%" data-cpy>${CLAUDE ? 'Copier vers l’appli installée' : 'Copier mes données'}</button><button class="btn g" style="width:100%" data-coller>Coller une copie</button><button class="btn g" style="width:100%" data-ex>${reel ? 'Quitter l’exemple' : 'Voir un exemple rempli'}</button></section></div>`;
}

/* ---------- Rendu ---------- */
function render() {
  const f = document.activeElement?.id; $('#v').innerHTML = { jour: vJour, suivi: vSuivi, reg: vReg }[ui.p]();
  $('nav').innerHTML = [['jour', 'Jour'], ['suivi', 'Suivi']].map(([k, n]) => `<button data-go="${k}" id="n-${k}" ${ui.p === k || (k === 'suivi' && ui.p === 'reg') ? 'aria-current="page"' : ''}>${ico(k)}${n}</button>`).join(''); if (f && !dlg.open) document.getElementById(f)?.focus({ preventScroll: true });
}
function toast(t, a, n = 'Annuler') { und = a || null; const e = $('#toast'); e.innerHTML = `<span>${esc(t)}</span>${a ? `<button data-undo>${n}</button>` : ''}`; e.hidden = false; clearTimeout(tt); tt = setTimeout(() => e.hidden = true, a ? 5000 : 3000); }

/* ---------- Fenêtres ---------- */
const dlg = $('#dlg'), shut = () => dlg.open && dlg.close(), show = (h, c = '') => { dlg.className = c; dlg.innerHTML = h; if (!dlg.open) dlg.showModal(); dlg.scrollTop = 0; }, quand = d => d === T() ? 'aujourd’hui' : d === add(T(), -1) ? 'hier' : 'le ' + fmt(d, { day: 'numeric', month: 'long' });
function form(h, c, ok) { show(`<form class="f" novalidate>${h}</form>`, c); const f = dlg.querySelector('form'); f.onsubmit = e => { e.preventDefault(); const r = ok(new FormData(f), f); if (r) { let p = f.querySelector('.er'); if (!p) { p = document.createElement('p'); p.className = 'er'; p.setAttribute('role', 'alert'); f.append(p); } p.textContent = r; return; } save(); shut(); render(); }; return f; }
function eNombre(it) {
  const d = ui.d, v = val(S, it, d), fin = n => { const av = v, back = defaire(); poser(it, d, n); shut(); render(); if (n > av) fini(it, d, av, back); };
  const f = form(`<div><h2>${esc(it.qn || it.n)}</h2><p class="s">${cap(quand(d))}${it.per === 's' ? `, ${un(it, etat(S, it, P.s.a(d), d).fait)} cette semaine` : ''}</p></div><div class="vals">${(it.qk || [1, 2, 3, 4, 5]).map(q => `<button type="button" data-q="${q}" aria-pressed="${q === v}">${nf(q)}</button>`).join('')}</div><div class="sai"><input type="number" id="fv" name="v" inputmode="decimal" step="any" min="0" value="${v || ''}" placeholder="Autre" aria-label="Autre valeur${it.u ? ' en ' + esc(it.u) : ''}"><button class="btn">Valider</button></div>${v ? '<button type="button" class="lk" data-q="0">Effacer</button>' : ''}`, it.fam, F => { const n = +String(F.get('v')).replace(',', '.'); if (!(n >= 0)) return 'Entre un nombre.'; fin(n); });
  f.onclick = e => { const b = e.target.closest('[data-q]'); if (b) fin(+b.dataset.q); };
}
function eDetail(it) {
  const d = ui.d, f = form(`<div><h2>${esc(it.n)}</h2><p class="s">${cap(quand(d))}</p></div>${it.multi ? `<div class="nbr"><button type="button" data-n="-1" aria-label="Retirer un">${ico('moins')}</button><output>${val(S, it, d) || 1}</output><button type="button" data-n="1" aria-label="Ajouter un">${ico('plus')}</button></div>` : ''}${it.q ? `<label for="fn">${esc(it.q)}<textarea id="fn" name="n" maxlength="400">${esc(S.days[d]?.n?.[it.id])}</textarea></label>` : ''}<button class="btn">Enregistrer</button><button type="button" class="lk" data-nul>Pas fait finalement</button>`, it.fam, F => { poser(it, d, it.multi ? +f.querySelector('output').textContent : 1); const m = (F.get('n') || '').trim(), j = jour(d); if (m) (j.n ??= {})[it.id] = m; else if (j.n) delete j.n[it.id]; });
  f.onclick = e => { const b = e.target.closest('button'); if (b?.dataset.n) { const o = f.querySelector('output'); o.textContent = Math.max(1, +o.textContent + +b.dataset.n); } if (b && 'nul' in b.dataset) { poser(it, d, 0); shut(); render(); } };
}
/* Missions : la liste se prépare à l’avance, puis se coche */
function eMissions() {
  const d = ui.d, it = S.items.find(i => i.k === 'liste'), m = P.m.a(d), L = S.mis.filter(x => !x.f || P.m.a(x.f) === m), e = etat(S, it, m, d);
  const f = form(`<div><h2>Mes missions de ${fmt(d, { month: 'long' })}</h2><p class="s">${e.fait} menée${e.fait > 1 ? 's' : ''} sur ${e.tg} au moins. Coche celles que tu as menées ${quand(d)}.</p></div><div>${L.map(x => `<div class="li"><button type="button" class="p ${x.f ? 'y' : ''}" style="width:44px;height:44px;border:0;background:none" data-mi="${x.id}" aria-pressed="${!!x.f}" aria-label="${esc(x.t)}"><span class="p ${x.f ? 'y' : ''}">${x.f ? ico('ok').replace('class="i"', 'class="i" style="width:16px;height:16px;stroke-width:3;color:inherit"') : ''}</span></button><span><b>${esc(x.t)}</b>${x.f ? `<span class="s">Le ${fmt(x.f, { day: 'numeric', month: 'long' })}</span>` : ''}</span><button type="button" class="rd" data-ms="${x.id}" aria-label="Supprimer ${esc(x.t)}">${ico('x')}</button></div>`).join('') || '<p class="s">Ajoute les missions fixées lors de ton dernier bilatéral.</p>'}</div><div class="sai"><input type="text" id="fm" name="t" maxlength="120" style="text-align:left;font-size:16px" placeholder="Nouvelle mission" aria-label="Nouvelle mission"><button class="btn">Ajouter</button></div><button type="button" class="btn g" data-x>Terminer</button>`, 'travail', () => 0);
  f.onsubmit = ev => { ev.preventDefault(); const t = $('#fm').value.trim(); if (!t) return $('#fm').focus(); S.mis.push({ id: uid(), t, c: d, f: null }); save(); render(); eMissions(); $('#fm').focus(); };
  f.onclick = ev => { const b = ev.target.closest('button'); if (!b) return; if (b.dataset.mi) { const x = S.mis.find(y => y.id === b.dataset.mi); x.f = x.f ? null : d; save(); render(); eMissions(); } if (b.dataset.ms) { const back = defaire(); S.mis = S.mis.filter(y => y.id !== b.dataset.ms); save(); render(); eMissions(); toast('Mission supprimée', () => { back(); shut(); }); } };
}
function gains(m) { const M = Object.keys(S.fin).sort(), f = S.fin[m], p = S.fin[M[M.indexOf(m) - 1]]; if (!f?.tot || !p?.tot) return ''; const r = f.tot - p.tot - (f.ver || 0), x = Math.round(Math.abs(r) / p.tot * 1000) / 10; return `${r >= 0 ? 'Tes placements ont gagné' : 'Tes placements ont perdu'} ${eur(Math.abs(r))} depuis le point précédent, soit ${r >= 0 ? '+' : '−'}${nf(x)}\u00a0%.`; }
function ePlacements() {
  const d = ui.d, it = S.items.find(i => i.sp === 'fin'), m = d.slice(0, 7), x = S.fin[m] || {}, p = Object.keys(S.fin).filter(k => k < m).sort().pop();
  const f = form(`<div><h2>Mes placements</h2><p class="s">${p ? `Au dernier point : ${eur(S.fin[p].tot)}.` : 'Ce premier point servira de référence.'} Visible par toi seul.</p></div><label for="ft">Total aujourd’hui (€)<input type="number" id="ft" name="t" inputmode="decimal" step="any" min="0" value="${x.tot ?? ''}"></label><label for="fw">Versé depuis le dernier point (€)<input type="number" id="fw" name="w" inputmode="decimal" step="any" value="${x.ver || ''}" placeholder="0"></label><label for="fn">Ce que je veux améliorer<textarea id="fn" name="n" maxlength="400">${esc(S.days[d]?.n?.[it.id])}</textarea></label><button class="btn">Enregistrer</button>${val(S, it, d) ? '<button type="button" class="lk" data-nul>Effacer ce point</button>' : ''}`, 'travail', F => { const t = F.get('t'); if (t !== '' && !(+t >= 0)) return 'Entre un montant.'; if (t !== '') S.fin[m] = { tot: +t, ver: +F.get('w') || 0, d }; poser(it, d, 1); const n = F.get('n').trim(), j = jour(d); if (n) (j.n ??= {})[it.id] = n; else if (j.n) delete j.n[it.id]; const g = gains(m); setTimeout(() => toast(g || 'Point enregistré'), 50); });
  f.onclick = e => { if (e.target.closest('[data-nul]')) { delete S.fin[m]; poser(it, d, 0); shut(); render(); } };
}
/* Historique d'un objectif : ce qui a été fait, face à l'objectif */
function eHisto(it) {
  const t = T(), L = [], num = it.k === 'num'; if (it.per === 'j' && num) for (const d of range(add(t, -9), t)) { if (d >= it.c) L.push({ x: D(d).getDate(), v: val(S, it, d), tg: cible(it, d) }); }
  else { const p = it.per === 'j' ? 's' : it.per; for (let i = -7; i <= 0; i++) { const a = P[p].mv(P[p].a(t), i), b = P[p].b(a), e = b < t ? b : t; if (b < it.c) continue; const ds = it.per === 'j' ? range(a > it.c ? a : it.c, e) : null; L.push({ x: p === 's' ? fmt(a, { day: 'numeric', month: 'numeric' }) : fmt(a, { month: 'short' }).slice(0, 4), v: ds ? ds.filter(d => val(S, it, d) >= cible(it, d)).length : somme(S, it, a, e), tg: ds ? 7 : cible(it, a) }); } }
  const mx = Math.max(1, ...L.map(x => Math.max(x.v, x.tg))), tg = L[L.length - 1]?.tg, N = Object.keys(S.days).filter(d => S.days[d].n?.[it.id]).sort().reverse().slice(0, 6), mi = it.k === 'liste' ? S.mis.filter(x => x.f).sort((x, y) => y.f.localeCompare(x.f)).slice(0, 12).map(x => [x.f, x.t]) : N.map(d => [d, S.days[d].n[it.id]]), g = it.sp === 'fin' ? gains(Object.keys(S.fin).sort().pop()) : '';
  show(`<div class="f"><div><h2>${esc(it.n)}</h2><p class="s">${but(it)}</p></div>${g ? `<p>${g}</p>` : ''}<div><div class="hi">${L.map(x => `<span class="${it.op === 'max' ? (x.v > x.tg ? 'x' : 'y') : x.v >= x.tg ? 'y' : ''}">${x.v ? `<u>${nf(x.v)}</u>` : ''}<i style="height:${x.v / mx * 100}px"></i></span>`).join('')}<hr style="bottom:${tg / mx * 100}px"></div><div class="mo" style="margin:6px 0 0">${L.map(x => `<span>${x.x}</span>`).join('')}</div></div>${mi.length ? `<div>${mi.map(([d, x]) => `<div class="li"><span><b>${esc(x)}</b><span class="s">${cap(fmt(d, { day: 'numeric', month: 'long' }))}</span></span></div>`).join('')}</div>` : ''}<button class="btn" data-x>Fermer</button><button class="lk" data-ei="${it.id}">Modifier cet objectif</button></div>`, it.fam);
}
const rad = (n, o, v) => `<div class="op">${o.map(([a, t]) => `<label><input type="radio" name="${n}" value="${a}" ${a === v ? 'checked' : ''}><span>${t}</span></label>`).join('')}</div>`;
function eItem(id) {
  const it = IT(id), v = it || { n: '', fam: ui.f, k: 'check', per: 's', op: 'min', u: '' }, a0 = it ? P[it.per].a(T()) : T(), tg = it ? cible(it, a0) : 1, fixe = v.sp || v.k === 'liste';
  const f = form(`<h2>${it ? 'Modifier l’objectif' : 'Nouvel objectif'}</h2><label for="fn">Nom<input type="text" id="fn" name="n" maxlength="60" value="${esc(v.n)}"></label>${it ? '' : `<fieldset><legend>Famille</legend>${rad('f', FAM, v.fam)}</fieldset><fieldset><legend>Je note</legend>${rad('k', [['check', 'Fait ou pas fait'], ['num', 'Un nombre']], 'check')}</fieldset>`}${v.sp ? '' : `<label for="ft"><span id="lt">${v.op === 'max' ? 'Maximum' : 'Minimum'}</span><input type="number" id="ft" name="t" inputmode="decimal" step="any" min="0" value="${tg}"></label>`}${it ? '' : '<label for="fu" id="lu" hidden>Unité<input type="text" id="fu" name="u" maxlength="10" placeholder="km, min, pages"></label>'}${fixe ? '' : `<fieldset><legend>Fréquence</legend>${rad('p', [['j', 'Jour'], ['s', 'Semaine'], ['m', 'Mois'], ['t', 'Trimestre']], v.per)}</fieldset>`}<button class="btn">Enregistrer</button>${it ? '<button type="button" class="lk" data-del>Ne plus suivre cet objectif</button>' : ''}`, v.fam, F => {
    const n = F.get('n').trim(), t = v.sp ? tg : +String(F.get('t')).replace(',', '.'); if (!n) return 'Donne un nom à ton objectif.'; if (!(t > 0)) return 'Entre un nombre supérieur à zéro.';
    if (!it) { const k = F.get('k'), per = F.get('p'); S.items.push({ id: uid(), n, fam: F.get('f'), k, u: k === 'num' ? F.get('u').trim() : '', per, op: 'min', tg: [[T(), t]], ch: k === 'num' && per !== 'j' ? Math.max(1, Math.round(t / 3)) : 1, qk: k === 'num' ? [.5, 1, 1.5, 2, 3].map(x => Math.max(1, Math.round(t * x / (per === 'j' ? 1 : 3)))).filter((x, i, l) => l.indexOf(x) === i) : null, c: T() }); ui.f = F.get('f'); return; }
    it.n = n; const per = F.get('p') || it.per; if (per !== it.per) { it.per = per; it.tg = [[it.c, t]]; } else if (t !== tg) it.tg = it.tg.filter(y => y[0] < a0).concat([[a0, t]]);
  });
  f.onchange = () => { const l = $('#lu'); if (l) l.hidden = new FormData(f).get('k') !== 'num'; }; const b = f.querySelector('[data-del]'); if (b) b.onclick = () => { const back = defaire(); if (Object.values(S.days).some(d => d.v?.[id]) || it.k === 'liste') it.arch = T(); else S.items = S.items.filter(x => x !== it); save(); shut(); render(); toast('Objectif retiré', back); };
}

/* ---------- Rappels, copie, exemple ---------- */
const b64 = u => btoa(String.fromCharCode(...new Uint8Array(u))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
async function pushOn() {
  if (!peutPush()) return toast('Ouvre Bujo depuis son icône pour autoriser les rappels.');
  try { if (await Notification.requestPermission() !== 'granted') return toast('Refusé. Réglages de l’iPhone, Notifications, Bujo pour changer.'); const reg = await navigator.serviceWorker.ready, old = await reg.pushManager.getSubscription(); if (old) await old.unsubscribe(); const k = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign']), raw = await crypto.subtle.exportKey('raw', k.publicKey), jwk = await crypto.subtle.exportKey('jwk', k.privateKey), sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: new Uint8Array(raw) }); S.push = { end: sub.endpoint, code: btoa(JSON.stringify({ s: sub.toJSON(), p: b64(raw), k: jwk.d })) }; save(); render(); toast('Autorisé. Copie maintenant ton code.'); } catch (e) { toast('Activation impossible : ' + (e.message || e)); }
}
async function verifPush() { if (!S.push || !peutPush()) return; try { const s = await (await navigator.serviceWorker.ready).pushManager.getSubscription(), l = !s || s.endpoint !== S.push.end || Notification.permission !== 'granted'; if (!!S.push.lost !== l) { S.push.lost = l; save(); render(); } } catch { } }
const copier = (t, m) => (navigator.clipboard?.writeText(t) || Promise.reject()).then(() => toast(m), () => { show(`<div class="f"><h2>Copie manuelle</h2><textarea readonly rows="6">${esc(t)}</textarea><button class="btn" data-x>Fermer</button></div>`); dlg.querySelector('textarea').select(); });
function eColler() {
  const ap = t => { try { const o = reprise(JSON.parse(t)); if (!o || !Array.isArray(o.items) || !o.items.length || typeof o.days !== 'object') throw 0; const back = defaire(); reel = null; S = { ...o, push: S.push }; save(); shut(); ui.p = 'jour'; ui.d = T(); render(); toast('Tes données sont en place', back); } catch { toast('Ce contenu n’est pas une copie de Bujo.'); } };
  form('<h2>Coller une copie</h2><p>Elle remplacera ce que contient Bujo ici.</p><button type="button" class="btn" id="cp">Coller</button><label for="rt">Ou colle le texte dans ce champ<textarea id="rt" name="t" rows="3"></textarea></label><button class="btn g">Utiliser ce texte</button>', '', () => 0).onsubmit = e => { e.preventDefault(); ap($('#rt').value); };
  $('#cp').onclick = () => navigator.clipboard?.readText ? navigator.clipboard.readText().then(ap, () => { $('#rt').focus(); toast('Colle le texte dans le champ.'); }) : $('#rt').focus();
}
const MODELE = [['Marcher', 'corps', 'j', 30, { k: 'num', u: 'min', ic: 'marche', qk: [15, 30, 45, 60, 90] }], ['Courir', 'corps', 's', 15, { k: 'num', u: 'km', ic: 'courir', ch: 5, qk: [3, 5, 8, 10, 15] }], ['Lire', 'esprit', 'j', 1, { ic: 'livre' }], ['Avancer sur mon projet', 'travail', 's', 2, { ic: 'drapeau' }], ['Appeler un ami', 'relations', 's', 1, { ic: 'tel', q: 'Qui ?' }]].map(([n, fam, per, v, x], i) => ({ id: 'm' + i, n, fam, per, v, k: 'check', op: 'min', ...x }));
const poserListe = L => L.map(({ v, ...x }) => ({ ...x, c: DEBUT, tg: [[DEBUT, v]] }));
function exemple() {
  const t = T(), y = t.slice(0, 4), deb = add(t, -150), X = { ...BASE(), items: (S.items.length ? cl(vifs()) : poserListe(MODELE)).map(i => ({ ...i, c: deb, tg: [[deb, cible(i, t)]] })) }; let g = 7; const al = () => (g = g * 16807 % 2147483647) / 2147483647;
  range(deb, t).forEach((d, n, A) => { const f = .55 + .35 * n / A.length, v = {}; for (const i of X.items) { if (i.k === 'liste') { if (D(d).getDate() % 8 === 3) X.mis.push({ id: 'x' + n, t: ['Note de positionnement', 'Revue de l’offre', 'Plan d’action commercial', 'Point financement'][X.mis.length % 4], f: d }); continue; } const tg = cible(i, d), j = { j: 1, s: 7, m: 30, t: 90 }[i.per], se = tg / (i.ch || 1), p = i.per === 'j' ? f + .1 : Math.min(.95, se / j * (i.op === 'max' ? .7 : 1.05)); if (al() < p) v[i.id] = i.k === 'num' ? Math.round(tg / (i.per === 'j' ? 1 : 3) * (.7 + al() * .7)) : 1; } X.days[d] = { v }; }); delete X.days[t]; return X;
}
function basculer() { if (reel) { S = reel; reel = null; } else { const x = exemple(); reel = S; S = x; } ui.p = reel ? 'suivi' : 'jour'; ui.v = 's'; ui.k = P.s.a(T()); ui.d = T(); render(); scrollTo(0, 0); }

/* ---------- Actions ---------- */
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (e.target === dlg) return shut(); if (!b) return; const d = b.dataset, a = k => k in d;
  if (a('x')) return shut(); if (d.go) { ui.p = d.go; if (d.go === 'jour') ui.d = T(); render(); return scrollTo(0, 0); } if (a('reg')) { ui.p = 'reg'; render(); return scrollTo(0, 0); }
  if (d.c) return toucher(d.c); if (d.f) { ui.f = d.f; return render(); } if (d.d) { ui.d = d.d; if (ui.p !== 'jour') { ui.p = 'jour'; scrollTo(0, 0); } return render(); }
  if (d.v) { ui.v = d.v; ui.k = P[d.v].a(T()); return render(); } if (d.mv) { ui.k = P[ui.v].mv(ui.k, +d.mv); return render(); } if (d.h) return eHisto(IT(d.h)); if (d.ei) return eItem(d.ei); if (a('nv')) return eItem();
  if (a('undo')) { const f = und; und = null; $('#toast').hidden = true; return f?.(); } if (a('push')) return pushOn(); if (a('code')) return copier(S.push.code, 'Code copié, il est personnel'); if (a('coller')) return eColler(); if (a('ex')) return basculer(); if (a('modele')) { S.items = poserListe(MODELE); save(); return render(); }
  if (a('cpy')) return copier(JSON.stringify({ ...S, push: null, ancien: undefined }), CLAUDE ? 'Copié. Dans l’appli installée, touche « Coller ma copie ».' : 'Copie prête à coller');
});
document.addEventListener('input', e => { if (e.target.id === 'nt') { const j = jour(ui.d); j.note = e.target.value; if (!j.note.trim()) delete j.note; save(); } });
/* Glisser d'une famille à l'autre */
let x0 = null, y0; document.addEventListener('touchstart', e => { x0 = e.target.closest('#gr') ? e.touches[0].clientX : null; y0 = e.touches[0].clientY; }, { passive: true });
document.addEventListener('touchend', e => { if (x0 == null) return; const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0; x0 = null; if (Math.abs(dx) < 60 || Math.abs(dy) > 50) return; const i = FAM.findIndex(f => f[0] === ui.f) + (dx < 0 ? 1 : -1); if (FAM[i]) { ui.f = FAM[i][0]; render(); } }, { passive: true });
setInterval(() => { const t = T(); if (t === hier) return; if (ui.d === hier) ui.d = t; if (ui.k === P[ui.v].a(hier)) ui.k = P[ui.v].a(t); hier = t; if (!dlg.open && document.activeElement?.id !== 'nt') render(); }, 5000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) verifPush(); }); matchMedia('(prefers-color-scheme:dark)').addEventListener('change', () => !dlg.open && render());
(async () => {
  try { idb = await openDb(); const s = reprise(await rd()); if (s) S = s; } catch { idb = null; try { const s = reprise(JSON.parse(localStorage.getItem('bujo'))); if (s) S = s; } catch { } }
  if (!S.items.length && self.BUJO_PERSO) { S.items = poserListe(self.BUJO_PERSO); S.aj = DERNIER; }
  render(); depuisNuage(); try { navigator.storage?.persist?.().catch(() => { }); } catch { } if (!CLAUDE && 'serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').then(verifPush).catch(() => { });
})();
}
