const { Pool } = require('pg');

const pool = new Pool({
  host:     process.env.DB_HOST     || 'localhost',
  port:     parseInt(process.env.DB_PORT) || 5432,
  database: process.env.DB_NAME     || 'chunbo_mes',
  user:     process.env.DB_USER     || 'postgres',
  password: process.env.DB_PASSWORD || '',
  max: 10,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 5000,
});

// MySQL ? placeholders → PostgreSQL $1, $2, ...
// MySQL backtick identifiers → PostgreSQL double-quoted
// PostgreSQL lowercases unquoted AS aliases — quote them to preserve camelCase
function toPostgres(sql) {
  sql = sql.replace(/`(\w+)`/g, '"$1"');
  sql = sql.replace(/\bAS\s+([a-zA-Z][a-zA-Z0-9]*)\b/g, (_, alias) => `AS "${alias}"`);
  let i = 0;
  return sql.replace(/\?/g, () => `$${++i}`);
}

// Normalize pg result to match mysql2 destructuring pattern:
//   SELECT → [rows, fields]   (const [rows] = await pool.query(...))
//   DML    → [okPacket, []]   (okPacket.insertId, okPacket.affectedRows)
function wrapResult(pgResult) {
  const { command, rows, rowCount } = pgResult;
  if (command === 'SELECT' || command === 'WITH') {
    return [rows, []];
  }
  const okPacket = {
    ...(rows[0] || {}),
    insertId:    rows[0]?.id ?? 0,
    affectedRows: rowCount || 0,
    changedRows:  rowCount || 0,
  };
  return [okPacket, []];
}

// Override pool.query to support mysql2 calling convention
const _rawQuery = pool.query.bind(pool);
pool.query = async (sql, params = []) => {
  const result = await _rawQuery({ text: toPostgres(sql), values: params });
  return wrapResult(result);
};

// mysql2-style getConnection() for transactions
pool.getConnection = async () => {
  const client = await pool.connect();
  const connQuery = async (sql, params = []) => {
    const result = await client.query({ text: toPostgres(sql), values: params });
    return wrapResult(result);
  };
  return {
    query:            connQuery,
    beginTransaction: () => client.query('BEGIN'),
    commit:           () => client.query('COMMIT'),
    rollback:         () => client.query('ROLLBACK'),
    release:          () => client.release(),
  };
};

async function testConnection() {
  const client = await pool.connect();
  await client.query('SELECT 1');
  client.release();
}

module.exports = { pool, testConnection };
