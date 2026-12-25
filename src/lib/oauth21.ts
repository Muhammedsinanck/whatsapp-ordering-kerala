import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import type { NextRequest } from 'next/server';
import { ensureKadalinkSchema, getSql, isPostgresAvailable } from '@/lib/postgres';
import { decryptVaultPayload, encryptVaultPayload, hmacVaultDigest } from '@/lib/vault';

export const OAUTH_SCOPES = ['seller:read', 'seller:write'] as const;
export type OAuthScope = (typeof OAUTH_SCOPES)[number];

export const DEFAULT_OAUTH_SCOPES: OAuthScope[] = ['seller:read', 'seller:write'];
const AUTH_CODE_TTL_SECONDS = 5 * 60;
const ACCESS_TOKEN_TTL_SECONDS = 60 * 60;
const REFRESH_TOKEN_TTL_SECONDS = 30 * 24 * 60 * 60;
const CONSENT_CSRF_TTL_SECONDS = 15 * 60;

const VALID_SCOPE_SET = new Set<string>(OAUTH_SCOPES);

const DEFAULT_STATIC_REDIRECT_URIS = [
  'https://chatgpt.com/connector_platform_oauth_redirect',
  'https://chat.openai.com/aip/callback',
  'https://claude.ai/api/mcp/auth_callback',
  'https://claude.com/api/mcp/auth_callback',
  'http://localhost:6274/oauth/callback',
  'http://127.0.0.1:6274/oauth/callback'
];

export type TokenEndpointAuthMethod = 'none' | 'client_secret_post' | 'client_secret_basic';

export interface OAuthClientRecord {
  client_id: string;
  client_name: string;
  redirect_uris: string[];
  token_endpoint_auth_method: TokenEndpointAuthMethod;
  grant_types: string[];
  response_types: string[];
  scope: string;
  source: 'dcr' | 'static' | 'cimd';
}

export interface AuthorizationCodePayload {
  jti: string;
  clientId: string;
  redirectUri: string;
  codeChallenge: string;
  codeChallengeMethod: 'S256';
  email: string;
  role: 'admin' | 'seller';
  scopes: OAuthScope[];
  resource: string;
  exp: number;
}

export interface OAuthAccessTokenPayload {
  typ: 'access';
  jti: string;
  clientId: string;
  email: string;
  role: 'admin' | 'seller';
  scopes: OAuthScope[];
  resource: string;
  iat: number;
  exp: number;
}

export interface OAuthRefreshTokenPayload {
  typ: 'refresh';
  jti: string;
  clientId: string;
  email: string;
  role: 'admin' | 'seller';
  scopes: OAuthScope[];
  resource: string;
  iat: number;
  exp: number;
}

// Production replay/revocation state must be shared across serverless workers.
// Only isolated local development may use a process-local cache.
const invalidatedJtis = new Map<string, number>();

function useDurableOAuthState(): boolean {
  if (isPostgresAvailable()) return true;
  if (process.env.VERCEL && !process.env.KADALINK_DATA_DIR) {
    throw new Error('Persistent OAuth state requires DATABASE_URL on Vercel.');
  }
  return false;
}

function pruneLocalOAuthState(nowSec: number): void {
  for (const [jti, exp] of invalidatedJtis) {
    if (exp <= nowSec) invalidatedJtis.delete(jti);
  }
}

async function isInvalidated(jti: string): Promise<boolean> {
  const nowSec = Math.floor(Date.now() / 1000);
  if (useDurableOAuthState()) {
    await ensureKadalinkSchema();
    const sql = await getSql();
    const rows = await sql(
      'SELECT jti FROM kadalink_oauth_invalidations WHERE jti = $1 AND expires_at > $2',
      [jti, nowSec]
    );
    return rows.length > 0;
  }
  pruneLocalOAuthState(nowSec);
  return invalidatedJtis.has(jti);
}

async function invalidateOnce(jti: string, exp: number): Promise<boolean> {
  const nowSec = Math.floor(Date.now() / 1000);
  if (exp <= nowSec) return false;
  if (useDurableOAuthState()) {
    await ensureKadalinkSchema();
    const sql = await getSql();
    // Expired rows are safe to remove; token JTIs are random and never reused.
    await sql('DELETE FROM kadalink_oauth_invalidations WHERE expires_at <= $1', [nowSec]);
    const rows = await sql(
      'INSERT INTO kadalink_oauth_invalidations (jti, expires_at) VALUES ($1, $2) ON CONFLICT (jti) DO NOTHING RETURNING jti',
      [jti, exp]
    );
    return rows.length === 1;
  }
  pruneLocalOAuthState(nowSec);
  if (invalidatedJtis.has(jti)) return false;
  invalidatedJtis.set(jti, exp);
  return true;
}

function constantTimeEqualStr(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  return bufA.length === bufB.length && timingSafeEqual(bufA, bufB);
}

export function getPublicOrigin(request: Pick<NextRequest, 'headers' | 'nextUrl'>): string {
  const configured = process.env.KADALINK_DATA_DIR
    ? ''
    : (process.env.APP_URL || process.env.NEXTAUTH_URL || '').trim();
  if (configured) {
    try {
      return new URL(configured).origin;
    } catch {
      // Fall through to forwarded headers
    }
  }

  const forwardedProto = request.headers.get('x-forwarded-proto')?.split(',')[0]?.trim();
  const forwardedHost = request.headers.get('x-forwarded-host')?.split(',')[0]?.trim();
  const host = forwardedHost || request.headers.get('host')?.trim() || request.nextUrl?.host || 'localhost:3000';
  const proto =
    forwardedProto ||
    (host.startsWith('localhost') || host.startsWith('127.0.0.1') ? 'http' : 'https');

  return `${proto}://${host}`;
}

export function getMcpResourceUrl(origin: string): string {
  return `${origin.replace(/\/+$/, '')}/api/mcp`;
}

export function buildOAuthCorsHeaders(): Record<string, string> {
  return {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Authorization, Content-Type, Accept, Mcp-Session-Id, MCP-Protocol-Version',
    'Access-Control-Expose-Headers': 'Mcp-Session-Id, WWW-Authenticate, MCP-Protocol-Version'
  };
}

export function buildProtectedResourceMetadata(origin: string, resourcePath = '/api/mcp') {
  const cleanOrigin = origin.replace(/\/+$/, '');
  const cleanPath = resourcePath.startsWith('/') ? resourcePath.replace(/\/+$/, '') : `/${resourcePath.replace(/\/+$/, '')}`;
  return {
    resource: `${cleanOrigin}${cleanPath}`,
    authorization_servers: [cleanOrigin],
    scopes_supported: [...OAUTH_SCOPES],
    bearer_methods_supported: ['header'],
    resource_documentation: `${cleanOrigin}/dashboard`,
    resource_name: 'KadaLink Seller MCP'
  };
}

export function buildAuthorizationServerMetadata(origin: string) {
  const cleanOrigin = origin.replace(/\/+$/, '');
  return {
    issuer: cleanOrigin,
    authorization_endpoint: `${cleanOrigin}/oauth/authorize`,
    token_endpoint: `${cleanOrigin}/api/oauth/token`,
    registration_endpoint: `${cleanOrigin}/api/oauth/register`,
    revocation_endpoint: `${cleanOrigin}/api/oauth/revoke`,
    response_types_supported: ['code'],
    response_modes_supported: ['query'],
    grant_types_supported: ['authorization_code', 'refresh_token'],
    token_endpoint_auth_methods_supported: ['none', 'client_secret_post', 'client_secret_basic'],
    code_challenge_methods_supported: ['S256'],
    scopes_supported: [...OAUTH_SCOPES],
    service_documentation: `${cleanOrigin}/dashboard`,
    client_id_metadata_document_supported: true
  };
}

export function buildWwwAuthenticateHeader(
  origin: string,
  opts?: { error?: string; errorDescription?: string; scope?: string; resourceMetadataPath?: string }
): string {
  const cleanOrigin = origin.replace(/\/+$/, '');
  const metadataPath = opts?.resourceMetadataPath || '/.well-known/oauth-protected-resource';
  const parts: string[] = [
    'realm="kadalink-mcp"',
    `resource_metadata="${cleanOrigin}${metadataPath}"`
  ];
  if (opts?.error) {
    parts.push(`error="${opts.error.replace(/"/g, '')}"`);
  }
  if (opts?.errorDescription) {
    parts.push(`error_description="${opts.errorDescription.replace(/"/g, '')}"`);
  }
  const scope = opts?.scope || OAUTH_SCOPES.join(' ');
  parts.push(`scope="${scope}"`);
  return `Bearer ${parts.join(', ')}`;
}

export function parseScopes(raw?: string | null): OAuthScope[] {
  if (!raw || !raw.trim()) return [...DEFAULT_OAUTH_SCOPES];
  const tokens = raw
    .split(/\s+/)
    .map((s) => s.trim())
    .filter((s): s is OAuthScope => VALID_SCOPE_SET.has(s));
  if (tokens.length === 0) return [...DEFAULT_OAUTH_SCOPES];
  const unique = Array.from(new Set(tokens));
  return unique;
}

export function isValidRedirectUri(uri: string): boolean {
  if (typeof uri !== 'string') return false;
  const trimmed = uri.trim();
  if (!trimmed || trimmed.length > 512) return false;
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return false;
  }
  if (parsed.hash) return false;
  if (parsed.protocol === 'https:') {
    return Boolean(parsed.hostname);
  }
  if (parsed.protocol === 'http:') {
    return parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1';
  }
  return false;
}

export function isSafeOAuthAuthorizeNext(value: string | undefined | null): boolean {
  if (typeof value !== 'string') return false;
  if (!value.startsWith('/oauth/authorize')) return false;
  if (value.startsWith('//') || value.includes('\\') || value.length > 2048) return false;
  if (/[\r\n\0]/.test(value)) return false;
  if (value !== '/oauth/authorize' && !value.startsWith('/oauth/authorize?')) return false;
  return true;
}

function deriveClientSecret(clientId: string): string {
  return `kls1_${hmacVaultDigest('kadalink-oauth-client-secret:v1', clientId)}`;
}

export interface RegisterClientInput {
  client_name?: unknown;
  redirect_uris?: unknown;
  token_endpoint_auth_method?: unknown;
  grant_types?: unknown;
  response_types?: unknown;
  scope?: unknown;
}

export function registerOAuthClient(input: RegisterClientInput):
  | { ok: true; response: Record<string, unknown>; client: OAuthClientRecord }
  | { ok: false; error: string; error_description: string } {
  const rawUris = input.redirect_uris;
  if (!Array.isArray(rawUris) || rawUris.length === 0 || rawUris.length > 20) {
    return {
      ok: false,
      error: 'invalid_redirect_uri',
      error_description: 'redirect_uris must be a non-empty array of valid HTTPS or localhost callback URLs.'
    };
  }

  const redirectUris: string[] = [];
  for (const item of rawUris) {
    if (typeof item !== 'string' || !isValidRedirectUri(item)) {
      return {
        ok: false,
        error: 'invalid_redirect_uri',
        error_description: `Invalid redirect_uri: ${String(item)}`
      };
    }
    const clean = item.trim();
    if (!redirectUris.includes(clean)) redirectUris.push(clean);
  }

  const clientName =
    typeof input.client_name === 'string' && input.client_name.trim()
      ? input.client_name.trim().slice(0, 100)
      : 'MCP Client';

  const requestedAuth =
    typeof input.token_endpoint_auth_method === 'string'
      ? input.token_endpoint_auth_method.trim()
      : 'none';
  const authMethod: TokenEndpointAuthMethod =
    requestedAuth === 'client_secret_post' || requestedAuth === 'client_secret_basic'
      ? requestedAuth
      : 'none';

  const grantTypes = ['authorization_code', 'refresh_token'];
  const responseTypes = ['code'];
  const scopeStr = parseScopes(typeof input.scope === 'string' ? input.scope : undefined).join(' ');
  const issuedAt = Math.floor(Date.now() / 1000);

  const payload = {
    v: 1,
    n: clientName,
    r: redirectUris,
    a: authMethod,
    s: scopeStr,
    t: issuedAt,
    id: randomBytes(8).toString('hex')
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = hmacVaultDigest('kadalink-oauth-client-id:v1', encoded).slice(0, 32);
  const clientId = `klc1.${encoded}.${sig}`;

  const client: OAuthClientRecord = {
    client_id: clientId,
    client_name: clientName,
    redirect_uris: redirectUris,
    token_endpoint_auth_method: authMethod,
    grant_types: grantTypes,
    response_types: responseTypes,
    scope: scopeStr,
    source: 'dcr'
  };

  const response: Record<string, unknown> = {
    client_id: clientId,
    client_name: clientName,
    redirect_uris: redirectUris,
    grant_types: grantTypes,
    response_types: responseTypes,
    token_endpoint_auth_method: authMethod,
    scope: scopeStr,
    client_id_issued_at: issuedAt
  };

  if (authMethod !== 'none') {
    response.client_secret = deriveClientSecret(clientId);
    response.client_secret_expires_at = 0;
  }

  return { ok: true, response, client };
}

function isDisallowedCimdHostname(hostname: string): boolean {
  const lower = hostname.toLowerCase().trim();
  if (!lower) return true;
  if (
    lower === 'localhost' ||
    lower.endsWith('.localhost') ||
    lower.endsWith('.local') ||
    lower.endsWith('.internal') ||
    lower === 'metadata.google.internal'
  ) {
    return true;
  }
  // IPv6 loopback / unique-local / link-local
  if (lower.startsWith('[')) {
    const inner = lower.slice(1, -1);
    if (inner === '::1' || inner === '::' || inner.startsWith('fe80:') || inner.startsWith('fc') || inner.startsWith('fd')) {
      return true;
    }
    return false;
  }
  // IPv4 private / loopback / link-local
  const ipv4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(lower);
  if (ipv4) {
    const a = Number(ipv4[1]);
    const b = Number(ipv4[2]);
    if (a === 10 || a === 127 || a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
  }
  return false;
}

async function fetchCimdClient(clientId: string): Promise<OAuthClientRecord | null> {
  let url: URL;
  try {
    url = new URL(clientId);
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' || !url.pathname || url.pathname === '/' || url.hash) {
    return null;
  }
  if (isDisallowedCimdHostname(url.hostname)) {
    return null;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3000);
  try {
    const res = await fetch(url.toString(), {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
      redirect: 'error',
      cache: 'no-store'
    });
    if (!res.ok) return null;
    const text = await res.text();
    if (text.length > 64_000) return null;
    const doc = JSON.parse(text) as {
      client_id?: unknown;
      client_name?: unknown;
      redirect_uris?: unknown;
      token_endpoint_auth_method?: unknown;
      grant_types?: unknown;
      response_types?: unknown;
      scope?: unknown;
    };
    if (doc.client_id !== clientId) return null;
    if (!Array.isArray(doc.redirect_uris) || doc.redirect_uris.length === 0) return null;
    const uris = doc.redirect_uris.filter((u): u is string => typeof u === 'string' && isValidRedirectUri(u));
    if (uris.length === 0) return null;

    const authMethod: TokenEndpointAuthMethod =
      doc.token_endpoint_auth_method === 'client_secret_post' ||
      doc.token_endpoint_auth_method === 'client_secret_basic'
        ? doc.token_endpoint_auth_method
        : 'none';

    return {
      client_id: clientId,
      client_name: typeof doc.client_name === 'string' && doc.client_name.trim()
        ? doc.client_name.trim().slice(0, 100)
        : url.hostname,
      redirect_uris: uris,
      token_endpoint_auth_method: authMethod,
      grant_types: Array.isArray(doc.grant_types) ? doc.grant_types.map(String) : ['authorization_code', 'refresh_token'],
      response_types: Array.isArray(doc.response_types) ? doc.response_types.map(String) : ['code'],
      scope: parseScopes(typeof doc.scope === 'string' ? doc.scope : undefined).join(' '),
      source: 'cimd'
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function resolveOAuthClient(clientId: string): Promise<OAuthClientRecord | null> {
  if (typeof clientId !== 'string' || !clientId.trim()) return null;
  const cleanId = clientId.trim();

  // 1. Signed stateless DCR client ID
  if (cleanId.startsWith('klc1.')) {
    const parts = cleanId.split('.');
    if (parts.length !== 3) return null;
    const [, encoded, sig] = parts;
    if (!encoded || !sig) return null;
    const expectedSig = hmacVaultDigest('kadalink-oauth-client-id:v1', encoded).slice(0, 32);
    if (!constantTimeEqualStr(expectedSig, sig)) return null;
    try {
      const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as {
        v?: number;
        n?: string;
        r?: string[];
        a?: TokenEndpointAuthMethod;
        s?: string;
      };
      if (payload.v !== 1 || !Array.isArray(payload.r) || payload.r.length === 0) return null;
      const uris = payload.r.filter((u) => isValidRedirectUri(u));
      if (uris.length === 0) return null;
      return {
        client_id: cleanId,
        client_name: typeof payload.n === 'string' && payload.n.trim() ? payload.n.trim() : 'MCP Client',
        redirect_uris: uris,
        token_endpoint_auth_method:
          payload.a === 'client_secret_post' || payload.a === 'client_secret_basic' ? payload.a : 'none',
        grant_types: ['authorization_code', 'refresh_token'],
        response_types: ['code'],
        scope: parseScopes(payload.s).join(' '),
        source: 'dcr'
      };
    } catch {
      return null;
    }
  }

  // 2. Optional static env-configured OAuth client (e.g. for OpenAI App Directory pre-registered creds)
  const staticId = process.env.KADALINK_MCP_CLIENT_ID?.trim();
  if (staticId && constantTimeEqualStr(staticId, cleanId)) {
    const envUris = (process.env.KADALINK_MCP_REDIRECT_URIS || '')
      .split(',')
      .map((s) => s.trim())
      .filter((s) => isValidRedirectUri(s));
    const redirectUris = envUris.length > 0 ? envUris : DEFAULT_STATIC_REDIRECT_URIS;
    const hasSecret = Boolean(process.env.KADALINK_MCP_CLIENT_SECRET?.trim());
    return {
      client_id: staticId,
      client_name: 'KadaLink MCP App',
      redirect_uris: redirectUris,
      token_endpoint_auth_method: hasSecret ? 'client_secret_post' : 'none',
      grant_types: ['authorization_code', 'refresh_token'],
      response_types: ['code'],
      scope: OAUTH_SCOPES.join(' '),
      source: 'static'
    };
  }

  // 3. Client ID Metadata Document (CIMD) HTTPS URL
  if (cleanId.startsWith('https://')) {
    return fetchCimdClient(cleanId);
  }

  return null;
}

export function verifyClientSecret(client: OAuthClientRecord, providedSecret?: string | null): boolean {
  if (client.token_endpoint_auth_method === 'none') {
    return true;
  }
  if (!providedSecret || typeof providedSecret !== 'string') {
    return false;
  }
  if (client.source === 'dcr') {
    return constantTimeEqualStr(deriveClientSecret(client.client_id), providedSecret);
  }
  if (client.source === 'static') {
    const expected = process.env.KADALINK_MCP_CLIENT_SECRET?.trim() || '';
    if (!expected) return false;
    return constantTimeEqualStr(expected, providedSecret);
  }
  return false;
}

export function verifyPkceS256(codeVerifier: string, codeChallenge: string): boolean {
  if (typeof codeVerifier !== 'string' || typeof codeChallenge !== 'string') return false;
  if (!/^[A-Za-z0-9._~-]{43,128}$/.test(codeVerifier)) return false;
  if (!/^[A-Za-z0-9_-]{43,128}$/.test(codeChallenge)) return false;
  const computed = createHash('sha256').update(codeVerifier, 'ascii').digest('base64url');
  return constantTimeEqualStr(computed, codeChallenge);
}

function encodeEncrypted(prefix: string, payload: unknown): string {
  const envelope = encryptVaultPayload(payload);
  return `${prefix}.${Buffer.from(envelope, 'utf8').toString('base64url')}`;
}

function decodeEncrypted<T>(prefix: string, token: string): T | null {
  if (typeof token !== 'string' || !token.startsWith(`${prefix}.`)) return null;
  try {
    const raw = Buffer.from(token.slice(prefix.length + 1), 'base64url').toString('utf8');
    return decryptVaultPayload<T>(raw);
  } catch {
    return null;
  }
}

export function issueAuthorizationCode(
  input: Omit<AuthorizationCodePayload, 'jti' | 'exp'>
): string {
  const payload: AuthorizationCodePayload = {
    ...input,
    jti: randomBytes(16).toString('base64url'),
    exp: Math.floor(Date.now() / 1000) + AUTH_CODE_TTL_SECONDS
  };
  return encodeEncrypted('kla1', payload);
}

export function readAuthorizationCode(code: string): AuthorizationCodePayload | null {
  const payload = decodeEncrypted<AuthorizationCodePayload>('kla1', code);
  if (!payload || !payload.jti || !payload.clientId || !payload.email || !payload.codeChallenge) {
    return null;
  }
  const nowSec = Math.floor(Date.now() / 1000);
  if (payload.exp <= nowSec) return null;
  return payload;
}

export async function consumeAuthorizationCode(code: string): Promise<AuthorizationCodePayload | null> {
  const payload = readAuthorizationCode(code);
  if (!payload || !(await invalidateOnce(payload.jti, payload.exp))) return null;
  return payload;
}

export function issueTokenPair(input: {
  clientId: string;
  email: string;
  role: 'admin' | 'seller';
  scopes: OAuthScope[];
  resource: string;
}): {
  access_token: string;
  refresh_token: string;
  token_type: 'Bearer';
  expires_in: number;
  scope: string;
} {
  const nowSec = Math.floor(Date.now() / 1000);
  const accessPayload: OAuthAccessTokenPayload = {
    typ: 'access',
    jti: randomBytes(16).toString('base64url'),
    clientId: input.clientId,
    email: input.email.toLowerCase().trim(),
    role: input.role,
    scopes: input.scopes,
    resource: input.resource,
    iat: nowSec,
    exp: nowSec + ACCESS_TOKEN_TTL_SECONDS
  };
  const refreshPayload: OAuthRefreshTokenPayload = {
    typ: 'refresh',
    jti: randomBytes(16).toString('base64url'),
    clientId: input.clientId,
    email: input.email.toLowerCase().trim(),
    role: input.role,
    scopes: input.scopes,
    resource: input.resource,
    iat: nowSec,
    exp: nowSec + REFRESH_TOKEN_TTL_SECONDS
  };
  return {
    access_token: encodeEncrypted('klt1', accessPayload),
    refresh_token: encodeEncrypted('klr1', refreshPayload),
    token_type: 'Bearer',
    expires_in: ACCESS_TOKEN_TTL_SECONDS,
    scope: input.scopes.join(' ')
  };
}

function normalizeResourceUrl(value: string): string {
  try {
    const parsed = new URL(value);
    return `${parsed.origin}${parsed.pathname.replace(/\/+$/, '')}`;
  } catch {
    return value.replace(/\/+$/, '');
  }
}

export async function verifyAccessToken(
  token: string,
  expectedResource?: string
): Promise<OAuthAccessTokenPayload | null> {
  const payload = decodeEncrypted<OAuthAccessTokenPayload>('klt1', token);
  if (!payload || payload.typ !== 'access' || !payload.jti || !payload.email) return null;
  const nowSec = Math.floor(Date.now() / 1000);
  if (payload.exp <= nowSec) return null;
  if (await isInvalidated(payload.jti)) return null;
  if (expectedResource && payload.resource) {
    const normalizedTokenResource = normalizeResourceUrl(payload.resource);
    const normalizedExpected = normalizeResourceUrl(expectedResource);
    let expectedOrigin = '';
    try {
      expectedOrigin = new URL(normalizedExpected).origin;
    } catch {
      expectedOrigin = '';
    }
    const allowedOnSameOrigin = expectedOrigin
      ? new Set([expectedOrigin, `${expectedOrigin}/api/mcp`, `${expectedOrigin}/api/mcp/public`])
      : new Set<string>();
    const matchesExact = normalizedTokenResource === normalizedExpected;
    const matchesSameOriginMcp = allowedOnSameOrigin.has(normalizedTokenResource);
    if (!matchesExact && !matchesSameOriginMcp) {
      return null;
    }
  }
  return payload;
}

export async function verifyRefreshToken(token: string): Promise<OAuthRefreshTokenPayload | null> {
  const payload = decodeEncrypted<OAuthRefreshTokenPayload>('klr1', token);
  if (!payload || payload.typ !== 'refresh' || !payload.jti || !payload.email) return null;
  const nowSec = Math.floor(Date.now() / 1000);
  if (payload.exp <= nowSec) return null;
  if (await isInvalidated(payload.jti)) return null;
  return payload;
}

export async function consumeRefreshToken(token: string): Promise<OAuthRefreshTokenPayload | null> {
  const payload = await verifyRefreshToken(token);
  if (!payload || !(await invalidateOnce(payload.jti, payload.exp))) return null;
  return payload;
}

export async function revokeToken(token: string): Promise<void> {
  const nowSec = Math.floor(Date.now() / 1000);
  const access = decodeEncrypted<OAuthAccessTokenPayload>('klt1', token);
  if (access?.jti && access.exp > nowSec) {
    await invalidateOnce(access.jti, access.exp);
    return;
  }
  const refresh = decodeEncrypted<OAuthRefreshTokenPayload>('klr1', token);
  if (refresh?.jti && refresh.exp > nowSec) {
    await invalidateOnce(refresh.jti, refresh.exp);
  }
}

export function issueConsentCsrf(email: string): string {
  const exp = Math.floor(Date.now() / 1000) + CONSENT_CSRF_TTL_SECONDS;
  const nonce = randomBytes(12).toString('base64url');
  const body = `${exp}.${nonce}`;
  const sig = hmacVaultDigest('kadalink-oauth-csrf:v1', `${email.toLowerCase().trim()}|${body}`);
  return `${body}.${sig}`;
}

export function verifyConsentCsrf(token: string, email: string): boolean {
  if (typeof token !== 'string') return false;
  const parts = token.split('.');
  if (parts.length !== 3) return false;
  const [expStr, nonce, sig] = parts;
  const exp = Number(expStr);
  if (!Number.isFinite(exp) || exp <= Math.floor(Date.now() / 1000) || !nonce || !sig) return false;
  const expected = hmacVaultDigest('kadalink-oauth-csrf:v1', `${email.toLowerCase().trim()}|${expStr}.${nonce}`);
  return constantTimeEqualStr(expected, sig);
}
