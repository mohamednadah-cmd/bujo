/* Bujo : calculs communs à l'application et aux rappels (aucune donnée personnelle ici). */
(function (g) {
  'use strict';
  /* Dates en heure locale, au format AAAA-MM-JJ */
  const p2 = n => String(n).padStart(2, '0'), iso = d => d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate());
  const D = s => { const [a, b, c] = s.split('-').map(Number); return new Date(a, b - 1, c, 12); };
  const add = (s, n) => { const d = D(s); d.setDate(d.getDate() + n); return iso(d); }, wd = s => (D(s).getDay() + 6) % 7, nb = (a, b) => Math.round((D(b) - D(a)) / 864e5);
  const range = (a, b) => { const r = []; for (let d = a; d <= b && r.length < 4000; d = add(d, 1)) r.push(d); return r; };
  const mois = (a, n) => { const d = D(a.slice(0, 8) + '01'); d.setMonth(d.getMonth() + n); return iso(d); };
  /* Périodes : j jour, s semaine, m mois, t trimestre, a année. Chacune est repérée par son premier jour. */
  const P = {
    j: { a: d => d, b: a => a, mv: add },
    s: { a: d => add(d, -wd(d)), b: a => add(a, 6), mv: (a, n) => add(a, 7 * n) },
    m: { a: d => d.slice(0, 8) + '01', b: a => add(mois(a, 1), -1), mv: mois },
    t: { a: d => d.slice(0, 5) + p2(Math.floor((+d.slice(5, 7) - 1) / 3) * 3 + 1) + '-01', b: a => add(mois(a, 3), -1), mv: (a, n) => mois(a, 3 * n) },
    a: { a: d => d.slice(0, 4) + '-01-01', b: a => a.slice(0, 4) + '-12-31', mv: (a, n) => (+a.slice(0, 4) + n) + '-01-01' }
  };
  const vit = (it, d) => it.c <= d && !(it.arch && it.arch <= d), pas = it => it.ch || 1;
  const cible = (it, a) => { let v = it.tg[0][1]; for (const [d, x] of it.tg) if (d <= a) v = x; return v; };
  const val = (S, it, d) => it.k === 'liste' ? (S.mis || []).filter(m => m.f === d).length : +(S.days[d]?.v?.[it.id]) || 0;
  const somme = (S, it, a, b) => Math.round(range(a, b).reduce((n, d) => n + val(S, it, d), 0) * 100) / 100;
  /* Ce qu'il faudrait avoir fait, à la fin du jour d, pour être dans le rythme */
  const attendu = (it, a, d) => d < a ? 0 : Math.round(cible(it, a) / pas(it) * (nb(a, d) + 1) / (nb(a, P[it.per].b(a)) + 1) + 1e-9) * pas(it);

  /* Une période d'un objectif, vue depuis le jour auj */
  function etat(S, it, a, auj) {
    const b = P[it.per].b(a), tg = cible(it, a), fin = b < auj ? b : auj, fait = fin < a ? 0 : somme(S, it, a, fin), fini = b < auj, part = it.c > a;
    if (it.op === 'max') return { a, b, tg, fait, fini, part, ok: fait <= tg, r: fait <= tg ? 1 : Math.max(0, 1 - (fait - tg) / tg), plus: Math.max(0, fait - tg), retard: false };
    const ok = fait >= tg, x = fini ? tg : attendu(it, a, add(auj, -1));
    return { a, b, tg, fait, fini, part, ok, r: ok ? 1 : part ? null : x > 0 ? Math.min(1, fait / x) : null, plus: ok ? Math.round((fait - tg) * 100) / 100 : 0, reste: ok ? 0 : Math.round((tg - fait) * 100) / 100, retard: !ok && !part && fait < x };
  }
  /* Périodes terminées, ou en cours, rattachées à la plage [A, B] par leur dernier jour */
  function periodes(S, it, A, B, auj) {
    const L = [], p = P[it.per]; if (it.c > B || A > auj) return L;
    for (let a = p.a(A > it.c ? A : it.c), i = 0; a <= B && a <= auj && i < 4000; i++, a = p.mv(a, 1)) { const b = p.b(a); if (it.arch && it.arch <= a) break; if (b < A || (b > B && auj > B)) continue; if (it.per === 'j' && a === auj && val(S, it, a) < cible(it, a)) continue; L.push(etat(S, it, a, auj)); }
    return L;
  }
  const moy = l => l.length ? l.reduce((x, y) => x + y, 0) / l.length : null;
  const taux = (S, it, A, B, auj) => moy(periodes(S, it, A, B, auj).map(x => x.r).filter(x => x != null));
  const score = (S, A, B, auj) => moy(S.items.map(it => taux(S, it, A, B, auj)).filter(x => x != null));

  const citation = d => { const C = g.BUJO_CITATIONS || [], n = nb('2027-01-01', d) % C.length; return C[(n + C.length) % C.length]; };
  const rempli = (S, d) => !!S.days?.[d] && (Object.keys(S.days[d].v || {}).length > 0 || !!S.days[d].note) || (S.mis || []).some(m => m.f === d);
  /* Les deux rappels du jour, rédigés sur le téléphone */
  function message(S, now) {
    const d = iso(now), c = citation(d), q = `« ${c[0]} » ${c[1]}`;
    if (now.getHours() >= 17) return rempli(S, d) ? { t: 'Ta journée est notée', b: q } : { t: 'Qu’as-tu fait aujourd’hui ?', b: q };
    return S.items?.length && vit(S.items[0], add(d, -1)) && !rempli(S, add(d, -1)) ? { t: 'Tu peux encore noter hier', b: q } : { t: 'Un pas après l’autre', b: q };
  }
  g.BUJO = { iso, D, add, wd, nb, range, P, vit, cible, val, somme, etat, periodes, taux, score, moy, citation, rempli, message };
})(typeof self !== 'undefined' ? self : globalThis);
