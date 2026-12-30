// Construye el objeto de datos del dashboard a partir de las hojas del Google Sheet (equivalente a scripts/build_data.py).
const GEO = { 'Colombia': ['co', 170], 'Perú': ['pe', 604], 'República Dominicana': ['do', 214], 'México': ['mx', 484], 'Chile': ['cl', 152], 'Argentina': ['ar', 32],
  'Brasil': ['br', 76], 'Ecuador': ['ec', 218], 'Costa Rica': ['cr', 188], 'Uruguay': ['uy', 858], 'Panamá': ['pa', 591], 'Guatemala': ['gt', 320], 'Paraguay': ['py', 600],
  'El Salvador': ['sv', 222], 'Bolivia': ['bo', 68], 'Guyana': ['gy', 328], 'Venezuela': ['ve', 862], 'Honduras': ['hn', 340], 'Nicaragua': ['ni', 558], 'Belice': ['bz', 84], 'Malasia': ['my', 458] };
const EN = { 'Perú': 'Peru', 'República Dominicana': 'Dominican Republic', 'México': 'Mexico', 'Brasil': 'Brazil', 'Panamá': 'Panama', 'Belice': 'Belize', 'Malasia': 'Malaysia' };
const REGION_EN = { 'Latinoamérica': 'Latin America', 'Sudeste Asiático': 'Southeast Asia' };
const LINES = { 'Public Affairs': 'pa', 'Seguridad': 'sec' };

const rows = v => { if (!v || !v.length) return []; const h = v[0].map(x => String(x).trim()); return v.slice(1).map(r => Object.fromEntries(h.map((k, i) => [k, r[i] == null ? '' : String(r[i])]))); };
const iso = d => { d = (d || '').trim(); const m = d.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/); if (!m) return ''; const dt = new Date(Date.UTC(+m[3], +m[2] - 1, +m[1])); return dt.getUTCDate() === +m[1] ? dt.toISOString().slice(0, 10) : ''; };

function build({ Fuentes, Medios, Paises, Problemas }) {
  const paises = rows(Paises), fuentes = rows(Fuentes), medios = rows(Medios), probs = rows(Problemas);
  const mediosN = {}; medios.forEach(m => { mediosN[m['País']] = (mediosN[m['País']] || 0) + 1; });
  const countries = [];
  paises.forEach(p => { const n = (p['País'] || '').trim(); if (!n) return; const [iso2, num] = GEO[n] || ['', 0];
    countries.push({ name: n, name_en: EN[n] || n, region: p['Región'], region_en: REGION_EN[p['Región']] || p['Región'], status: p['Estado de despliegue'],
      launch: iso(p['Fecha de lanzamiento']), eta: iso(p['Fecha estimada de lanzamiento']), iso2, num, media: mediosN[n] || 0 }); });
  const noviable = new Set(countries.filter(c => c.status === 'No viable').map(c => c.name));
  const sources = [];
  fuentes.forEach(r => { const line = LINES[r['Línea de negocio']]; if (!line || r['Estado de la fuente'] === 'Sin fuente' || noviable.has(r['País'])) return;
    const links = (r['Enlace'] ? [r['Enlace']] : []).concat((r['Enlaces adicionales'] || '').split('\n').filter(Boolean));
    sources.push({ id: r['ID'], line, country: r['País'], level: r['Nivel'], sub: r['Subnacional'], component: r['Componente'], type: r['Tipo de contenido'], body: r['Cuerpo'],
      name: r['Nombre de la fuente'], entity: r['Entidad'], gran: r['Granularidad'], links, status: r['Estado de la fuente'], notes: r['Notas'],
      from_avail: iso(r['Información disponible desde']), from_dapper: iso(r['Información en Dapper desde']), reason: r['Motivo de la cobertura reducida'] }); });
  const problems = [];
  probs.forEach(r => { if (!(r['ID de la fuente'] || '').trim()) return;
    problems.push({ id: r['ID de la fuente'], line: LINES[r['Línea de negocio']] || 'pa', country: r['País'], source: r['Fuente'], link: r['Enlace'], start: iso(r['Fecha de inicio del problema']),
      eta: iso(r['Fecha estimada de solución']), resolved: iso(r['Fecha de resolución']), desc: r['Descripción del problema'], owner: r['Encargado'],
      issue: r['Issue de solución (Linear)'], issue_status: r['Estado del issue'] || 'En proceso' }); });
  return { generated: new Date().toISOString().slice(0, 10), countries, sources, problems };
}
module.exports = { build };
