type SqlQueryFn = (query: string, params?: unknown[]) => Promise<Array<Record<string, unknown>>>;

let cachedUrl = '';
let cachedSql: SqlQueryFn | null = null;
let schemaPromise: Promise<void> | null = null;
let schemaReadyForUrl = '';

export function getPostgresUrl(): string {
  // Keep local dev and automated tests strictly isolated on local disk when KADALINK_DATA_DIR is set.
  if (process.env.KADALINK_DATA_DIR) return '';
  if (process.env.VERCEL_ENV === 'preview') {
    const previewUrl = (process.env.PREVIEW_DB_DATABASE_URL || process.env.PREVIEW_DB_POSTGRES_URL || '').trim();
    if (previewUrl) return previewUrl;
  }
  return (process.env.DATABASE_URL || process.env.POSTGRES_URL || '').trim();
}

export function isPostgresAvailable(): boolean {
  return Boolean(getPostgresUrl());
}

export async function getSql(): Promise<SqlQueryFn> {
  const url = getPostgresUrl();
  if (!url) {
    throw new Error('Postgres DATABASE_URL is not configured.');
  }
  if (cachedSql && cachedUrl === url) {
    return cachedSql;
  }
  const { neon } = await import('@neondatabase/serverless');
  const client = neon(url);
  // In @neondatabase/serverless v1.x, sql.query(text, params) executes parameterized queries cleanly.
  const queryFn: SqlQueryFn = async (query: string, params: unknown[] = []) => {
    const rows = await client.query(query, params);
    return (Array.isArray(rows) ? rows : []) as Array<Record<string, unknown>>;
  };
  cachedUrl = url;
  cachedSql = queryFn;
  return queryFn;
}

export async function ensureKadalinkSchema(): Promise<void> {
  const url = getPostgresUrl();
  if (!url) return;
  if (schemaReadyForUrl === url) return;
  if (schemaPromise) return schemaPromise;

  schemaPromise = (async () => {
    const sql = await getSql();
    await sql(`
      CREATE TABLE IF NOT EXISTS kadalink_users (
        id TEXT PRIMARY KEY,
        email TEXT NOT NULL UNIQUE,
        payload JSONB NOT NULL,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);
    await sql(`CREATE INDEX IF NOT EXISTS idx_kadalink_users_email_lower ON kadalink_users (LOWER(email))`);

    await sql(`
      CREATE TABLE IF NOT EXISTS kadalink_stores (
        id TEXT PRIMARY KEY,
        slug TEXT NOT NULL UNIQUE,
        owner_email TEXT NOT NULL,
        closed BOOLEAN NOT NULL DEFAULT FALSE,
        payload JSONB NOT NULL,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);
    await sql(`CREATE INDEX IF NOT EXISTS idx_kadalink_stores_owner_lower ON kadalink_stores (LOWER(owner_email))`);
    await sql(`CREATE INDEX IF NOT EXISTS idx_kadalink_stores_slug_lower ON kadalink_stores (LOWER(slug))`);

    await sql(`
      CREATE TABLE IF NOT EXISTS kadalink_orders (
        id TEXT PRIMARY KEY,
        order_number TEXT NOT NULL,
        store_slug TEXT NOT NULL,
        owner_email TEXT NOT NULL,
        status TEXT NOT NULL,
        payload JSONB NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);
    await sql(`CREATE INDEX IF NOT EXISTS idx_kadalink_orders_owner_lower ON kadalink_orders (LOWER(owner_email))`);
    await sql(`CREATE INDEX IF NOT EXISTS idx_kadalink_orders_store_lower ON kadalink_orders (LOWER(store_slug))`);

    await sql(`
      CREATE TABLE IF NOT EXISTS kadalink_media (
        id TEXT PRIMARY KEY,
        owner_email TEXT NOT NULL,
        mime_type TEXT NOT NULL,
        data BYTEA NOT NULL,
        byte_size INTEGER NOT NULL,
        filename TEXT NOT NULL DEFAULT '',
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);
    await sql(`CREATE INDEX IF NOT EXISTS idx_kadalink_media_owner_lower ON kadalink_media (LOWER(owner_email))`);

    await sql(`
      CREATE TABLE IF NOT EXISTS kadalink_oauth_invalidations (
        jti TEXT PRIMARY KEY,
        expires_at BIGINT NOT NULL
      )
    `);
    await sql(`CREATE INDEX IF NOT EXISTS idx_kadalink_oauth_invalidation_expiry ON kadalink_oauth_invalidations (expires_at)`);

    await sql(`
      CREATE TABLE IF NOT EXISTS kadalink_store_reports (
        id TEXT PRIMARY KEY,
        store_id TEXT NOT NULL,
        store_slug TEXT NOT NULL,
        reason TEXT NOT NULL,
        payload JSONB NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);
    await sql(`CREATE INDEX IF NOT EXISTS idx_kadalink_store_reports_store_id ON kadalink_store_reports (store_id)`);
    await sql(`CREATE INDEX IF NOT EXISTS idx_kadalink_store_reports_slug_lower ON kadalink_store_reports (LOWER(store_slug))`);

    schemaReadyForUrl = url;
  })().catch((err) => {
    schemaPromise = null;
    schemaReadyForUrl = '';
    throw err;
  });

  return schemaPromise;
}
