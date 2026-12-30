(() => {
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let lang = localStorage.getItem('dp_lang') || 'es';
let D = null, WORLD = null, cur = { line: 'pa', sec: 'geo' };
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
let C = [], CBY = {}, MAINS = { pa: [], sec: [] }, STATS = { pa: {}, sec: {} };
function derive() {
  C = D.countries; CBY = Object.fromEntries(C.map(c => [c.name, c]));
  ['pa', 'sec'].forEach(l => {
    MAINS[l] = D.sources.filter(s => s.line === l && s.gran === 'Fuente');
    const st = STATS[l] = {};
    C.forEach(c => st[c.name] = { total: 0, leg: 0, exe: 0, nat: 0, sub: 0, cities: new Set(), media: l === 'pa' ? c.media : 0, act: 0, pend: 0, prob: 0, ents: new Set() });
    D.sources.filter(s => s.line === l).forEach(s => { if (s.entity && st[s.country]) st[s.country].ents.add(s.entity); });
    MAINS[l].forEach(s => {
      const x = st[s.country]; if (!x) return;
      x.total++; if (s.component === 'Congreso') x.leg++; else if (s.component === 'Gobierno') x.exe++;
      if (s.level === 'Subnacional') { x.sub++; if (s.sub) x.cities.add(s.sub); } else x.nat++;
      if (s.status === 'Activa') x.act++; else if (s.status === 'Pendiente') x.pend++; else if (s.status === 'Con problemas') x.prob++;
    });
  });
}
const MAIN = () => MAINS[cur.line], ST = () => STATS[cur.line];
let ENT = null, ENTST = 'loading';
async function loadEnt() {
  try { const r = await fetch('/api/entities', { cache: 'no-store' }); if (r.ok) { ENT = await r.json(); ENTST = 'ok'; } else ENTST = 'off'; } catch { ENTST = 'off'; }
  if (cur.sec === 'src' && cur.line === 'pa' && D) renderSrc();
}

/* ---------- auth ---------- */
async function load(fresh) {
  const r = await fetch('/api/data' + (fresh ? '?fresh=1' : ''), { cache: 'no-store' });
  if (r.status === 401) return false;
  D = await r.json(); derive(); lastLoad = Date.now(); return true;
}
let lastLoad = 0;
document.addEventListener('visibilitychange', async () => { if (document.visibilityState === 'visible' && D && Date.now() - lastLoad > 300000) { if (await load()) { applyLang(); renderCurrent(); } } });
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
  if (!WORLD) WORLD = await (await fetch('/vendor/world50.json')).json();
  renderAll(); loadEnt();
}

/* ---------- idioma / tema / menú ---------- */
const secTitle = () => `${t('t_' + cur.line)} · ${t('t_' + cur.sec)}`;
function applyLang() {
  document.documentElement.lang = lang;
  $$('[data-i]').forEach(el => el.textContent = t(el.dataset.i));
  $$('.seg button[data-l]').forEach(b => b.classList.toggle('on', b.dataset.l === lang));
  $('#chatIn').placeholder = t('chat_ph');
  $('#logoutBtn').title = t('exit');
  $('#secTitle').textContent = secTitle();
  if (D) {
    const when = D.synced ? new Date(D.synced).toLocaleString(lang === 'en' ? 'en-US' : 'es-CO', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : fmtDate(D.generated);
    $('#updated').innerHTML = `<div>${D.live ? '<span class="live"></span>' + t('live') : t('snapshot')}</div><div class="upd">${t('last_upd')}: ${when}</div><button class="btn ghost sm" id="refreshBtn">${t('refresh')}</button>`;
    $('#refreshBtn').onclick = async e => { e.target.disabled = true; e.target.textContent = '…'; if (await load(true)) { applyLang(); renderCurrent(); } };
  }
}
function setLang(l) { lang = l; localStorage.setItem('dp_lang', l); applyLang(); if (D) renderAll(); }
$$('.seg button[data-l]').forEach(b => b.onclick = () => setLang(b.dataset.l));
function setTheme(th) { document.documentElement.dataset.theme = th; localStorage.setItem('dp_theme', th); $('#themeBtn').innerHTML = th === 'dark' ? SUN : MOON; }
$('#themeBtn').onclick = () => setTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');
const mobile = () => innerWidth <= 900;
$('#toggleSide').onclick = () => $('#app').classList.toggle('collapsed');
$('#backdrop').onclick = () => $('#app').classList.remove('collapsed');
let wasMobile = mobile();
addEventListener('resize', () => { if (mobile() !== wasMobile) { wasMobile = mobile(); $('#app').classList.remove('collapsed'); } });
function go(line, sec) {
  if (line !== cur.line) { state.sel.clear(); state.comp = ''; state.type = ''; state.q = ''; state.page = 0; state.sortKey = 'country'; state.sortDir = 1; }
  cur = { line, sec };
  $$('.nav').forEach(x => x.classList.toggle('active', x.dataset.line === line && x.dataset.sec === sec));
  $$('.section').forEach(s => s.classList.toggle('active', s.id === 's-' + sec));
  $('#secTitle').textContent = secTitle();
  if (mobile()) $('#app').classList.remove('collapsed');
  renderCurrent(); window.scrollTo(0, 0);
}
$$('.nav').forEach(n => n.onclick = () => go(n.dataset.line, n.dataset.sec));

/* ---------- chat (empuja el contenido) ---------- */
const msgs = $('#msgs');
function addMsg(txt, who) { const d = document.createElement('div'); d.className = 'msg ' + who; d.textContent = txt; msgs.appendChild(d); msgs.scrollTop = 1e9; }
function chatInit() {
  msgs.innerHTML = ''; addMsg(t('chat_hi'), 'bot');
  const s = document.createElement('div'); s.className = 'sugg';
  s.innerHTML = `<button>${esc(t('s1'))}</button><button>${esc(t('s2'))}</button>`;
  $$('button', s).forEach(b => b.onclick = () => ask(b.textContent)); msgs.appendChild(s);
}
function ask(q) { addMsg(q, 'me'); setTimeout(() => addMsg(t('chat_soon'), 'bot'), 400); }
$('#fab').onclick = () => { document.body.classList.add('chat-open'); $('#drawer').classList.add('open'); if (!msgs.children.length) chatInit(); setTimeout(() => dispatchEvent(new Event('resize')), 300); };
$('#closeChat').onclick = () => { document.body.classList.remove('chat-open'); $('#drawer').classList.remove('open'); };
$('#chatForm').onsubmit = e => { e.preventDefault(); const v = $('#chatIn').value.trim(); if (v) { ask(v); $('#chatIn').value = ''; } };

/* ---------- tooltip ---------- */
const tip = $('#tip'); let tipT;
function showTip(e, html) { tip.innerHTML = html; tip.style.display = 'block'; tip.style.left = Math.max(8, Math.min(e.clientX + 14, innerWidth - 250)) + 'px'; tip.style.top = (e.clientY + 14) + 'px'; clearTimeout(tipT); }
function hideTip() { tip.style.display = 'none'; }

/* ---------- render ---------- */
function renderCurrent() {
  const r = { geo: renderGeo, src: renderSrc, health: renderHealth }[cur.sec]; r();
}
function renderAll() { applyLang(); go(cur.line, cur.sec); if (msgs.children.length) chatInit(); }
const kpi = (v, l, cls = '') => `<div class="card kpi ${cls}"><div class="v">${v}</div><div class="l">${l}</div></div>`;
const hbar = (label, val, max, right, cls = '') => `<div class="hbar ${cls}"><div>${label}</div><div class="t"><b style="width:${max ? Math.max(val / max * 100, val ? 2 : 0) : 0}%"></b></div><div class="n">${right}</div></div>`;
const pct = (a, b) => b ? Math.round(a / b * 100) : 0;
const cflag = n => CBY[n] ? flag(CBY[n]) : '';
const cn = n => CBY[n] ? cName(CBY[n]) : n;
const state = { sel: new Set(), comp: '', type: '', q: '', page: 0, sortKey: 'country', sortDir: 1 };
const urlA = l => l ? `<a class="url" href="${esc(l)}" target="_blank" rel="noopener noreferrer" title="${esc(l)}">${esc(l.replace(/^https?:\/\//, ''))}</a>` : '—';
const todayISO = () => new Date().toISOString().slice(0, 10);

/* ===== GEO ===== */
function renderGeo() {
  const el = $('#s-geo'); const sec = cur.line === 'sec';
  const by = s => C.filter(c => c.status === s);
  const regions = [...new Set(C.map(c => c.region))];
  const regLabel = c => lang === 'en' ? c.region_en : c.region;
  const mapBlock = (sub, legend) => `<div class="card"><h3>${t('map_title')}</h3><p class="sub">${sub}</p>
    <div class="presets" id="presets"><button data-p="world">${t('z_world')}</button><button data-p="latam">${t('z_latam')}</button><button data-p="sea">${t('z_sea')}</button></div>
    <div class="mapwrap" id="mapwrap"></div><div class="legend">${legend}</div></div>`;

  if (sec) {
    const S = STATS.sec, cs = C.filter(c => S[c.name].total > 0);
    const cities = new Set(); cs.forEach(c => S[c.name].cities.forEach(x => cities.add(x)));
    const rows = cs.map(c => { const s = S[c.name]; return `<tr><td><div class="cname">${flag(c)}${esc(cName(c))}</div></td><td class="num"><b>${s.total}</b></td><td class="num">${s.nat}</td><td class="num">${s.sub}</td><td>${[...s.cities].map(x => `<span class="chip">${esc(x)}</span>`).join(' ') || '—'}</td></tr>`; }).join('');
    el.innerHTML = `<p class="lead">${t('sec_geo_lead')}</p>
    <div class="grid kpis">${kpi(cs.length, t('k_sec_countries'))}${kpi(cities.size, t('k_sec_cities'), 'gold')}${kpi(MAINS.sec.length, t('k_sec_src'))}</div>
    ${mapBlock(t('sec_map_sub'), `<span><i style="background:var(--st-launched)"></i>${t('st_sec')} (${cs.length})</span>`)}
    <h4 class="block">${t('sec_cov_title')}</h4>
    <div class="card"><div class="tw"><table><thead><tr><th>${t('col_country')}</th><th class="num">${t('col_total')}</th><th class="num">${t('col_national')}</th><th class="num">${t('col_sub')}</th><th>${t('col_cities')}</th></tr></thead><tbody>${rows}</tbody></table></div></div>`;
    drawMap(c => S[c.name].total > 0 ? 'Lanzado' : '', c => `<b>${flag(c)} ${esc(cName(c))}</b><br>${S[c.name].total} ${t('src_n')}`, c => S[c.name].total > 0);
    return;
  }
  const dated = C.filter(c => c.launch && c.status === 'Lanzado').sort((a, b) => a.launch.localeCompare(b.launch));
  const groups = []; dated.forEach(c => { const g = groups.find(g => g.d === c.launch); g ? g.cs.push(c) : groups.push({ d: c.launch, cs: [c] }); });
  const regRows = regions.map(r => {
    const cs = C.filter(c => c.region === r), name = regLabel(cs[0]);
    const n = s => cs.filter(c => c.status === s).length;
    return `<tr><td><b>${esc(name)}</b></td><td class="num">${n('Lanzado')}</td><td class="num">${n('Lista de espera')}</td><td class="num">${n('Discovery')}</td><td class="num">${n('No viable')}</td><td class="num"><b>${cs.length}</b></td></tr>`;
  }).join('');
  const soon = by('Lista de espera').sort((a, b) => (a.eta || '9').localeCompare(b.eta || '9') || a.name.localeCompare(b.name));
  const etaTxt = d => d ? new Date(d + 'T00:00:00Z').toLocaleDateString(lang === 'en' ? 'en-US' : 'es-CO', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }) : t('soon_tbd');

  el.innerHTML = `
  <p class="lead">${t('geo_lead')}</p>
  <div class="grid kpis">
    ${kpi(by('Lanzado').length, t('k_launched') + '<br><small>' + t('k_launched_l') + '</small>')}
    ${kpi(soon.length, t('k_wait'), 'gold')}
    ${kpi(by('Discovery').length, t('k_disc'))}
    ${kpi(by('No viable').length, t('k_no'))}
    ${kpi(regions.length, t('k_regions') + '<br><small>' + t('k_regions_l') + '</small>')}
  </div>
  ${soon.length ? `<div class="card soon"><h3>${t('soon_title')}</h3><p class="sub">${t('soon_sub')}</p>
    <div class="soon-list">${soon.map(c => `<div class="soon-item">${flag(c)}<div><b>${esc(cName(c))}</b><div class="soon-eta">${t('soon_eta')}: <strong>${etaTxt(c.eta)}*</strong></div></div></div>`).join('')}</div>
    <p class="soon-note">${t('soon_note')}</p></div>` : ''}
  ${mapBlock(t('map_sub'), ['Lanzado', 'Lista de espera', 'Discovery', 'No viable'].map(s => `<span><i style="background:var(--st-${{ 'Lanzado': 'launched', 'Lista de espera': 'wait', 'Discovery': 'disc', 'No viable': 'no' }[s]})"></i>${t('st_' + s)} (${by(s).length})</span>`).join(''))}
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
  const tipHtml = c => `<b>${flag(c)} ${esc(cName(c))}</b><br>${t('st_' + c.status)}${c.launch ? ' · ' + fmtDate(c.launch) : (c.eta ? ' · ETA ' + fmtDate(c.eta) + '*' : '')}<br>${STATS.pa[c.name].total} ${t('src_n')}`;
  drawMap(c => STCLASS[c.status], tipHtml, c => true); drawCum(groups);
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

/* ---- mapa mundi con zoom ---- */
const LBL_OFF = { // etiquetas con línea guía al hacer zoom (dx, dy en px a escala 1000 de ancho)
  GT: [-62, -14], SV: [-62, 12], HN: [30, -52], NI: [-66, 40], CR: [-84, 62], PA: [-30, 54], BZ: [24, -58], DO: [22, -26], GY: [38, -14], UY: [38, 24], EC: [-62, 8], CL: [-46, 4], PY: [40, 0], BO: [-10, 0], CO: [-78, -2], VE: [36, -30], PE: [-40, 10], MX: [-44, 14], AR: [-34, 30] };
const PRESETS = { world: null, latam: [[-118, 33], [-34, -56]], sea: [[95, 10], [121, -2]] };
let mapState = null;
function drawMap(classOf, tipOf, hasLabel) {
  const wrap = $('#mapwrap'); if (!wrap) return;
  const narrow = wrap.clientWidth < 620, W = 1000, H = narrow ? 700 : 520;
  const fs = Math.min(narrow ? 22 : 26, Math.max(12, 12 * 1000 / Math.max(wrap.clientWidth, 320)));
  const all = topojson.feature(WORLD, WORLD.objects.countries).features.filter(f => +f.id !== 10);
  const byNum = Object.fromEntries(C.filter(c => c.num).map(c => [c.num, c]));
  const proj = d3.geoNaturalEarth1().fitExtent([[6, 6], [W - 6, H - 6]], { type: 'FeatureCollection', features: all });
  const path = d3.geoPath(proj);
  let paths = '';
  all.forEach(f => { const c = byNum[+f.id]; const d = path(f); if (!d) return;
    if (c) { const cls = classOf(c); paths += `<path class="cty ${cls || 'none'}" data-c="${esc(c.name)}" d="${d}"${cls ? '' : ' style="fill:var(--land);cursor:default"'}/>`; }
    else paths += `<path class="land" d="${d}"/>`; });
  const labFeats = all.filter(f => byNum[+f.id] && hasLabel(byNum[+f.id]));
  const info = labFeats.map(f => { const c = byNum[+f.id]; let g = f.geometry, best = f;
    if (g.type === 'MultiPolygon') { let a = -1; g.coordinates.forEach(co => { const pg = { type: 'Polygon', coordinates: co }, ar = d3.geoArea(pg); if (ar > a) { a = ar; best = { type: 'Feature', geometry: pg }; } }); }
    const [cx, cy] = path.centroid(best), [[x0], [x1]] = path.bounds(best); return { c, cx, cy, bw: x1 - x0 }; });
  wrap.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img"><rect class="sea" width="${W}" height="${H}"/><g id="zg">${paths}</g><g id="lg">${info.map((o, i) => `<g class="lb" data-i="${i}" style="display:none"><path class="leader"/><circle r="2.4" fill="var(--ink)"/><text class="lbl">${esc(cName(o.c))}</text></g>`).join('')}</g></svg>
  <div class="maptools"><button class="zbtn" data-z="in" aria-label="+">+</button><button class="zbtn" data-z="out" aria-label="−">−</button></div><div class="maphint">${t('z_hint')}</div>`;
  const svg = d3.select(wrap).select('svg'), g = svg.select('#zg');
  const bounds = key => { if (key === 'focus') { const [[bx0, by0], [bx1, by1]] = path.bounds({ type: 'FeatureCollection', features: labFeats }), k = Math.min(6, .55 / Math.max((bx1 - bx0) / W, (by1 - by0) / H));
      return d3.zoomIdentity.translate(W / 2 - k * (bx0 + bx1) / 2, H / 2 - k * (by0 + by1) / 2).scale(k); }
    const b = PRESETS[key]; if (!b) return d3.zoomIdentity; const [a, c2] = [proj(b[0]), proj(b[1])];
    const dx = Math.abs(c2[0] - a[0]), dy = Math.abs(c2[1] - a[1]), k = Math.min(40, .92 / Math.max(dx / W, dy / H));
    return d3.zoomIdentity.translate(W / 2 - k * (a[0] + c2[0]) / 2, H / 2 - k * (a[1] + c2[1]) / 2).scale(k); };
  const offScale = fs / 12 * .72;
  const lbs = wrap.querySelectorAll('.lb');
  function upd(tr) {
    const k = tr.k;
    g.selectAll('path').attr('stroke-width', k > 1 ? .8 / Math.sqrt(k) : .8);
    info.forEach((o, i) => { const el = lbs[i], [px, py] = tr.apply([o.cx, o.cy]), textW = cName(o.c).length * fs * .56, wpx = o.bw * k;
      const inside = o.c.iso2 !== 'cl' && wpx >= textW * 1.3, off = LBL_OFF[o.c.iso2.toUpperCase()] || [34, -22];
      const onScr = px > -20 && px < W + 20 && py > -20 && py < H + 20;
      const txt = el.querySelector('text'), ld = el.querySelector('.leader'), dot = el.querySelector('circle');
      txt.style.fontSize = fs + 'px';
      if (!onScr) { el.style.display = 'none'; return; }
      if (inside || (k < 2.2 && wpx >= 14 && false)) { el.style.display = ''; ld.style.display = dot.style.display = 'none'; txt.setAttribute('x', px); txt.setAttribute('y', py + fs * .35); txt.setAttribute('text-anchor', 'middle');
        txt.setAttribute('class', 'lbl' + (classOf(o.c) === 'Lanzado' || classOf(o.c) === 'Noviable' ? ' on-dark' : '')); }
      else if (k >= (narrow ? 3.4 : 1.6)) { const dx = off[0] * offScale, dy = off[1] * offScale, tx = px + dx, ty = py + dy; el.style.display = ''; ld.style.display = dot.style.display = '';
        ld.setAttribute('d', `M${px},${py}L${tx},${ty}`); dot.setAttribute('cx', px); dot.setAttribute('cy', py);
        txt.setAttribute('x', tx + (dx < 0 ? -4 : 4)); txt.setAttribute('y', ty + fs * .35); txt.setAttribute('text-anchor', dx < 0 ? 'end' : 'start'); txt.setAttribute('class', 'lbl'); }
      else el.style.display = 'none'; });
  }
  const zoom = d3.zoom().scaleExtent([1, 40]).extent([[0, 0], [W, H]]).translateExtent([[0, 0], [W, H]])
    .filter(e => e.type === 'wheel' ? (e.ctrlKey || e.metaKey) : e.type.startsWith('touch') ? (e.touches && e.touches.length >= 2) : !e.button)
    .on('zoom', e => { g.attr('transform', e.transform); upd(e.transform); if (e.sourceEvent) $$('#presets button').forEach(b => b.classList.remove('on')); });
  svg.call(zoom).on('dblclick.zoom', null);
  const setPreset = (key, anim = true) => { $$('#presets button').forEach(b => b.classList.toggle('on', b.dataset.p === key)); const tr = bounds(key); (anim ? svg.transition().duration(700) : svg).call(zoom.transform, tr); };
  $$('#presets button').forEach(b => b.onclick = () => setPreset(b.dataset.p));
  $$('.zbtn', wrap).forEach(b => b.onclick = () => svg.transition().duration(300).call(zoom.scaleBy, b.dataset.z === 'in' ? 1.7 : 1 / 1.7));
  $$('.cty:not(.none)', wrap).forEach(p => { const c = CBY[p.dataset.c];
    p.onmousemove = e => showTip(e, tipOf(c)); p.onmouseleave = hideTip;
    p.onclick = e => { showTip(e, tipOf(c)); tipT = setTimeout(hideTip, 2600); }; });
  const fit = narrow ? 'latam' : 'world';
  if (cur.line === 'sec') setPreset('focus', false); else setPreset(fit, false);
  upd(d3.zoomTransform(svg.node()));
}

/* ===== SOURCES ===== */
function entCard(pp) {
  const head = `<h3>${t('ent_title')}</h3><p class="sub">${t('ent_sub')}</p>`;
  if (ENTST !== 'ok') return `<div class="card" style="margin-top:18px">${head}<div class="empty">${ENTST === 'loading' ? '…' : t('ent_off')}</div></div>`;
  const rows = C.filter(c => ENT.stats[c.name] && ENT.stats[c.name].total > 0).sort((a, b) => ENT.stats[b.name].total - ENT.stats[a.name].total);
  const T = rows.reduce((a, c) => { const x = ENT.stats[c.name]; a.total += x.total; a.actos += x.actos; a.consultas += x.consultas; a.ambos += x.ambos; return a; }, { total: 0, actos: 0, consultas: 0, ambos: 0 });
  const tr = rows.map(c => { const x = ENT.stats[c.name]; return `<tr><td><div class="cname">${flag(c)}${esc(cName(c))}</div></td><td class="num"><b>${x.total}</b></td><td class="num">${pp(x.actos, x.total)}</td><td class="num">${pp(x.consultas, x.total)}</td><td class="num">${pp(x.ambos, x.total)}</td></tr>`; }).join('');
  return `<div class="card" style="margin-top:18px">${head}<div class="tw"><table><thead><tr><th>${t('col_country')}</th><th class="num">${t('col_ent_total')}</th><th class="num">${t('col_acts')}</th><th class="num">${t('col_cons')}</th><th class="num">${t('col_both')}</th></tr></thead><tbody>${tr}</tbody>
    <tfoot><tr><td><b>${t('col_total')}</b></td><td class="num"><b>${T.total}</b></td><td class="num"><b>${pp(T.actos, T.total)}</b></td><td class="num"><b>${pp(T.consultas, T.total)}</b></td><td class="num"><b>${pp(T.ambos, T.total)}</b></td></tr></tfoot></table></div>
    <p class="sub" style="margin:10px 2px 0">${t('ent_note_db')}${ENT.unmatched && ENT.unmatched.length ? ' · ' + esc(ENT.unmatched.join(', ')) : ''}</p></div>
    ${ENT.list ? `<h4 class="block">${t('ent_ex_title')}</h4><div class="card"><p class="sub">${t('ent_ex_sub')}</p><div id="entExplorer"></div></div>` : ''}`;
}
/* explorador de entidades */
const es = { sel: new Set(), type: '', q: '', page: 0 };
const entTypeName = k => k === 'a' ? typeName('Actos administrativos') : typeName('Consultas públicas');
const entFiltered = () => { const q = es.q.toLowerCase(); return ENT.list.filter(r => (!es.sel.size || es.sel.has(r[0])) && (!es.type || r[2] === es.type) && (!q || r[1].toLowerCase().includes(q))); };
function renderEntExplorer() {
  const ex = $('#entExplorer'); if (!ex || !ENT || !ENT.list) return;
  const names = C.filter(c => ENT.list.some(r => r[0] === c.name));
  const label = !es.sel.size ? t('all') : es.sel.size <= 2 ? [...es.sel].map(n => cn(n)).join(', ') : `${es.sel.size} ${t('countries_sel')}`;
  ex.innerHTML = `<div class="toolbar">
    <div class="ms"><button class="ms-btn" id="enBtn"><span>${esc(label)}</span><span>▾</span></button><div class="ms-pop hidden" id="enPop">
      <label><input type="checkbox" id="enAll" ${!es.sel.size ? 'checked' : ''}><b>${t('all')}</b></label>
      ${names.map(c => `<label><input type="checkbox" class="enC" value="${esc(c.name)}" ${es.sel.has(c.name) ? 'checked' : ''}>${flag(c)}${esc(cName(c))}</label>`).join('')}</div></div>
    <select id="enType"><option value="">${t('f_type')}: ${t('all')}</option><option value="a" ${es.type === 'a' ? 'selected' : ''}>${esc(entTypeName('a'))}</option><option value="c" ${es.type === 'c' ? 'selected' : ''}>${esc(entTypeName('c'))}</option></select>
    <input type="search" id="enQ" placeholder="${t('f_search')}" value="${esc(es.q)}"><span style="flex:1"></span>
    <button class="btn ghost" id="enCsv">${t('exp_csv')}</button><button class="btn ghost" id="enXlsx">${t('exp_xlsx')}</button></div><div id="enTable"></div>`;
  $('#enBtn').onclick = e => { e.stopPropagation(); $('#enPop').classList.toggle('hidden'); };
  $('#enPop').onclick = e => e.stopPropagation();
  $('#enAll').onchange = () => { es.sel.clear(); es.page = 0; renderEntExplorer(); $('#enPop').classList.remove('hidden'); };
  $$('.enC').forEach(i => i.onchange = () => { i.checked ? es.sel.add(i.value) : es.sel.delete(i.value); es.page = 0; renderEntExplorer(); $('#enPop').classList.remove('hidden'); });
  $('#enType').onchange = e => { es.type = e.target.value; es.page = 0; drawEntTable(); };
  $('#enQ').oninput = e => { es.q = e.target.value; es.page = 0; drawEntTable(); };
  $('#enCsv').onclick = () => exportEnt('csv'); $('#enXlsx').onclick = () => exportEnt('xlsx');
  drawEntTable();
}
document.addEventListener('click', () => $('#enPop') && $('#enPop').classList.add('hidden'));
function drawEntTable() {
  const r = entFiltered(), PS = 25, pages = Math.max(1, Math.ceil(r.length / PS)); es.page = Math.min(es.page, pages - 1);
  const rows = r.slice(es.page * PS, es.page * PS + PS);
  $('#enTable').innerHTML = `<div class="tw"><table><thead><tr><th>${t('col_country')}</th><th>${t('f_type')}</th><th>${t('col_ent_name')}</th></tr></thead><tbody>
  ${rows.map(x => `<tr><td><div class="cname">${cflag(x[0])}${esc(cn(x[0]))}</div></td><td>${esc(entTypeName(x[2]))}</td><td>${esc(x[1])}</td></tr>`).join('') || `<tr><td colspan="3" class="empty">${t('no_rows')}</td></tr>`}</tbody></table></div>
  <div class="pager"><span>${r.length} ${t('rows')}</span><span style="display:flex;gap:8px;align-items:center"><button class="btn ghost" id="enPv" ${es.page === 0 ? 'disabled' : ''}>${t('prev')}</button>${t('page')} ${es.page + 1} / ${pages}<button class="btn ghost" id="enNx" ${es.page >= pages - 1 ? 'disabled' : ''}>${t('next')}</button></span></div>`;
  $('#enPv').onclick = () => { es.page--; drawEntTable(); }; $('#enNx').onclick = () => { es.page++; drawEntTable(); };
}
function exportEnt(kind) {
  const H = [t('col_country'), t('f_type'), t('col_ent_name')];
  const data = entFiltered().map(x => [cn(x[0]), entTypeName(x[2]), x[1]]), name = `dapper-entidades-${new Date().toISOString().slice(0, 10)}`;
  if (kind === 'xlsx') { const ws = XLSX.utils.aoa_to_sheet([H, ...data]); ws['!cols'] = [{ wch: 22 }, { wch: 26 }, { wch: 70 }]; const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'Entidades'); XLSX.writeFile(wb, name + '.xlsx'); }
  else { const q = v => '"' + String(v).replace(/"/g, '""') + '"'; const blob = new Blob(['\ufeff' + [H, ...data].map(r => r.map(q).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' }); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name + '.csv'; a.click(); URL.revokeObjectURL(a.href); }
}
function renderSrc() {
  const sec = cur.line === 'sec', M = MAIN(), S = ST();
  const total = M.length, act = M.filter(s => s.status === 'Activa').length, pend = M.filter(s => s.status === 'Pendiente').length;
  const cs = C.filter(c => S[c.name].total > 0);
  const rows = cs.slice().sort((a, b) => S[b.name].total - S[a.name].total);
  const maxT = Math.max(1, ...rows.map(c => S[c.name].total));
  const mediaTotal = sec ? 0 : C.reduce((a, c) => a + c.media, 0);
  const leg = M.filter(s => s.component === 'Congreso').length, exe = M.filter(s => s.component === 'Gobierno').length;
  const types = {}; M.forEach(s => types[s.type] = (types[s.type] || 0) + 1);
  const typeRows = Object.entries(types).sort((a, b) => b[1] - a[1]);
  const pctRows = rows.slice().sort((a, b) => pct(S[b.name].act, S[b.name].total) - pct(S[a.name].act, S[a.name].total));
  const withD = M.filter(s => s.from_avail && s.from_dapper), full = withD.filter(s => s.from_avail === s.from_dapper).length, red = withD.length - full, none = M.length - withD.length;
  const entN = (n, s) => ENT && ENT.stats[n] ? ENT.stats[n].total : (ENTST === 'ok' ? '—' : (s.ents.size || '—'));
  const pp = (a, b) => `${a}<span class="pc">${pct(a, b)}%</span>`;

  const trPA = rows.map(c => { const s = S[c.name], p = pct(s.act, s.total); return `<tr><td><div class="cname">${flag(c)}${esc(cName(c))}</div></td><td class="num"><b>${s.total}</b></td><td class="num">${pp(s.leg, s.total)}</td><td class="num">${pp(s.exe, s.total)}</td><td class="num">${s.media}</td><td class="num">${s.act}</td><td class="num">${s.pend}</td><td><div style="display:flex;align-items:center;gap:8px"><div class="bar"><b style="width:${p}%"></b></div><span class="num" style="width:36px;text-align:right">${p}%</span></div></td><td class="num">${entN(c.name, s)}</td></tr>`; }).join('');
  const trSEC = rows.map(c => { const s = S[c.name], p = pct(s.act, s.total); return `<tr><td><div class="cname">${flag(c)}${esc(cName(c))}</div></td><td class="num"><b>${s.total}</b></td><td class="num">${pp(s.nat, s.total)}</td><td class="num">${pp(s.sub, s.total)}</td><td class="num">${s.act}</td><td class="num">${s.pend}</td><td><div style="display:flex;align-items:center;gap:8px"><div class="bar"><b style="width:${p}%"></b></div><span class="num" style="width:36px;text-align:right">${p}%</span></div></td><td>${[...s.cities].map(x => `<span class="chip">${esc(x)}</span>`).join(' ') || '—'}</td></tr>`; }).join('');
  const tablePA = `<thead><tr><th>${t('col_country')}</th><th class="num">${t('col_total_pct')}</th><th class="num">${t('col_leg')}</th><th class="num">${t('col_exe')}</th><th class="num">${t('col_media')}</th><th class="num">${t('col_active')}</th><th class="num">${t('col_pend')}</th><th>${t('col_pct')}</th><th class="num">${t('col_ent')}</th></tr></thead><tbody>${trPA}</tbody>
    <tfoot><tr><td><b>${t('col_total')}</b></td><td class="num"><b>${total}</b></td><td class="num"><b>${pp(leg, total)}</b></td><td class="num"><b>${pp(exe, total)}</b></td><td class="num"><b>${mediaTotal}</b></td><td class="num"><b>${act}</b></td><td class="num"><b>${pend}</b></td><td></td><td></td></tr></tfoot>`;
  const nat = M.filter(s => s.level !== 'Subnacional').length, sub = total - nat;
  const tableSEC = `<thead><tr><th>${t('col_country')}</th><th class="num">${t('col_total')}</th><th class="num">${t('col_national')}</th><th class="num">${t('col_sub')}</th><th class="num">${t('col_active')}</th><th class="num">${t('col_pend')}</th><th>${t('col_pct')}</th><th>${t('col_cities')}</th></tr></thead><tbody>${trSEC}</tbody>
    <tfoot><tr><td><b>${t('col_total')}</b></td><td class="num"><b>${total}</b></td><td class="num"><b>${pp(nat, total)}</b></td><td class="num"><b>${pp(sub, total)}</b></td><td class="num"><b>${act}</b></td><td class="num"><b>${pend}</b></td><td></td><td></td></tr></tfoot>`;

  const datesCard = `<div class="card"><h3>${t('v_title')}</h3><p class="sub">${t('dates_sub')}</p>
    <div class="kpi"><div class="v">${pct(withD.length, M.length)}%</div><div class="l">${t('v_done')} (${withD.length}/${M.length})</div></div>
    <div class="vbar"><b style="width:${pct(full, M.length)}%;background:var(--ok)"></b><b style="width:${pct(red, M.length)}%;background:var(--gold)"></b></div>
    <div class="tri">
      <div class="full"><div class="n">${full}</div><div class="p">${pct(full, M.length)}%</div><div class="l">${t('v_full')}</div><small>${t('v_full_l')}</small></div>
      <div class="red"><div class="n">${red}</div><div class="p">${pct(red, M.length)}%</div><div class="l">${t('v_red')}</div><small>${t('v_red_l')}</small></div>
      <div class="none"><div class="n">${none}</div><div class="p">${pct(none, M.length)}%</div><div class="l">${t('v_none')}</div><small>${t('v_none_l')}</small></div>
    </div></div>`;

  $('#s-src').innerHTML = `
  <p class="lead">${sec ? t('sec_src_lead') : t('src_lead')}</p>
  <div class="grid kpis">
    ${kpi(total, t('k_total') + '<br><small>' + (sec ? t('k_sec_src') : t('k_total_l')) + '</small>')}
    ${kpi(act, t('k_active'))}
    ${kpi(pend, t('k_pending') + '<br><small>' + t('k_pending_l') + '</small>', 'gold')}
    ${kpi(cs.length, t('k_countries'))}
  </div>
  <div class="card"><h3>${t('by_country')}</h3><p class="sub">${t('by_country_sub')}</p>
    <div class="tw"><table>${sec ? tableSEC : tablePA}</table></div>
    ${sec ? '' : `<p class="sub" style="margin:10px 2px 0">${ENTST === 'ok' ? t('ent_note_db') : t('ent_note')}</p>`}
  </div>
  ${sec ? '' : entCard(pp)}
  <div class="grid two" style="margin-top:18px">
    <div class="card"><h3>${t('ch_total')}</h3><p class="sub">&nbsp;</p>${rows.map(c => hbar(`<span class="cname">${flag(c)}${esc(cName(c))}</span>`, S[c.name].total, maxT, S[c.name].total)).join('')}</div>
    <div class="card"><h3>${t('ch_pct')}</h3><p class="sub">${t('ch_pct_sub')}</p>${pctRows.map(c => hbar(`<span class="cname">${flag(c)}${esc(cName(c))}</span>`, pct(S[c.name].act, S[c.name].total), 100, pct(S[c.name].act, S[c.name].total) + '%', 'gold')).join('')}</div>
  </div>
  <div class="grid two" style="margin-top:18px">
    <div class="card"><h3>${t('ch_type')}</h3><p class="sub">&nbsp;</p>${typeRows.map(([k, v]) => hbar(esc(typeName(k)), v, typeRows[0][1], v)).join('')}</div>
    <div class="grid" style="align-content:start">
      ${sec ? '' : `<div class="card"><h3>${t('ch_comp')}</h3><p class="sub">&nbsp;</p>${[[t('c_leg'), leg], [t('c_exe'), exe], [t('col_media'), mediaTotal]].map(([k, v]) => hbar(k, v, Math.max(leg, exe, mediaTotal), v)).join('')}</div>`}
      ${datesCard}
    </div>
  </div>
  <h4 class="block">${t('ex_title')}</h4>
  <div class="card"><p class="sub">${t('ex_sub')}</p><div id="explorer"></div></div>`;
  renderExplorer(); renderEntExplorer();
}
/* explorador */
function filtered() {
  const q = state.q.toLowerCase();
  let r = D.sources.filter(s => s.line === cur.line && (!state.sel.size || state.sel.has(s.country)) && (!state.comp || s.component === state.comp) && (!state.type || s.type === state.type) &&
    (!q || (s.name + ' ' + s.entity + ' ' + s.country + ' ' + s.sub + ' ' + s.links.join(' ')).toLowerCase().includes(q)));
  const k = state.sortKey, d = state.sortDir;
  const val = s => ({ country: s.country, name: s.name, entity: s.entity, from_avail: s.from_avail, from_dapper: s.from_dapper, link: s.links[0] || '' }[k] || '');
  const order = Object.fromEntries(C.map((c, i) => [c.name, i]));
  r.sort((a, b) => k === 'country' ? ((order[a.country] - order[b.country]) || a.id.localeCompare(b.id)) * d : val(a).localeCompare(val(b)) * d);
  return r;
}
function renderExplorer() {
  const ex = $('#explorer'), PS = 25;
  const names = C.filter(c => D.sources.some(s => s.line === cur.line && s.country === c.name));
  const types = [...new Set(D.sources.filter(s => s.line === cur.line).map(s => s.type))].sort();
  const label = !state.sel.size ? t('all') : state.sel.size <= 2 ? [...state.sel].map(n => cName(CBY[n])).join(', ') : `${state.sel.size} ${t('countries_sel')}`;
  ex.innerHTML = `<div class="toolbar">
    <div class="ms"><button class="ms-btn" id="msBtn"><span>${esc(label)}</span><span>▾</span></button><div class="ms-pop hidden" id="msPop">
      <label><input type="checkbox" id="msAll" ${!state.sel.size ? 'checked' : ''}><b>${t('all')}</b></label>
      ${names.map(c => `<label><input type="checkbox" class="msC" value="${esc(c.name)}" ${state.sel.has(c.name) ? 'checked' : ''}>${flag(c)}${esc(cName(c))}</label>`).join('')}</div></div>
    ${cur.line === 'pa' ? `<select id="fComp"><option value="">${t('f_comp')}: ${t('all')}</option><option value="Congreso" ${state.comp === 'Congreso' ? 'selected' : ''}>${t('c_leg')}</option><option value="Gobierno" ${state.comp === 'Gobierno' ? 'selected' : ''}>${t('c_exe')}</option></select>` : ''}
    <select id="fType"><option value="">${t('f_type')}: ${t('all')}</option>${types.map(x => `<option value="${esc(x)}" ${state.type === x ? 'selected' : ''}>${esc(typeName(x))}</option>`).join('')}</select>
    <input type="search" id="fQ" placeholder="${t('f_search')}" value="${esc(state.q)}">
    <span style="flex:1"></span>
    <button class="btn ghost" id="expCsv">${t('exp_csv')}</button><button class="btn ghost" id="expXlsx">${t('exp_xlsx')}</button></div>
    <div id="exTable"></div>`;
  $('#msBtn').onclick = e => { e.stopPropagation(); $('#msPop').classList.toggle('hidden'); };
  $('#msPop').onclick = e => e.stopPropagation();
  $('#msAll').onchange = () => { state.sel.clear(); state.page = 0; renderExplorer(); $('#msPop').classList.remove('hidden'); };
  $$('.msC').forEach(i => i.onchange = () => { i.checked ? state.sel.add(i.value) : state.sel.delete(i.value); state.page = 0; renderExplorer(); $('#msPop').classList.remove('hidden'); });
  if ($('#fComp')) $('#fComp').onchange = e => { state.comp = e.target.value; state.page = 0; drawTable(); };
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
  const stamp = new Date().toISOString().slice(0, 10), name = `dapper-fuentes-${cur.line}-${stamp}`;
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
const hs = { st: 'all', period: 'all', from: '', to: '', country: '' };
function periodRange() {
  const now = new Date(), iso = d => d.toISOString().slice(0, 10), back = n => { const d = new Date(); d.setDate(d.getDate() - n); return iso(d); };
  if (hs.period === '30') return [back(30), '9999']; if (hs.period === '90') return [back(90), '9999'];
  if (hs.period === 'year') return [now.getFullYear() + '-01-01', '9999'];
  if (hs.period === 'custom') return [hs.from || '0000', hs.to || '9999'];
  return null;
}
function filteredProblems() {
  const rng = periodRange(), today = todayISO();
  return D.problems.filter(p => p.line === cur.line && (!hs.country || p.country === hs.country) &&
    (hs.st === 'all' || (hs.st === 'active' ? p.issue_status !== 'Resuelto' : p.issue_status === 'Resuelto')) &&
    (!rng || (p.start && p.start >= rng[0] && p.start <= rng[1])));
}
function renderHealth() {
  const sec = cur.line === 'sec', M = MAIN(), S = ST();
  const probs = M.filter(s => s.status === 'Con problemas'), tot = M.length;
  const cs = C.filter(c => S[c.name].total > 0);
  const rows = cs.filter(c => S[c.name].prob > 0).sort((a, b) => S[b.name].prob - S[a.name].prob || pct(S[b.name].prob, S[b.name].total) - pct(S[a.name].prob, S[a.name].total));
  const max = rows.length ? S[rows[0].name].prob : 0;
  const act = M.filter(s => s.status === 'Activa').length, pend = M.filter(s => s.status === 'Pendiente').length;
  const segs = [['Activa', act, 'var(--ok)'], ['Pendiente', pend, 'var(--warn)'], ['Con problemas', probs.length, 'var(--bad)']];
  let acc = 0; const R = 54, CIR = 2 * Math.PI * R;
  const arcs = segs.map(([k, v, col]) => { const len = tot ? v / tot * CIR : 0, el = `<circle r="${R}" cx="70" cy="70" fill="none" stroke="${col}" stroke-width="22" stroke-dasharray="${len} ${CIR - len}" stroke-dashoffset="${-acc}" transform="rotate(-90 70 70)"/>`; acc += len; return el; }).join('');
  const P = D.problems.filter(p => p.line === cur.line), today = todayISO();
  const pActive = P.filter(p => p.issue_status !== 'Resuelto'), pRes = P.filter(p => p.issue_status === 'Resuelto');
  const overdue = pActive.filter(p => p.eta && p.eta < today).length;
  const pcs = [...new Set(P.map(p => p.country))];

  $('#s-health').innerHTML = `
  <p class="lead">${t('health_lead')}</p>
  <div class="grid kpis">
    ${kpi(probs.length, t('h_prob'))}
    ${kpi(pct(probs.length, tot) + '%', t('h_pct') + ' (' + probs.length + '/' + tot + ')', 'gold')}
    ${kpi(pActive.length, t('hp_active'))}
    ${kpi(pRes.length, t('hp_resolved'))}
    ${kpi(overdue, t('hp_overdue'))}
  </div>
  <div class="grid two">
    <div class="card"><h3>${t('h_by_country')}</h3><p class="sub">${t('h_by_country_sub')}</p>
      ${rows.map(c => hbar(`<span class="cname">${flag(c)}${esc(cName(c))}</span>`, S[c.name].prob, max, `${S[c.name].prob} · ${pct(S[c.name].prob, S[c.name].total)}%`, 'bad')).join('') || `<div class="empty">${t('h_none')}</div>`}</div>
    <div class="card"><h3>${t('h_status')}</h3><p class="sub">&nbsp;</p><div class="donutwrap"><svg width="170" height="170" viewBox="0 0 140 140">${arcs}<text x="70" y="68" text-anchor="middle" font-size="26" font-weight="700" fill="var(--ink)">${tot}</text><text x="70" y="86" text-anchor="middle" font-size="11" fill="var(--muted)">${t('col_total')}</text></svg>
      <div class="donutlg">${segs.map(([k, v, col]) => `<div><i style="background:${col}"></i>${t('s_' + k)}: <b>${v}</b> (${pct(v, tot)}%)</div>`).join('')}</div></div></div>
  </div>
  <h4 class="block">${t('hp_title')}</h4>
  <div class="card"><p class="sub">${t('hp_sub')}</p>
    <div class="fbar">
      <div class="segf" id="hsSt"><button data-v="all">${t('f_all')}</button><button data-v="active">${t('f_activeP')}</button><button data-v="resolved">${t('f_resolvedP')}</button></div>
      <select id="hsPeriod"><option value="all">${t('p_all')}</option><option value="30">${t('p_30')}</option><option value="90">${t('p_90')}</option><option value="year">${t('p_year')}</option><option value="custom">${t('p_custom')}</option></select>
      <span id="hsCustom" class="${hs.period === 'custom' ? '' : 'hidden'}" style="display:inline-flex;gap:8px;align-items:center">${t('f_from')} <input type="date" id="hsFrom" value="${hs.from}"> ${t('f_to')} <input type="date" id="hsTo" value="${hs.to}"></span>
      <select id="hsCountry"><option value="">${t('f_country')}: ${t('all')}</option>${pcs.map(n => `<option value="${esc(n)}" ${hs.country === n ? 'selected' : ''}>${esc(cn(n))}</option>`).join('')}</select>
    </div>
    <div id="hpOut"></div></div>`;
  $$('#hsSt button').forEach(b => { b.classList.toggle('on', b.dataset.v === hs.st); b.onclick = () => { hs.st = b.dataset.v; $$('#hsSt button').forEach(x => x.classList.toggle('on', x === b)); drawProblems(); }; });
  $('#hsPeriod').value = hs.period;
  $('#hsPeriod').onchange = e => { hs.period = e.target.value; $('#hsCustom').classList.toggle('hidden', hs.period !== 'custom'); drawProblems(); };
  $('#hsFrom').onchange = e => { hs.from = e.target.value; drawProblems(); }; $('#hsTo').onchange = e => { hs.to = e.target.value; drawProblems(); };
  $('#hsCountry').onchange = e => { hs.country = e.target.value; drawProblems(); };
  drawProblems();
}
function daysBetween(a, b) { return Math.max(0, Math.round((new Date(b) - new Date(a)) / 864e5)); }
function drawProblems() {
  const list = filteredProblems(), today = todayISO(), ord = Object.fromEntries(C.map((c, i) => [c.name, i]));
  list.sort((a, b) => (a.issue_status === 'Resuelto') - (b.issue_status === 'Resuelto') || (a.start || '9').localeCompare(b.start || '9') || (ord[a.country] - ord[b.country]));
  const row = p => { const act = p.issue_status !== 'Resuelto', late = act && p.eta && p.eta < today;
    return `<tr><td><div class="cname">${cflag(p.country)}${esc(cn(p.country))}</div></td><td class="desc"><b>${esc(p.source)}</b><div class="small">${esc(p.id)}</div></td><td>${urlA(p.link)}</td>
    <td><span class="pill ${act ? 'Conproblemas' : 'Activa'}">${act ? t('s_Con problemas') : t('s_Activa')}</span></td>
    <td style="white-space:nowrap">${p.start ? fmtDate(p.start) + (act ? `<div class="small">${daysBetween(p.start, today)} ${t('days')}</div>` : '') : `<span class="small">${t('nodate')}</span>`}</td>
    <td style="white-space:nowrap">${p.eta ? fmtDate(p.eta) : '—'}${late ? ` <span class="pill late">${t('overdue')}</span>` : ''}</td>
    <td style="white-space:nowrap">${p.resolved ? fmtDate(p.resolved) : '—'}</td>
    <td class="desc">${esc(p.desc) || '—'}</td><td>${esc(p.owner) || '—'}</td><td>${p.issue ? `<span class="chip">${esc(p.issue)}</span>` : '—'}</td>
    <td><span class="pill ${act ? 'proc' : 'res'}">${act ? t('i_proc') : t('i_res')}</span></td></tr>`; };
  // historial por fuente
  const g = {}; list.forEach(p => { const k = p.id; (g[k] = g[k] || { p, n: 0, act: 0, last: '' }); g[k].n++; if (p.issue_status !== 'Resuelto') g[k].act++; if (p.start > g[k].last) g[k].last = p.start; });
  const hist = Object.values(g).sort((a, b) => b.n - a.n || b.act - a.act);
  // por mes
  const m = {}; list.forEach(p => { if (p.start) m[p.start.slice(0, 7)] = (m[p.start.slice(0, 7)] || 0) + 1; });
  const months = Object.keys(m).sort(), mx = Math.max(1, ...Object.values(m));
  $('#hpOut').innerHTML = `<div class="tw"><table><thead><tr><th>${t('col_country')}</th><th>${t('col_source')}</th><th>${t('col_link')}</th><th>${t('col_status')}</th><th>${t('c_started')}</th><th>${t('c_eta')}</th><th>${t('c_resolved')}</th><th>${t('c_desc')}</th><th>${t('c_owner')}</th><th>${t('c_issue')}</th><th>${t('c_issue_st')}</th></tr></thead><tbody>
    ${list.map(row).join('') || `<tr><td colspan="11" class="empty">${t('h_none_f')}</td></tr>`}</tbody></table></div>
    <div class="pager"><span>${list.length} ${t('rows')}</span><span></span></div>
    <div class="grid two" style="margin-top:20px">
      <div><h3 style="margin:0 0 4px;font-size:16px">${t('hist_title')}</h3><p class="sub">${t('hist_sub')}</p>
        <div class="tw"><table><thead><tr><th>${t('col_country')}</th><th>${t('col_source')}</th><th class="num">${t('c_fails')}</th><th class="num">${t('c_active_now')}</th><th>${t('c_last')}</th></tr></thead><tbody>
        ${hist.map(h => `<tr><td><div class="cname">${cflag(h.p.country)}${esc(cn(h.p.country))}</div></td><td class="desc">${esc(h.p.source)}</td><td class="num"><b>${h.n}</b></td><td class="num">${h.act}</td><td style="white-space:nowrap">${h.last ? fmtDate(h.last) : '—'}</td></tr>`).join('') || `<tr><td colspan="5" class="empty">${t('h_none_f')}</td></tr>`}</tbody></table></div></div>
      <div><h3 style="margin:0 0 4px;font-size:16px">${t('per_month')}</h3><p class="sub">${t('per_month_sub')}</p>
        ${months.length ? `<div class="mbar">${months.map(k => `<div><span>${m[k]}</span><b style="height:${m[k] / mx * 100}%"></b><span>${k.slice(5)}/${k.slice(2, 4)}</span></div>`).join('')}</div>` : `<div class="empty">${t('no_dates')}</div>`}</div>
    </div>`;
}

boot();
})();
