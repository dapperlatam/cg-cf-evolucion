(() => {
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let lang = localStorage.getItem('dp_lang') || 'es';
let D = null, WORLD = null, currentSec = 'geo';
const t = k => (I18N[lang][k] ?? I18N.es[k] ?? k);
const cName = c => lang === 'en' ? c.name_en : c.name;
const typeName = s => lang === 'en' ? (TYPE_EN[s] || s) : s;
const stKey = s => s.replace(/ /g, '');
const STCLASS = { 'Lanzado': 'Lanzado', 'Lista de espera': 'Lista', 'Discovery': 'Discovery', 'No viable': 'Noviable' };
const flag = c => c.iso2 ? `<img class="flag" src="/flags/${c.iso2}.svg" alt="" loading="lazy">` : '';
const fmtDate = (iso, long) => {
  if (!iso) return '—';
  const [y, m, d] = iso.split('-');
  if (!long) return `${d}/${m}/${y}`;
  return new Date(iso + 'T00:00:00Z').toLocaleDateString(lang === 'en' ? 'en-US' : 'es-CO', { day: 'numeric', month: 'short', timeZone: 'UTC' });
};
const SUN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>';
const MOON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>';

/* ---------- datos derivados ---------- */
let C = [], CBY = {}, MAIN = [], STATS = {};
function derive() {
  C = D.countries; CBY = Object.fromEntries(C.map(c => [c.name, c]));
  MAIN = D.sources.filter(s => s.gran === 'Fuente');
  STATS = {};
  C.forEach(c => STATS[c.name] = { total: 0, leg: 0, exe: 0, media: c.media, act: 0, pend: 0, prob: 0, ents: new Set() });
  D.sources.forEach(s => { if (s.entity && STATS[s.country]) STATS[s.country].ents.add(s.entity); });
  MAIN.forEach(s => {
    const x = STATS[s.country]; if (!x) return;
    x.total++; if (s.component === 'Congreso') x.leg++; else if (s.component === 'Gobierno') x.exe++;
    if (s.status === 'Activa') x.act++; else if (s.status === 'Pendiente') x.pend++; else if (s.status === 'Con problemas') x.prob++;
  });
}

/* ---------- auth ---------- */
async function load() {
  const r = await fetch('/api/data', { cache: 'no-store' });
  if (r.status === 401) return false;
  D = await r.json(); derive(); return true;
}
async function boot() {
  applyLang(); setTheme(document.documentElement.dataset.theme);
  if (await load()) { showApp(); } else { $('#login').classList.remove('hidden'); }
}
$('#loginForm').addEventListener('submit', async e => {
  e.preventDefault(); $('#lgErr').textContent = '';
  const r = await fetch('/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: $('#lgName').value, password: $('#lgPass').value }) });
  if (!r.ok) { $('#lgErr').textContent = t('login_err'); return; }
  if (await load()) { $('#login').classList.add('hidden'); showApp(); }
});
$('#logoutBtn').onclick = async () => { await fetch('/api/logout', { method: 'POST' }); location.reload(); };
async function showApp() {
  $('#login').classList.add('hidden'); $('#app').classList.remove('hidden'); $('#fab').classList.remove('hidden');
  $('#userName').textContent = D.user; $('#avatar').textContent = D.user.trim()[0].toUpperCase();
  if (!WORLD) WORLD = await (await fetch('/vendor/world.json')).json();
  renderAll();
}

/* ---------- idioma / tema / menú ---------- */
function applyLang() {
  document.documentElement.lang = lang;
  $$('[data-i]').forEach(el => el.textContent = t(el.dataset.i));
  $$('.seg button[data-l]').forEach(b => b.classList.toggle('on', b.dataset.l === lang));
  $('#chatIn').placeholder = t('chat_ph');
  $('#logoutBtn').title = t('exit');
  $('#secTitle').textContent = t('t_' + currentSec);
  if (D) $('#updated').textContent = `${t('updated')} ${fmtDate(D.generated)}`;
}
function setLang(l) { lang = l; localStorage.setItem('dp_lang', l); applyLang(); if (D) renderAll(); }
$$('.seg button[data-l]').forEach(b => b.onclick = () => setLang(b.dataset.l));
function setTheme(th) { document.documentElement.dataset.theme = th; localStorage.setItem('dp_theme', th); $('#themeBtn').innerHTML = th === 'dark' ? SUN : MOON; }
$('#themeBtn').onclick = () => setTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');
$('#toggleSide').onclick = () => $('#app').classList.toggle('collapsed');
$$('.nav').forEach(n => n.onclick = () => {
  currentSec = n.dataset.sec;
  $$('.nav').forEach(x => x.classList.toggle('active', x === n));
  $$('.section').forEach(s => s.classList.toggle('active', s.id === 's-' + currentSec));
  $('#secTitle').textContent = t('t_' + currentSec); window.scrollTo(0, 0);
});

/* ---------- chat ---------- */
const msgs = $('#msgs');
function addMsg(txt, who) { const d = document.createElement('div'); d.className = 'msg ' + who; d.textContent = txt; msgs.appendChild(d); msgs.scrollTop = 1e9; }
function chatInit() {
  msgs.innerHTML = ''; addMsg(t('chat_hi'), 'bot');
  const s = document.createElement('div'); s.className = 'sugg';
  s.innerHTML = `<button>${esc(t('s1'))}</button><button>${esc(t('s2'))}</button>`;
  $$('button', s).forEach(b => b.onclick = () => ask(b.textContent)); msgs.appendChild(s);
}
function ask(q) { addMsg(q, 'me'); setTimeout(() => addMsg(t('chat_soon'), 'bot'), 400); }
$('#fab').onclick = () => { $('#drawer').classList.add('open'); if (!msgs.children.length) chatInit(); };
$('#closeChat').onclick = () => $('#drawer').classList.remove('open');
$('#chatForm').onsubmit = e => { e.preventDefault(); const v = $('#chatIn').value.trim(); if (v) { ask(v); $('#chatIn').value = ''; } };

/* ---------- tooltip ---------- */
const tip = $('#tip');
function showTip(e, html) { tip.innerHTML = html; tip.style.display = 'block'; tip.style.left = Math.min(e.clientX + 14, innerWidth - 240) + 'px'; tip.style.top = (e.clientY + 14) + 'px'; }
function hideTip() { tip.style.display = 'none'; }

/* ---------- render ---------- */
function renderAll() { applyLang(); renderGeo(); renderSrc(); renderHealth(); if (msgs.children.length) chatInit(); }
const kpi = (v, l, cls = '') => `<div class="card kpi ${cls}"><div class="v">${v}</div><div class="l">${l}</div></div>`;
const hbar = (label, val, max, right, cls = '') => `<div class="hbar ${cls}"><div>${label}</div><div class="t"><b style="width:${max ? Math.max(val / max * 100, val ? 2 : 0) : 0}%"></b></div><div class="n">${right}</div></div>`;
const pct = (a, b) => b ? Math.round(a / b * 100) : 0;

/* ===== GEO ===== */
function renderGeo() {
  const by = s => C.filter(c => c.status === s);
  const regions = [...new Set(C.map(c => c.region))];
  const regLabel = c => lang === 'en' ? c.region_en : c.region;
  const launchedRegions = new Set(by('Lanzado').map(c => c.region)).size;
  const dated = C.filter(c => c.launch && c.status === 'Lanzado').sort((a, b) => a.launch.localeCompare(b.launch));
  const groups = []; dated.forEach(c => { const g = groups.find(g => g.d === c.launch); g ? g.cs.push(c) : groups.push({ d: c.launch, cs: [c] }); });

  const regRows = regions.map(r => {
    const cs = C.filter(c => c.region === r), name = regLabel(cs[0]);
    const n = s => cs.filter(c => c.status === s).length;
    return `<tr><td><b>${esc(name)}</b></td><td class="num">${n('Lanzado')}</td><td class="num">${n('Lista de espera')}</td><td class="num">${n('Discovery')}</td><td class="num">${n('No viable')}</td><td class="num"><b>${cs.length}</b></td></tr>`;
  }).join('');

  $('#s-geo').innerHTML = `
  <p class="lead">${t('geo_lead')}</p>
  <div class="grid kpis">
    ${kpi(by('Lanzado').length, t('k_launched') + '<br><small>' + t('k_launched_l') + '</small>')}
    ${kpi(by('Lista de espera').length, t('k_wait'), 'gold')}
    ${kpi(by('Discovery').length, t('k_disc'))}
    ${kpi(by('No viable').length, t('k_no'))}
    ${kpi(regions.length, t('k_regions') + '<br><small>' + t('k_regions_l') + '</small>')}
  </div>
  <div class="card">
    <h3>${t('map_title')}</h3><p class="sub">${t('map_sub')}</p>
    <div class="mapwrap" id="mapwrap"></div>
    <div class="legend">${['Lanzado', 'Lista de espera', 'Discovery', 'No viable'].map(s => `<span><i style="background:var(--st-${{ 'Lanzado': 'launched', 'Lista de espera': 'wait', 'Discovery': 'disc', 'No viable': 'no' }[s]})"></i>${t('st_' + s)} (${by(s).length})</span>`).join('')}</div>
  </div>
  <h4 class="block">${t('tl_title')}</h4>
  <div class="card"><p class="sub">${t('tl_sub')}</p>
    <div class="tl"><div class="tl-track">${groups.map(g => `<div class="tl-node"><div class="dot"></div><div class="tl-date">${fmtDate(g.d, true)}<div class="tl-year">${g.d.slice(0, 4)}</div></div>${g.cs.map(c => `<div class="tl-c">${flag(c)}${esc(cName(c))}</div>`).join('')}</div>`).join('')}</div></div>
  </div>
  <div class="grid two" style="margin-top:18px">
    <div class="card"><h3>${t('cum_title')}</h3><p class="sub">${t('cum_sub')}</p><div id="cum"></div></div>
    <div class="card"><h3>${t('reg_title')}</h3><p class="sub">${t('reg_sub')}</p>
      <div class="tw"><table><thead><tr><th>${t('col_region')}</th><th class="num">${t('st_Lanzado')}</th><th class="num">${t('st_Lista de espera')}</th><th class="num">Disc.</th><th class="num">${t('st_No viable')}</th><th class="num">${t('col_total')}</th></tr></thead><tbody>${regRows}</tbody></table></div>
    </div>
  </div>`;
  drawMap(); drawCum(groups);
}

function drawCum(groups) {
  let acc = 0; const pts = groups.map(g => ({ d: g.d, n: (acc += g.cs.length) }));
  const W = 560, H = 230, p = { l: 34, r: 16, t: 14, b: 30 };
  const x0 = new Date(pts[0].d).getTime() - 40 * 864e5, x1 = new Date(pts.at(-1).d).getTime() + 30 * 864e5;
  const x = d => p.l + (new Date(d).getTime() - x0) / (x1 - x0) * (W - p.l - p.r), y = n => H - p.b - n / (acc + 1) * (H - p.t - p.b);
  let path = `M${x(pts[0].d)},${y(0)}`, prev = 0;
  pts.forEach(q => { path += ` L${x(q.d)},${y(prev)} L${x(q.d)},${y(q.n)}`; prev = q.n; });
  path += ` L${W - p.r},${y(prev)}`;
  const area = path + ` L${W - p.r},${y(0)} L${x(pts[0].d)},${y(0)}Z`;
  const ticks = [...new Set(pts.map(q => q.d.slice(0, 4)))].map(yr => `<text x="${x(yr + '-01-01') < p.l ? p.l : x(yr + '-01-01')}" y="${H - 8}" fill="var(--muted)" font-size="11">${yr}</text>`).join('');
  $('#cum').innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="100%"><defs><linearGradient id="g1" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="var(--brand)" stop-opacity=".25"/><stop offset="1" stop-color="var(--brand)" stop-opacity="0"/></linearGradient></defs>
  ${[0, 5, 10, 15].filter(v => v <= acc + 1).map(v => `<line x1="${p.l}" x2="${W - p.r}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)"/><text x="4" y="${y(v) + 4}" fill="var(--muted)" font-size="11">${v}</text>`).join('')}
  <path d="${area}" fill="url(#g1)"/><path d="${path}" fill="none" stroke="var(--brand)" stroke-width="2.5"/>
  ${pts.map(q => `<circle cx="${x(q.d)}" cy="${y(q.n)}" r="4.5" fill="var(--surface)" stroke="var(--brand)" stroke-width="2.5"/><text x="${x(q.d)}" y="${y(q.n) - 10}" text-anchor="middle" font-size="11.5" font-weight="600" fill="var(--ink)">${q.n}</text>`).join('')}${ticks}</svg>`;
}

const LBL_OFF = { // desplazamiento de etiquetas de países pequeños (dx, dy en px del mapa)
  GT: [-95, -8], SV: [-95, 36], HN: [20, -62], NI: [-92, 62], CR: [-80, 88], PA: [-35, 40], BZ: [50, -58], DO: [30, -44], GY: [58, -22], UY: [60, 40], EC: [-95, 22], CL: [-70, -18] };
function drawMap() {
  const feats = topojson.feature(WORLD, WORLD.objects.countries).features;
  const byNum = Object.fromEntries(C.filter(c => c.num).map(c => [c.num, c]));
  const sel = feats.filter(f => byNum[+f.id] && byNum[+f.id].region === 'Latinoamérica');
  const W = 1000, H = 900;
  const proj = d3.geoMercator().fitExtent([[40, 20], [W - 40, H - 20]], { type: 'FeatureCollection', features: sel });
  const path = d3.geoPath(proj);
  const tipHtml = c => { const s = STATS[c.name]; return `<b>${flag(c)} ${esc(cName(c))}</b><br>${t('st_' + c.status)}${c.launch ? ' · ' + fmtDate(c.launch) : ''}<br>${s.total} ${lang === 'en' ? 'sources' : 'fuentes'}`; };
  const big = f => { // centroide del polígono más grande
    if (f.geometry.type !== 'MultiPolygon') return path.centroid(f);
    let best = null, a = -1; f.geometry.coordinates.forEach(c => { const g = { type: 'Polygon', coordinates: c }, ar = d3.geoArea(g); if (ar > a) { a = ar; best = g; } });
    return path.centroid(best);
  };
  let svg = `<svg viewBox="0 0 ${W} ${H}" role="img">`;
  feats.forEach(f => { if (!byNum[+f.id]) svg += `<path class="land" d="${path(f) || ''}"/>`; });
  sel.forEach(f => { const c = byNum[+f.id]; svg += `<path class="cty ${STCLASS[c.status]}" data-c="${esc(c.name)}" d="${path(f)}"/>`; });
  let labels = '';
  sel.forEach(f => {
    const c = byNum[+f.id], [cx, cy] = big(f), off = LBL_OFF[c.iso2.toUpperCase()];
    const dark = c.status === 'Lanzado';
    if (off) { const tx = cx + off[0], ty = cy + off[1]; const anchor = off[0] < 0 ? 'end' : 'start';
      labels += `<path class="leader" d="M${cx},${cy} L${tx},${ty}"/><circle cx="${cx}" cy="${cy}" r="2.4" fill="var(--ink)"/><text class="lbl" x="${tx + (off[0] < 0 ? -4 : 4)}" y="${ty + 4}" text-anchor="${anchor}">${esc(cName(c))}</text>`; }
    else labels += `<text class="lbl ${dark ? 'on-dark' : ''}" x="${cx}" y="${cy + 4}" text-anchor="middle">${esc(cName(c))}</text>`;
  });
  svg += labels + '</svg>';

  // recuadro: Sudeste Asiático
  const my = feats.filter(f => byNum[+f.id] && byNum[+f.id].region !== 'Latinoamérica');
  let inset = '';
  if (my.length) {
    const w2 = 300, h2 = 190, p2 = d3.geoMercator().fitExtent([[14, 14], [w2 - 14, h2 - 14]], { type: 'FeatureCollection', features: my }), pa = d3.geoPath(p2);
    inset = `<div class="inset" style="position:absolute;left:12px;bottom:14px;width:300px;background:var(--surface);border:1px solid var(--line);border-radius:14px;padding:8px 10px;box-shadow:var(--shadow)">
      <div style="font-size:12px;color:var(--muted);font-weight:600;margin:2px 4px 2px">${esc(lang === 'en' ? my[0] && byNum[+my[0].id].region_en : byNum[+my[0].id].region)}</div>
      <svg viewBox="0 0 ${w2} ${h2}">${feats.map(f => byNum[+f.id] ? '' : `<path class="land" d="${pa(f) || ''}"/>`).join('')}${my.map(f => { const c = byNum[+f.id]; return `<path class="cty ${STCLASS[c.status]}" data-c="${esc(c.name)}" d="${pa(f)}"/>`; }).join('')}
      ${my.map(f => { const c = byNum[+f.id], [x, y] = pa.centroid(f); return `<text class="lbl" x="${x}" y="${y + 4}" text-anchor="middle">${esc(cName(c))}</text>`; }).join('')}</svg></div>`;
  }
  const wrap = $('#mapwrap'); wrap.innerHTML = svg + inset;
  $$('.cty', wrap).forEach(p => { const c = CBY[p.dataset.c]; p.onmousemove = e => showTip(e, tipHtml(c)); p.onmouseleave = hideTip; });
}

/* ===== SOURCES ===== */
const state = { sel: new Set(), comp: '', type: '', q: '', page: 0, sortKey: 'country', sortDir: 1 };
function renderSrc() {
  const total = MAIN.length, act = MAIN.filter(s => s.status === 'Activa').length, pend = MAIN.filter(s => s.status === 'Pendiente').length;
  const cs = C.filter(c => STATS[c.name].total > 0);
  const rows = cs.slice().sort((a, b) => STATS[b.name].total - STATS[a.name].total);
  const maxT = Math.max(...rows.map(c => STATS[c.name].total));
  const mediaTotal = C.reduce((a, c) => a + c.media, 0);
  const leg = MAIN.filter(s => s.component === 'Congreso').length, exe = MAIN.filter(s => s.component === 'Gobierno').length;
  const types = {}; MAIN.forEach(s => types[s.type] = (types[s.type] || 0) + 1);
  const typeRows = Object.entries(types).sort((a, b) => b[1] - a[1]);
  const pctRows = rows.slice().sort((a, b) => pct(STATS[b.name].act, STATS[b.name].total) - pct(STATS[a.name].act, STATS[a.name].total));
  const withD = MAIN.filter(s => s.from_avail && s.from_dapper), full = withD.filter(s => s.from_avail === s.from_dapper).length, red = withD.length - full;

  const tr = rows.map(c => { const s = STATS[c.name], p = pct(s.act, s.total); return `<tr><td><div class="cname">${flag(c)}${esc(cName(c))}</div></td><td class="num"><b>${s.total}</b></td><td class="num">${s.leg}</td><td class="num">${s.exe}</td><td class="num">${s.media}</td><td class="num">${s.act}</td><td class="num">${s.pend}</td><td><div style="display:flex;align-items:center;gap:8px"><div class="bar"><b style="width:${p}%"></b></div><span class="num" style="width:36px;text-align:right">${p}%</span></div></td><td class="num">${s.ents.size || '—'}</td></tr>`; }).join('');

  $('#s-src').innerHTML = `
  <p class="lead">${t('src_lead')}</p>
  <div class="grid kpis">
    ${kpi(total, t('k_total') + '<br><small>' + t('k_total_l') + '</small>')}
    ${kpi(act, t('k_active'))}
    ${kpi(pend, t('k_pending') + '<br><small>' + t('k_pending_l') + '</small>', 'gold')}
    ${kpi(cs.length, t('k_countries'))}
  </div>
  <div class="card"><h3>${t('by_country')}</h3><p class="sub">${t('by_country_sub')}</p>
    <div class="tw"><table><thead><tr><th>${t('col_country')}</th><th class="num">${t('col_total')}</th><th class="num">${t('col_leg')}</th><th class="num">${t('col_exe')}</th><th class="num">${t('col_media')}</th><th class="num">${t('col_active')}</th><th class="num">${t('col_pend')}</th><th>${t('col_pct')}</th><th class="num">${t('col_ent')}</th></tr></thead><tbody>${tr}</tbody>
    <tfoot><tr><td><b>${t('col_total')}</b></td><td class="num"><b>${total}</b></td><td class="num"><b>${leg}</b></td><td class="num"><b>${exe}</b></td><td class="num"><b>${mediaTotal}</b></td><td class="num"><b>${act}</b></td><td class="num"><b>${pend}</b></td><td></td><td></td></tr></tfoot></table></div>
    <p class="sub" style="margin:10px 2px 0">${t('ent_note')}</p>
  </div>
  <div class="grid two" style="margin-top:18px">
    <div class="card"><h3>${t('ch_total')}</h3><p class="sub">&nbsp;</p>${rows.map(c => hbar(`<span class="cname">${flag(c)}${esc(cName(c))}</span>`, STATS[c.name].total, maxT, STATS[c.name].total)).join('')}</div>
    <div class="card"><h3>${t('ch_pct')}</h3><p class="sub">${t('ch_pct_sub')}</p>${pctRows.map(c => hbar(`<span class="cname">${flag(c)}${esc(cName(c))}</span>`, pct(STATS[c.name].act, STATS[c.name].total), 100, pct(STATS[c.name].act, STATS[c.name].total) + '%', 'gold')).join('')}</div>
  </div>
  <div class="grid two" style="margin-top:18px">
    <div class="card"><h3>${t('ch_type')}</h3><p class="sub">&nbsp;</p>${typeRows.map(([k, v]) => hbar(esc(typeName(k)), v, typeRows[0][1], v)).join('')}</div>
    <div class="grid" style="align-content:start">
      <div class="card"><h3>${t('ch_comp')}</h3><p class="sub">&nbsp;</p>${[[t('c_leg'), leg], [t('c_exe'), exe], [t('col_media'), mediaTotal]].map(([k, v]) => hbar(k, v, Math.max(leg, exe, mediaTotal), v)).join('')}</div>
      <div class="card"><h3>${t('dates_title')}</h3><p class="sub">${t('dates_sub')}</p>
        <div class="kpi"><div class="v">${pct(withD.length, MAIN.length)}%</div><div class="l">${withD.length} / ${MAIN.length} ${t('dates_done')}</div></div>
        <div class="chips"><span class="chip"><b>${full}</b> ${t('cov_full')}</span><span class="chip"><b>${red}</b> ${t('cov_red')}</span><span class="chip"><b>${MAIN.length - withD.length}</b> ${t('dates_none')}</span></div></div>
    </div>
  </div>
  <h4 class="block">${t('ex_title')}</h4>
  <div class="card"><p class="sub">${t('ex_sub')}</p><div id="explorer"></div></div>`;
  renderExplorer();
}

/* explorador */
function filtered() {
  const q = state.q.toLowerCase();
  let r = D.sources.filter(s => (!state.sel.size || state.sel.has(s.country)) && (!state.comp || s.component === state.comp) && (!state.type || s.type === state.type) &&
    (!q || (s.name + ' ' + s.entity + ' ' + s.country + ' ' + s.sub + ' ' + s.links.join(' ')).toLowerCase().includes(q)));
  const k = state.sortKey, d = state.sortDir;
  const val = s => ({ country: s.country, name: s.name, entity: s.entity, from_avail: s.from_avail, from_dapper: s.from_dapper, link: s.links[0] || '' }[k] || '');
  const order = Object.fromEntries(C.map((c, i) => [c.name, i]));
  r.sort((a, b) => k === 'country' ? ((order[a.country] - order[b.country]) || a.id.localeCompare(b.id)) * d : val(a).localeCompare(val(b)) * d);
  return r;
}
function renderExplorer() {
  const ex = $('#explorer'), PS = 25;
  const names = C.filter(c => STATS[c.name].total > 0 || D.sources.some(s => s.country === c.name));
  const types = [...new Set(D.sources.map(s => s.type))].sort();
  const label = !state.sel.size ? t('all') : state.sel.size <= 2 ? [...state.sel].map(n => cName(CBY[n])).join(', ') : `${state.sel.size} ${t('countries_sel')}`;
  ex.innerHTML = `<div class="toolbar">
    <div class="ms"><button class="ms-btn" id="msBtn"><span>${esc(label)}</span><span>▾</span></button><div class="ms-pop hidden" id="msPop">
      <label><input type="checkbox" id="msAll" ${!state.sel.size ? 'checked' : ''}><b>${t('all')}</b></label>
      ${names.map(c => `<label><input type="checkbox" class="msC" value="${esc(c.name)}" ${state.sel.has(c.name) ? 'checked' : ''}>${flag(c)}${esc(cName(c))}</label>`).join('')}</div></div>
    <select id="fComp"><option value="">${t('f_comp')}: ${t('all')}</option><option value="Congreso" ${state.comp === 'Congreso' ? 'selected' : ''}>${t('c_leg')}</option><option value="Gobierno" ${state.comp === 'Gobierno' ? 'selected' : ''}>${t('c_exe')}</option></select>
    <select id="fType"><option value="">${t('f_type')}: ${t('all')}</option>${types.map(x => `<option value="${esc(x)}" ${state.type === x ? 'selected' : ''}>${esc(typeName(x))}</option>`).join('')}</select>
    <input type="search" id="fQ" placeholder="${t('f_search')}" value="${esc(state.q)}">
    <span style="flex:1"></span>
    <button class="btn ghost" id="expCsv">${t('exp_csv')}</button><button class="btn ghost" id="expXlsx">${t('exp_xlsx')}</button></div>
    <div id="exTable"></div>`;
  $('#msBtn').onclick = e => { e.stopPropagation(); $('#msPop').classList.toggle('hidden'); };
  $('#msPop').onclick = e => e.stopPropagation();
  $('#msAll').onchange = () => { state.sel.clear(); state.page = 0; renderExplorer(); $('#msPop').classList.remove('hidden'); };
  $$('.msC').forEach(i => i.onchange = () => { i.checked ? state.sel.add(i.value) : state.sel.delete(i.value); state.page = 0; renderExplorer(); $('#msPop').classList.remove('hidden'); });
  $('#fComp').onchange = e => { state.comp = e.target.value; state.page = 0; drawTable(); };
  $('#fType').onchange = e => { state.type = e.target.value; state.page = 0; drawTable(); };
  $('#fQ').oninput = e => { state.q = e.target.value; state.page = 0; drawTable(); };
  $('#expCsv').onclick = () => exportRows('csv'); $('#expXlsx').onclick = () => exportRows('xlsx');
  drawTable();
}
document.addEventListener('click', () => $('#msPop') && $('#msPop').classList.add('hidden'));
function drawTable() {
  const r = filtered(), PS = 25, pages = Math.max(1, Math.ceil(r.length / PS)); state.page = Math.min(state.page, pages - 1);
  const rows = r.slice(state.page * PS, state.page * PS + PS);
  const th = (k, l, cls = '') => `<th class="${cls}" data-k="${k}">${l}${state.sortKey === k ? (state.sortDir > 0 ? ' ↑' : ' ↓') : ''}</th>`;
  $('#exTable').innerHTML = `<div class="tw"><table><thead><tr>${th('country', t('col_country'))}${th('name', t('col_source'))}${th('entity', t('col_entity'))}${th('link', t('col_link'))}${th('from_avail', t('col_from'))}${th('from_dapper', t('col_dfrom'))}</tr></thead><tbody>
  ${rows.map(s => { const c = CBY[s.country], l = s.links[0]; return `<tr><td><div class="cname">${flag(c)}<span>${esc(cName(c))}${s.sub ? `<br><small style="color:var(--muted);font-weight:400">${esc(s.sub)}</small>` : ''}</span></div></td><td>${esc(s.name)}</td><td>${esc(s.entity) || '—'}</td><td>${l ? `<a class="url" href="${esc(l)}" target="_blank" rel="noopener noreferrer" title="${esc(l)}">${esc(l.replace(/^https?:\/\//, ''))}</a>${s.links.length > 1 ? ` <span class="chip">+${s.links.length - 1}</span>` : ''}` : '—'}</td><td style="white-space:nowrap">${fmtDate(s.from_avail)}</td><td style="white-space:nowrap">${fmtDate(s.from_dapper)}</td></tr>`; }).join('') || `<tr><td colspan="6" class="empty">${t('no_rows')}</td></tr>`}</tbody></table></div>
  <div class="pager"><span>${r.length} ${t('rows')}</span><span style="display:flex;gap:8px;align-items:center"><button class="btn ghost" id="pv" ${state.page === 0 ? 'disabled' : ''}>${t('prev')}</button>${t('page')} ${state.page + 1} / ${pages}<button class="btn ghost" id="nx" ${state.page >= pages - 1 ? 'disabled' : ''}>${t('next')}</button></span></div>`;
  $$('#exTable th').forEach(h => h.onclick = () => { const k = h.dataset.k; state.sortDir = state.sortKey === k ? -state.sortDir : 1; state.sortKey = k; drawTable(); });
  $('#pv').onclick = () => { state.page--; drawTable(); }; $('#nx').onclick = () => { state.page++; drawTable(); };
}
function exportRows(kind) {
  const H = lang === 'en' ? ['Country', 'Source', 'Entity', 'Link', 'Available since', 'In Dapper since'] : ['País', 'Fuente', 'Entidad', 'Enlace', 'Información desde', 'En Dapper desde'];
  const data = filtered().map(s => [(CBY[s.country] ? cName(CBY[s.country]) : s.country) + (s.sub ? ' · ' + s.sub : ''), s.name, s.entity, s.links.join('\n'), fmtDate(s.from_avail).replace('—', ''), fmtDate(s.from_dapper).replace('—', '')]);
  const stamp = new Date().toISOString().slice(0, 10), name = `dapper-fuentes-${stamp}`;
  if (kind === 'xlsx') {
    const ws = XLSX.utils.aoa_to_sheet([H, ...data]); ws['!cols'] = [{ wch: 22 }, { wch: 46 }, { wch: 40 }, { wch: 70 }, { wch: 18 }, { wch: 18 }];
    const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'Fuentes'); XLSX.writeFile(wb, name + '.xlsx');
  } else {
    const q = v => '"' + String(v).replace(/"/g, '""') + '"';
    const blob = new Blob(['\ufeff' + [H, ...data].map(r => r.map(q).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name + '.csv'; a.click(); URL.revokeObjectURL(a.href);
  }
}

/* ===== HEALTH ===== */
function renderHealth() {
  const probs = MAIN.filter(s => s.status === 'Con problemas');
  const cs = C.filter(c => STATS[c.name].total > 0);
  const rows = cs.filter(c => STATS[c.name].prob > 0).sort((a, b) => STATS[b.name].prob - STATS[a.name].prob || pct(STATS[b.name].prob, STATS[b.name].total) - pct(STATS[a.name].prob, STATS[a.name].total));
  const max = rows.length ? STATS[rows[0].name].prob : 0;
  const act = MAIN.filter(s => s.status === 'Activa').length, pend = MAIN.filter(s => s.status === 'Pendiente').length;
  const segs = [['Activa', act, 'var(--ok)'], ['Pendiente', pend, 'var(--warn)'], ['Con problemas', probs.length, 'var(--bad)']];
  let acc = 0; const R = 54, CIR = 2 * Math.PI * R, tot = MAIN.length;
  const arcs = segs.map(([k, v, col]) => { const len = v / tot * CIR, el = `<circle r="${R}" cx="70" cy="70" fill="none" stroke="${col}" stroke-width="22" stroke-dasharray="${len} ${CIR - len}" stroke-dashoffset="${-acc}" transform="rotate(-90 70 70)"/>`; acc += len; return el; }).join('');
  const ord = Object.fromEntries(C.map((c, i) => [c.name, i]));
  const list = probs.slice().sort((a, b) => ord[a.country] - ord[b.country]);

  $('#s-health').innerHTML = `
  <p class="lead">${t('health_lead')}</p>
  <div class="grid kpis">
    ${kpi(probs.length, t('h_prob'))}
    ${kpi(pct(probs.length, tot) + '%', t('h_pct') + ' (' + probs.length + '/' + tot + ')', 'gold')}
    ${kpi(rows.length, t('h_countries'))}
    ${kpi(tot - probs.length, t('h_ok'))}
  </div>
  <div class="grid two">
    <div class="card"><h3>${t('h_by_country')}</h3><p class="sub">${t('h_by_country_sub')}</p>
      ${rows.map(c => hbar(`<span class="cname">${flag(c)}${esc(cName(c))}</span>`, STATS[c.name].prob, max, `${STATS[c.name].prob} · ${pct(STATS[c.name].prob, STATS[c.name].total)}%`, 'bad')).join('') || `<div class="empty">${t('h_none')}</div>`}</div>
    <div class="card"><h3>${t('h_status')}</h3><p class="sub">&nbsp;</p><div class="donutwrap"><svg width="170" height="170" viewBox="0 0 140 140">${arcs}<text x="70" y="68" text-anchor="middle" font-size="26" font-weight="700" fill="var(--ink)">${tot}</text><text x="70" y="86" text-anchor="middle" font-size="11" fill="var(--muted)">${t('col_total')}</text></svg>
      <div class="donutlg">${segs.map(([k, v, col]) => `<div><i style="background:${col}"></i>${t('s_' + k)}: <b>${v}</b> (${pct(v, tot)}%)</div>`).join('')}</div></div></div>
  </div>
  <h4 class="block">${t('h_table')}</h4>
  <div class="card"><div class="tw"><table><thead><tr><th>${t('col_country')}</th><th>${t('col_source')}</th><th>${t('col_link')}</th><th>${t('col_status')}</th><th>${t('col_notes')}</th></tr></thead><tbody>
  ${list.map(s => { const c = CBY[s.country], l = s.links[0]; return `<tr><td><div class="cname">${flag(c)}${esc(cName(c))}</div></td><td>${esc(s.name)}</td><td>${l ? `<a class="url" href="${esc(l)}" target="_blank" rel="noopener noreferrer" title="${esc(l)}">${esc(l.replace(/^https?:\/\//, ''))}</a>` : '—'}</td><td><span class="pill Conproblemas">${t('s_Con problemas')}</span></td><td>${esc(s.notes) || '—'}</td></tr>`; }).join('') || `<tr><td colspan="5" class="empty">${t('h_none')}</td></tr>`}</tbody></table></div></div>`;
}

boot();
})();
