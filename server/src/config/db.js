const { Pool } = require('pg');

// Cloud PostgreSQL providers (Supabase, Neon, Render, Vercel Postgres, etc.) require SSL.
const dbUrl = process.env.DATABASE_URL || '';
const isLocalDb = dbUrl.includes('localhost') || dbUrl.includes('127.0.0.1');
const useSsl = Boolean(dbUrl) && !isLocalDb;

const pool = new Pool({
  connectionString: dbUrl,
  ssl: useSsl ? { rejectUnauthorized: false } : false,
  max: 5,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 10000,
});

pool.on('error', (err) => {
  console.error('Unexpected error on idle PostgreSQL client', err);
});

const query = (text, params) => pool.query(text, params);

const testDbConnection = async () => {
  if (!process.env.DATABASE_URL) {
    console.warn('⚠️ DATABASE_URL not set. Running in offline/unconnected mode.');
    return;
  }
  const client = await pool.connect();
  try {
    await client.query('SELECT 1');
    console.log('✅ Connected to PostgreSQL database');
  } finally {
    client.release();
  }
};

module.exports = {
  pool,
  query,
  testDbConnection,
};
