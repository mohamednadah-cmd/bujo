/* Bujo : moteur commun à l'application et aux notifications (aucune donnée personnelle ici). */
(function (g) {
  'use strict';
  /* ---------- Dates (toujours en heure locale, au format AAAA-MM-JJ) ---------- */
  const p2 = n => String(n).padStart(2, '0');
  const iso = d => d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate());
  const D = s => { const [a, b, c] = s.split('-').map(Number); return new Date(a, (b || 1) - 1, c || 1, 12); };
  const add = (s, n) => { const d = D(s); d.setDate(d.getDate() + n); return iso(d); };
  const wd = s => (D(s).getDay() + 6) % 7;
  const nb = (a, b) => Math.round((D(b) - D(a)) / 864e5);
  const range = (a, b) => { const r = []; for (let d = a; d <= b && r.length < 4000; d = add(d, 1)) r.push(d); return r; };
  const mois = (a, n) => { const d = D(a.slice(0, 8) + '01'); d.setMonth(d.getMonth() + n); return iso(d); };

  /* Jours fériés français */
  const FER = {};
  function feries(y) {
    if (FER[y]) return FER[y];
    const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), h = (19 * a + b - d - Math.floor((b - f + 1) / 3) + 15) % 30,
      i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451), n = h + l - 7 * m + 114;
    const pq = y + '-' + p2(Math.floor(n / 31)) + '-' + p2(n % 31 + 1);
    return FER[y] = new Set(['-01-01', '-05-01', '-05-08', '-07-14', '-08-15', '-11-01', '-11-11', '-12-25'].map(x => y + x).concat(add(pq, 1), add(pq, 39), add(pq, 50)));
  }
  const ouvre = d => wd(d) < 5 && !feries(+d.slice(0, 4)).has(d);

  /* ---------- Périodes : j jour, s semaine, m mois, b deux mois, a année. Une période est repérée par son premier jour. ---------- */
  const P = {
    j: { a: d => d, b: a => a, mv: (a, n) => add(a, n) },
    s: { a: d => add(d, -wd(d)), b: a => add(a, 6), mv: (a, n) => add(a, 7 * n) },
    m: { a: d => d.slice(0, 8) + '01', b: a => add(mois(a, 1), -1), mv: (a, n) => mois(a, n) },
    b: { a: d => { const m = +d.slice(5, 7); return d.slice(0, 5) + p2(m % 2 ? m : m - 1) + '-01'; }, b: a => add(mois(a, 2), -1), mv: (a, n) => mois(a, 2 * n) },
    a: { a: d => d.slice(0, 4) + '-01-01', b: a => a.slice(0, 4) + '-12-31', mv: (a, n) => (+a.slice(0, 4) + n) + '-01-01' }
  };

  /* ---------- Lecture des valeurs ---------- */
  const vit = (it, d) => it.c <= d && !(it.arch && it.arch <= d);
  function cible(it, a) { let v = it.tg[0][1]; for (const [d, x] of it.tg) if (d <= a) v = x; return v; }
  function val(S, it, d) {
    if (it.sp === 'fin') { const f = S.fin && S.fin[d.slice(0, 7)]; return f && f.d === d ? 1 : 0; }
    const j = S.days[d]; if (!j) return 0;
    if (it.sp === 'tt') return j.ctx === 't' ? 1 : 0;
    return j.v && +j.v[it.id] || 0;
  }
  const somme = (S, it, a, b) => { let n = 0; for (let d = a; d <= b; d = add(d, 1)) n += val(S, it, d); return Math.round(n * 100) / 100; };
  /* Objectif quotidien attendu ce jour-là ? (les jours ouvrés excluent fériés et congés) */
  function du(S, it, d) {
    if (it.per !== 'j' || !vit(it, d)) return false;
    const j = S.days[d];
    if (it.days === 'o') return ouvre(d) && !(j && j.ctx === 'c');
    return !it.days || it.days.includes(wd(d));
  }
  const ok = (S, it, d) => val(S, it, d) >= cible(it, d);
  const pas = it => it.ch || 1;
  /* Ce qu'il faudrait avoir fait en fin de journée d pour rester dans le rythme */
  function attendu(it, a, d, avecJour) {
    const deb = it.c > a ? it.c : a, tot = nb(a, P[it.per].b(a)) + 1, el = nb(deb, d) + (avecJour ? 1 : 0);
    return Math.max(0, Math.round(cible(it, a) / pas(it) * el / tot + 1e-9)) * pas(it);
  }

  /* ---------- État d'un objectif vu depuis le jour d ---------- */
  function etat(S, it, d) {
    const per = it.per, a = P[per].a(d), b = P[per].b(a), tg = cible(it, a), v = val(S, it, d);
    if (per === 'j') return { a, b, tg, fait: v, r: Math.min(1, v / tg), st: v > tg && it.k === 'num' ? 'bonus' : v >= tg ? 'ok' : 'cours', reste: Math.max(0, tg - v), jours: 1 };
    const fait = somme(S, it, a, d), jours = nb(d, b) + (v > 0 ? 0 : 1), reste = Math.max(0, Math.round((tg - fait) * 100) / 100);
    let st;
    if (it.op === 'max') st = fait > tg ? 'trop' : fait === tg ? 'plafond' : fait >= .75 * tg ? 'attention' : 'cours';
    else if (fait >= tg) st = fait > tg ? 'bonus' : 'ok';
    else if (it.c > a) st = 'amorce';
    else if (Math.ceil(reste / pas(it)) > jours) st = 'court';
    else if (somme(S, it, a, add(d, -1)) + (v > 0 ? v : 0) < attendu(it, a, d, false)) st = 'retard';
    else st = 'cours';
    return { a, b, tg, fait, r: it.op === 'max' ? (fait <= tg ? 1 : Math.max(0, 1 - (fait - tg) / tg)) : Math.min(1, fait / tg), st, reste, jours, trop: Math.max(0, Math.round((fait - tg) * 100) / 100) };
  }

  /* ---------- Programme du jour : ce qui doit être fait aujourd'hui pour tenir chaque fréquence ---------- */
  function programme(S, d) {
    const faire = [], idees = [], loin = (S.days[d] || {}).ctx === 'd';
    for (const it of S.items) {
      if (!vit(it, d) || it.op === 'max' || it.sp === 'tt') continue;
      if (loin && !it.dep) continue;
      if (it.per === 'j') { if (du(S, it, d)) faire.push({ it, crit: true }); continue; }
      const a = P[it.per].a(d), b = P[it.per].b(a), tg = cible(it, a), avant = d > a ? somme(S, it, a, add(d, -1)) : 0;
      if (avant >= tg) continue;
      const seances = Math.ceil((tg - avant) / pas(it)), jours = nb(d, b) + 1, plein = it.c <= a, n = tg / pas(it);
      const crit = plein && seances >= jours;
      if (crit) faire.push({ it, crit: true });
      else if (it.per === 's' && n >= 2 && avant < attendu(it, a, d, true)) faire.push({ it, crit: false });
      else if (it.apres ? +d.slice(8) >= it.apres : it.pd ? it.pd.includes(wd(d)) : avant < attendu(it, a, d, true)) idees.push({ it, u: seances / jours });
    }
    idees.sort((x, y) => y.u - x.u);
    return { faire, idees: idees.slice(0, 3) };
  }
  const coche = (S, it, d) => it.per === 'j' ? ok(S, it, d) : val(S, it, d) > 0;
  function journee(S, d) {
    const { faire } = programme(S, d), k = faire.filter(x => coche(S, x.it, d)).length;
    return { n: faire.length, k, r: faire.length ? k / faire.length : null };
  }

  /* ---------- Séries et jokers : un dépassement gagne un joker (2 au plus), un joker protège une série manquée ---------- */
  function serie(S, it, auj) {
    let n = 0, jok = 0, best = 0, per = it.per, a = P[per].a(it.c); if (a < it.c) a = P[per].mv(a, 1);
    const fin = it.arch && it.arch < auj ? it.arch : auj; let suite = 0;
    for (let i = 0; a <= fin && i < 4000; i++, a = P[per].mv(a, 1)) {
      const b = P[per].b(a);
      if (per === 'j') {
        if (!du(S, it, a)) continue;
        if (ok(S, it, a)) { n++; if (++suite % 7 === 0) jok = Math.min(2, jok + 1); }
        else if (a < auj) { suite = 0; if (jok) jok--; else n = 0; }
      } else {
        const f = somme(S, it, a, b < auj ? b : auj), tg = cible(it, a), fini = b < auj;
        if (it.op === 'max') { if (f > tg) n = 0; else if (fini) n++; }
        else if (f >= tg) { n++; if (fini && f > tg) jok = Math.min(2, jok + 1); }
        else if (fini) { if (jok) jok--; else n = 0; }
      }
      if (n > best) best = n;
    }
    return { n, jok, best };
  }
  /* Série de journées : une journée compte dès que la moitié du programme est faite */
  function serieJours(S, auj) {
    const deb = Object.keys(S.days).filter(d => S.days[d].v || S.days[d].ctx).sort()[0]; let n = 0, jok = 0, suite = 0, best = 0;
    if (!deb) return { n, jok, best };
    for (let d = deb; d <= auj; d = add(d, 1)) {
      const { r } = journee(S, d);
      if (r == null) continue;
      if (r >= .5) { n++; if (++suite % 7 === 0) jok = Math.min(2, jok + 1); }
      else if (d < auj) { suite = 0; if (jok) jok--; else n = 0; }
      if (n > best) best = n;
    }
    return { n, jok, best };
  }

  /* ---------- Résultats sur une plage de dates ---------- */
  function periodes(S, it, A, B, auj) {
    const per = it.per, L = []; if (it.c > B) return L;
    const deb = A > it.c ? A : it.c;
    for (let a = P[per].a(deb), i = 0; a <= B && i < 4000; i++, a = P[per].mv(a, 1)) {
      const b = P[per].b(a); if (it.arch && it.arch <= a) break; if (a > auj) break;
      if (per === 'j') {
        if (a < deb || !du(S, it, a)) continue;
        const v = val(S, it, a), tg = cible(it, a); if (a === auj && v < tg) continue;
        L.push({ a, b, fait: v, tg, fini: a < auj, ok: v >= tg, r: Math.min(1, v / tg) }); continue;
      }
      const cours = b >= auj; if (b > B && !(cours && auj <= B)) continue;
      const f = somme(S, it, a, cours ? auj : b), tg = cible(it, a), part = it.c > a; let r, bon;
      if (it.op === 'max') { bon = f <= tg; r = bon ? 1 : Math.max(0, 1 - (f - tg) / tg); }
      else { bon = f >= tg; if (bon) r = 1; else if (part) r = null; else if (cours) { const x = attendu(it, a, auj, false); r = x > 0 ? Math.min(1, f / x) : null; } else r = f / tg; }
      L.push({ a, b, fait: f, tg, fini: !cours, part, ok: bon, r });
    }
    return L;
  }
  const moy = l => l.length ? l.reduce((x, y) => x + y, 0) / l.length : null;
  function bilan(S, A, B, auj) {
    const items = {}, doms = {};
    for (const it of S.items) {
      const L = periodes(S, it, A, B, auj), n = L.filter(x => x.r != null), jugees = L.filter(x => x.ok || (x.fini && !x.part));
      if (!L.length) continue;
      items[it.id] = { it, L, r: moy(n.map(x => x.r)), tot: jugees.length, ok: jugees.filter(x => x.ok).length, fait: somme(S, it, A > it.c ? A : it.c, B < auj ? B : auj) };
      if (items[it.id].r != null) (doms[it.dom] = doms[it.dom] || []).push(items[it.id].r);
    }
    const dom = Object.fromEntries(Object.entries(doms).map(([k, l]) => [k, moy(l)]));
    return { items, dom, r: moy(Object.values(items).filter(x => x.r != null).map(x => x.r)) };
  }

  /* ---------- Altitude de l'année : l'Everest se gagne en douze mois ---------- */
  const SOMMETS = [['Puy de Dôme', 1465], ['Mont Ventoux', 1910], ['Canigou', 2784], ['Toubkal', 4167], ['Mont Blanc', 4806], ['Kilimandjaro', 5895], ['Aconcagua', 6961], ['Everest', 8849]];
  let cum = 0; const ETAPES = SOMMETS.map(([n, h]) => ({ n, h, cum: cum += h }));
  const PRIME = { s: 25, m: 60, b: 100 };
  function altitude(S, auj) {
    const y = auj.slice(0, 4), A = y + '-01-01'; let m = 0;
    for (const d in S.days) if (d >= A && d <= auj) for (const it of S.items) if (it.op !== 'max' && (it.per === 'j' ? ok(S, it, d) : val(S, it, d) > 0)) m += 10;
    for (const f in S.fin || {}) if (S.fin[f].d >= A && S.fin[f].d <= auj && !S.days[S.fin[f].d]) m += 10;
    for (const it of S.items) if (it.per !== 'j') for (const x of periodes(S, it, A, auj, auj)) if (x.ok && (it.op !== 'max' || (x.fini && !x.part))) m += PRIME[it.per];
    return m;
  }

  /* ---------- Objectif mal calibré ? 3 périodes manquées : on propose de baisser. 4 dépassées : de monter. ---------- */
  function conseil(S, it, auj) {
    if (it.per === 'j' || it.per === 'b') return null;
    const a0 = P[it.per].a(auj), L = periodes(S, it, P[it.per].mv(a0, -4), add(a0, -1), auj).filter(x => x.fini && !x.part && x.a >= it.tg[it.tg.length - 1][0]);
    const tg = cible(it, a0), c = pas(it), l3 = L.slice(-3), l4 = L.slice(-4);
    if (it.op === 'max') return l3.length === 3 && l3.every(x => x.fait < tg) && tg > 1 ? { sens: 'baisser', v: Math.max(1, Math.max(...l3.map(x => x.fait))), n: 3 } : null;
    if (l3.length === 3 && l3.every(x => !x.ok)) { const v = Math.max(c, Math.round(moy(l3.map(x => x.fait)) / c) * c); return v < tg ? { sens: 'alleger', v, n: 3 } : null; }
    if (l4.length === 4 && l4.every(x => x.fait >= tg + c)) { const v = tg + c; return it.k === 'num' || v <= (it.per === 's' ? 7 : 31) ? { sens: 'monter', v, n: 4 } : null; }
    return null;
  }

  /* ---------- Phrase du jour ---------- */
  const citation = d => { const C = g.BUJO_CITATIONS || []; if (!C.length) return null; const n = nb('2026-12-01', d) % C.length; return C[(n + C.length) % C.length]; };

  /* ---------- Texte des notifications, composé sur le téléphone ---------- */
  const fr = n => String(Math.round(n * 100) / 100).replace('.', ',');
  const quoi = (S, it, d) => { if (it.per === 'j') return it.n; const e = etat(S, it, d); return it.k === 'num' ? `${it.n} (${fr(e.reste)} ${it.u || ''} à faire)`.replace(' )', ')') : it.n; };
  const liste = l => l.length > 3 ? l.slice(0, 3).join(', ') + ` et ${l.length - 3} autre${l.length > 4 ? 's' : ''}` : l.join(', ');
  function message(S, now) {
    const d = iso(now), h = now.getHours();
    if (h < 11) { const c = citation(d); return c ? { t: c[2], b: `« ${c[0]} » ${c[1]}`, n: null } : { t: 'Bujo', b: 'Bonne journée.', n: null }; }
    if (!S.items || !S.items.length) return { t: 'Bujo', b: "Ajoute tes objectifs pour recevoir tes rappels.", n: 0, calme: true };
    const p = programme(S, d), rap = p.faire.filter(x => x.it.push !== false), reste = rap.filter(x => !coche(S, x.it, d)), fait = rap.length - reste.length;
    const ide = p.idees.filter(x => x.it.push !== false && !coche(S, x.it, d))[0];
    if (h >= 21) {
      const dur = reste.filter(x => x.crit);
      if (!dur.length) return { t: 'Ta journée est tenue', b: S.days[d] && S.days[d].note ? 'Repose-toi bien.' : 'Un mot sur ta journée avant de dormir ?', n: reste.length, calme: true };
      const m = 1440 - h * 60 - now.getMinutes(), t = m > 60 ? Math.floor(m / 60) + ' h' + (m % 60 ? ' ' + p2(m % 60) : '') : m + ' min';
      const top = dur.map(x => [serie(S, x.it, d), x.it]).sort((x, y) => y[0].n - x[0].n)[0];
      return { t: `Plus que ${t} avant minuit`, b: `Il reste : ${liste(dur.map(x => x.it.n))}.` + (top[0].n > 2 ? ` Série de ${top[0].n} en jeu sur « ${top[1].n} »${top[0].jok ? ', un joker la protège' : ''}.` : ''), n: dur.length };
    }
    if (h >= 17 && wd(d) === 6) { const b = bilan(S, P.s.a(d), d, d); return { t: b.r == null ? 'Le point de la semaine' : `Ta semaine : ${Math.round(b.r * 100)} %`, b: 'Deux minutes pour faire le point et choisir ton cap de la semaine prochaine.' + (reste.length ? ` Encore possible aujourd'hui : ${liste(reste.map(x => x.it.n))}.` : ''), n: reste.length }; }
    if (!reste.length) return { t: 'Programme du jour bouclé', b: ide ? `Belle occasion : ${ide.it.n}.` : 'Profite de ta soirée.', n: 0, calme: !ide };
    return { t: fait ? `${fait} sur ${rap.length}, continue` : `${rap.length} étape${rap.length > 1 ? 's' : ''} aujourd'hui`, b: `À faire : ${liste(reste.map(x => quoi(S, x.it, d)))}.` + (h >= 17 && ide ? ` Belle occasion : ${ide.it.n}.` : ''), n: reste.length };
  }

  g.BUJO = { iso, D, add, wd, nb, range, ouvre, P, vit, cible, val, somme, du, ok, pas, attendu, etat, programme, coche, journee, serie, serieJours, periodes, bilan, moy, ETAPES, altitude, conseil, citation, message, fr };
})(typeof self !== 'undefined' ? self : globalThis);
