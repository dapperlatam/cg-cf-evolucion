// Entidades únicas por país desde Postgres (solo lectura). Requiere sesión.
const fs = require('fs'), path = require('path');
const { readToken } = require('./_auth');
const { toStats, toList } = require('./_entities');

// Query 2 (conteo por país). Las entidades sin registros se restan en _entities.js.
const SQL = `
SELECT country_name,
  COUNT(DISTINCT entity_name) AS total_entidades,
  COUNT(DISTINCT entity_name) FILTER (WHERE tiene_actos) AS con_actos_administrativos,
  COUNT(DISTINCT entity_name) FILTER (WHERE tiene_consultas) AS con_consultas_publicas,
  COUNT(DISTINCT entity_name) FILTER (WHERE tiene_actos AND tiene_consultas) AS con_ambos,
  COUNT(DISTINCT entity_name) FILTER (WHERE NOT tiene_actos AND NOT tiene_consultas) AS sin_registros
FROM (
  SELECT c.name AS country_name, e.name AS entity_name,
    (EXISTS (SELECT 1 FROM dapper_regulations_regulations r WHERE r.entity_id = e.id)
     OR EXISTS (SELECT 1 FROM dapper_regulations_regulations_other_entities oe WHERE oe.entity_id = e.id)) AS tiene_actos,
    EXISTS (SELECT 1 FROM dapper_regulations_consultations co WHERE co.entity_id = e.id) AS tiene_consultas
  FROM political_resources_entity e
  JOIN common_country c ON c.id = e.country_id
  WHERE e.country_id BETWEEN 2 AND 17
) sub
GROUP BY country_name
ORDER BY total_entidades DESC`;

// Query 1 (lista de entidades por país con marca de actos y consultas)
const SQL_LIST = `
SELECT c.name AS country_name, e.id AS entity_id, e.name AS entity_name,
  (EXISTS (SELECT 1 FROM dapper_regulations_regulations r WHERE r.entity_id = e.id)
   OR EXISTS (SELECT 1 FROM dapper_regulations_regulations_other_entities oe WHERE oe.entity_id = e.id)) AS tiene_actos_administrativos,
  EXISTS (SELECT 1 FROM dapper_regulations_consultations co WHERE co.entity_id = e.id) AS tiene_consultas_publicas
FROM political_resources_entity e
JOIN common_country c ON c.id = e.country_id
WHERE e.country_id BETWEEN 2 AND 17
ORDER BY c.name, e.name`;

// Credenciales: DB_HOST, DB_PORT, DB_NAME, DB_USER, DB_PASSWORD (o DB_CREDENTIALS con el JSON del Secret Manager)
function creds() {
  let j = {};
  if (process.env.DB_CREDENTIALS) { try { j = JSON.parse(process.env.DB_CREDENTIALS); } catch { throw new Error('DB_CREDENTIALS no es un JSON válido'); } }
  const c = { host: process.env.DB_HOST || j.host, port: +(process.env.DB_PORT || j.port || 5432), database: process.env.DB_NAME || j.database,
    user: process.env.DB_USER || j.user, password: process.env.DB_PASSWORD || j.password };
  if (!c.host || !c.database || !c.user || !c.password) throw new Error('missing_credentials');
  return c;
}

let cache = null; const TTL = 60 * 60 * 1000; // 1 hora
module.exports = async (req, res) => {
  res.setHeader('Content-Type', 'application/json'); res.setHeader('Cache-Control', 'no-store');
  if (!readToken(req)) { res.statusCode = 401; return res.end(JSON.stringify({ error: 'unauthorized' })); }
  if (cache && Date.now() - cache.t < TTL) return res.end(JSON.stringify(cache.v));
  let client;
  try {
    const { Client } = require('pg');
    const ssl = process.env.DB_SSL === 'false' ? false : { rejectUnauthorized: false };
    client = new Client({ ...creds(), ssl, connectionTimeoutMillis: 8000, statement_timeout: 25000, options: '-c default_transaction_read_only=on' });
    await client.connect();
    const { rows } = await client.query(SQL);
    const { rows: listRows } = await client.query(SQL_LIST);
    const known = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'data', 'data.json'), 'utf-8')).countries.map(c => c.name);
    const v = { ...toStats(rows, known), list: toList(listRows, known), fetched: new Date().toISOString() };
    cache = { t: Date.now(), v }; res.end(JSON.stringify(v));
  } catch (e) {
    console.error('entities:', e.message);
    res.statusCode = e.message === 'missing_credentials' ? 501 : 502;
    res.end(JSON.stringify({ error: e.message === 'missing_credentials' ? 'not_configured' : 'db_error' }));
  } finally { if (client) client.end().catch(() => {}); }
};
