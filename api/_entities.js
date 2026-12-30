// Lógica pura: normaliza filas de la query 2 (conteo por país) a lo que usa el dashboard.
const norm = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();
// Nombres en inglés (por si common_country.name viene en inglés) -> nombre del Sheet
const ALIAS = { peru: 'Perú', mexico: 'México', brazil: 'Brasil', panama: 'Panamá', 'dominican republic': 'República Dominicana',
  'republica dominicana': 'República Dominicana', belize: 'Belice', malaysia: 'Malasia', 'ecuador': 'Ecuador' };

function toStats(rows, knownCountries) {
  const byNorm = Object.fromEntries(knownCountries.map(n => [norm(n), n]));
  const out = {}, unmatched = [];
  rows.forEach(r => {
    const raw = r.country_name, key = norm(raw), name = byNorm[key] || (ALIAS[key] && byNorm[norm(ALIAS[key])]);
    if (!name) { unmatched.push(raw); return; }
    const sin = +r.sin_registros || 0, total = (+r.total_entidades || 0) - sin; // las entidades sin registros no se cuentan
    out[name] = { total, actos: +r.con_actos_administrativos || 0, consultas: +r.con_consultas_publicas || 0, ambos: +r.con_ambos || 0 };
  });
  return { stats: out, unmatched };
}

// Query 1 -> filas [país, entidad, tipo] (una por entidad y tipo de contenido; sin registros no entra)
function toList(rows, knownCountries) {
  const byNorm = Object.fromEntries(knownCountries.map(n => [norm(n), n]));
  const m = new Map();
  rows.forEach(r => {
    const key = norm(r.country_name), country = byNorm[key] || (ALIAS[key] && byNorm[norm(ALIAS[key])]);
    if (!country) return;
    const k = country + '\u0001' + String(r.entity_name || '').trim();
    const o = m.get(k) || { country, name: String(r.entity_name || '').trim(), a: false, c: false };
    o.a = o.a || !!r.tiene_actos_administrativos; o.c = o.c || !!r.tiene_consultas_publicas; m.set(k, o);
  });
  const out = [];
  m.forEach(o => { if (o.a) out.push([o.country, o.name, 'a']); if (o.c) out.push([o.country, o.name, 'c']); });
  return out.sort((x, y) => x[0].localeCompare(y[0]) || x[1].localeCompare(y[1]) || x[2].localeCompare(y[2]));
}
module.exports = { toStats, toList };
