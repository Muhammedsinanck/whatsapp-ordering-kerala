import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import OAuthAuthorizeClient from '@/components/OAuthAuthorizeClient';
import { getUserByEmail } from '@/lib/db';
import {
  issueConsentCsrf,
  parseScopes,
  resolveOAuthClient
} from '@/lib/oauth21';
import { SESSION_COOKIE, readSession } from '@/lib/session';

export const dynamic = 'force-dynamic';

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function readParam(params: Record<string, string | string[] | undefined>, key: string): string {
  const val = params[key];
  if (typeof val === 'string') return val.trim();
  if (Array.isArray(val) && typeof val[0] === 'string') return val[0].trim();
  return '';
}

export default async function OAuthAuthorizePage({
  searchParams
}: {
  searchParams: SearchParams;
}) {
  const sp = await searchParams;
  const responseType = readParam(sp, 'response_type');
  const clientId = readParam(sp, 'client_id');
  const redirectUri = readParam(sp, 'redirect_uri');
  const state = readParam(sp, 'state');
  const scopeRaw = readParam(sp, 'scope');
  const codeChallenge = readParam(sp, 'code_challenge');
  const codeChallengeMethod = readParam(sp, 'code_challenge_method');
  const resource = readParam(sp, 'resource');
  const choose = readParam(sp, 'choose');
  const initialError = readParam(sp, 'error');

  if (responseType !== 'code') {
    return (
      <OAuthAuthorizeClient
        valid={false}
        invalidReason="Unsupported response_type. Expected 'code'."
        currentUser={null}
      />
    );
  }

  if (!clientId || !redirectUri) {
    return (
      <OAuthAuthorizeClient
        valid={false}
        invalidReason="Missing client_id or redirect_uri."
        currentUser={null}
      />
    );
  }

  if (codeChallengeMethod !== 'S256' || !/^[A-Za-z0-9_-]{43,128}$/.test(codeChallenge)) {
    return (
      <OAuthAuthorizeClient
        valid={false}
        invalidReason="PKCE code_challenge with code_challenge_method=S256 is required."
        currentUser={null}
      />
    );
  }

  const client = await resolveOAuthClient(clientId);
  if (!client || !client.redirect_uris.includes(redirectUri)) {
    return (
      <OAuthAuthorizeClient
        valid={false}
        invalidReason="Unknown client_id or unapproved redirect_uri."
        currentUser={null}
      />
    );
  }

  const cookieStore = await cookies();
  const session = readSession(cookieStore.get(SESSION_COOKIE)?.value);
  const user = session ? await getUserByEmail(session.email) : null;
  const currentUser = session
    ? {
        name: user?.name || session.email.split('@')[0],
        email: session.email,
        avatar:
          user?.avatar ||
          `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(session.email)}`
      }
    : null;

  const scopes = parseScopes(scopeRaw);
  const csrfToken = session ? issueConsentCsrf(session.email) : undefined;

  let callbackHost = '';
  try {
    callbackHost = new URL(redirectUri).host;
  } catch {
    callbackHost = '';
  }

  const qs = new URLSearchParams();
  qs.set('response_type', 'code');
  qs.set('client_id', clientId);
  qs.set('redirect_uri', redirectUri);
  if (state) qs.set('state', state);
  qs.set('scope', scopes.join(' '));
  qs.set('code_challenge', codeChallenge);
  qs.set('code_challenge_method', 'S256');
  if (resource) qs.set('resource', resource);
  const returnPath = `/oauth/authorize?${qs.toString()}`;

  const googleConfigured = Boolean(
    (process.env.GOOGLE_CLIENT_ID || process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID) &&
      process.env.GOOGLE_CLIENT_SECRET
  );

  // Jump straight to Google's device account chooser for zero-friction login unless user asked to choose/switch or returned with an error
  if (!session && googleConfigured && choose !== '1' && !initialError) {
    redirect(`/api/auth/google?next=${encodeURIComponent(returnPath)}`);
  }

  return (
    <OAuthAuthorizeClient
      valid
      currentUser={currentUser}
      clientName={client.client_name}
      callbackHost={callbackHost}
      scopes={scopes}
      csrfToken={csrfToken}
      returnPath={returnPath}
      initialError={initialError || undefined}
      params={{
        client_id: client.client_id,
        redirect_uri: redirectUri,
        state,
        scope: scopes.join(' '),
        code_challenge: codeChallenge,
        code_challenge_method: 'S256',
        resource
      }}
    />
  );
}
