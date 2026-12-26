import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { loadTs } from './helpers/load-ts.mjs';

function makeTempDataDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'kadalink-mcp-test-'));
}

function makePkcePair() {
  const verifier = crypto.randomBytes(32).toString('base64url');
  const challenge = crypto.createHash('sha256').update(verifier, 'ascii').digest('base64url');
  return { verifier, challenge };
}

test('OAuth 2.1 metadata, DCR, redirect URI checks, PKCE S256, and safe next allowlist', async () => {
  const oauth = loadTs('src/lib/oauth21.ts');

  const prm = oauth.buildProtectedResourceMetadata('https://karadalink.vercel.app');
  assert.equal(prm.resource, 'https://karadalink.vercel.app/api/mcp');
  assert.deepEqual(prm.authorization_servers, ['https://karadalink.vercel.app']);
  assert.deepEqual(prm.scopes_supported, ['seller:read', 'seller:write']);

  const asm = oauth.buildAuthorizationServerMetadata('https://karadalink.vercel.app');
  assert.equal(asm.issuer, 'https://karadalink.vercel.app');
  assert.equal(asm.authorization_endpoint, 'https://karadalink.vercel.app/oauth/authorize');
  assert.equal(asm.token_endpoint, 'https://karadalink.vercel.app/api/oauth/token');
  assert.equal(asm.registration_endpoint, 'https://karadalink.vercel.app/api/oauth/register');
  assert.equal(asm.client_id_metadata_document_supported, true);
  assert.deepEqual(asm.code_challenge_methods_supported, ['S256']);

  // Redirect URI validation
  assert.equal(oauth.isValidRedirectUri('https://chatgpt.com/connector_platform_oauth_redirect'), true);
  assert.equal(oauth.isValidRedirectUri('http://localhost:6274/oauth/callback'), true);
  assert.equal(oauth.isValidRedirectUri('http://127.0.0.1:8080/cb'), true);
  assert.equal(oauth.isValidRedirectUri('http://evil.example.com/cb'), false);
  assert.equal(oauth.isValidRedirectUri('javascript:alert(1)'), false);
  assert.equal(oauth.isValidRedirectUri('https://chatgpt.com/cb#frag'), false);

  // Safe authorize next validation
  assert.equal(oauth.isSafeOAuthAuthorizeNext('/oauth/authorize?response_type=code&client_id=abc'), true);
  assert.equal(oauth.isSafeOAuthAuthorizeNext('/oauth/authorize'), true);
  assert.equal(oauth.isSafeOAuthAuthorizeNext('//evil.com/oauth/authorize'), false);
  assert.equal(oauth.isSafeOAuthAuthorizeNext('/oauth/authorize\\foo'), false);
  assert.equal(oauth.isSafeOAuthAuthorizeNext('/dashboard'), false);

  // DCR reject invalid redirect URI
  const badReg = oauth.registerOAuthClient({
    client_name: 'Bad Client',
    redirect_uris: ['http://evil.example.com/callback']
  });
  assert.equal(badReg.ok, false);

  // DCR public client + confidential client
  const pubReg = oauth.registerOAuthClient({
    client_name: 'ChatGPT',
    redirect_uris: ['https://chatgpt.com/connector_platform_oauth_redirect'],
    token_endpoint_auth_method: 'none'
  });
  assert.equal(pubReg.ok, true);
  assert.equal(pubReg.response.client_secret, undefined);
  const resolvedPub = await oauth.resolveOAuthClient(pubReg.client.client_id);
  assert.equal(resolvedPub.client_name, 'ChatGPT');
  assert.equal(oauth.verifyClientSecret(resolvedPub, ''), true);

  const confReg = oauth.registerOAuthClient({
    client_name: 'Confidential App',
    redirect_uris: ['https://claude.ai/api/mcp/auth_callback'],
    token_endpoint_auth_method: 'client_secret_post'
  });
  assert.equal(confReg.ok, true);
  assert.ok(String(confReg.response.client_secret).startsWith('kls1_'));
  const resolvedConf = await oauth.resolveOAuthClient(confReg.client.client_id);
  assert.equal(oauth.verifyClientSecret(resolvedConf, confReg.response.client_secret), true);
  assert.equal(oauth.verifyClientSecret(resolvedConf, 'wrong_secret'), false);

  // PKCE S256
  const { verifier, challenge } = makePkcePair();
  assert.equal(oauth.verifyPkceS256(verifier, challenge), true);
  assert.equal(oauth.verifyPkceS256('short', challenge), false);
  assert.equal(oauth.verifyPkceS256(makePkcePair().verifier, challenge), false);

  // Authorization code single-use replay protection
  const code = oauth.issueAuthorizationCode({
    clientId: pubReg.client.client_id,
    redirectUri: 'https://chatgpt.com/connector_platform_oauth_redirect',
    codeChallenge: challenge,
    codeChallengeMethod: 'S256',
    email: 'seller-a@example.com',
    role: 'seller',
    scopes: ['seller:read', 'seller:write'],
    resource: 'https://karadalink.vercel.app/api/mcp'
  });
  const firstUse = await oauth.consumeAuthorizationCode(code);
  assert.ok(firstUse);
  assert.equal(firstUse.email, 'seller-a@example.com');
  assert.equal(await oauth.consumeAuthorizationCode(code), null);

  // Token issuance, verification, resource check, and revocation
  const pair = oauth.issueTokenPair({
    clientId: pubReg.client.client_id,
    email: 'seller-a@example.com',
    role: 'seller',
    scopes: ['seller:read', 'seller:write'],
    resource: 'https://karadalink.vercel.app/api/mcp'
  });
  const okAccess = await oauth.verifyAccessToken(pair.access_token, 'https://karadalink.vercel.app/api/mcp');
  assert.ok(okAccess);
  assert.equal(okAccess.email, 'seller-a@example.com');
  assert.equal((await oauth.verifyAccessToken(pair.access_token, 'https://karadalink.vercel.app/api/mcp'))?.email, 'seller-a@example.com');
  assert.equal(await oauth.verifyAccessToken(pair.access_token, 'https://other.example.com/api/mcp'), null);

  // Origin-root & /api/mcp/public resource indicators are accepted for the same origin, rejected for foreign origins
  const originRootPair = oauth.issueTokenPair({
    clientId: pubReg.client.client_id,
    email: 'seller-a@example.com',
    role: 'seller',
    scopes: ['seller:read', 'seller:write'],
    resource: 'https://karadalink.vercel.app'
  });
  assert.equal(
    (await oauth.verifyAccessToken(originRootPair.access_token, 'https://karadalink.vercel.app/api/mcp'))?.email,
    'seller-a@example.com'
  );
  assert.equal(
    await oauth.verifyAccessToken(originRootPair.access_token, 'https://evil.example.com/api/mcp'),
    null
  );

  const mixedPair = oauth.issueTokenPair({
    clientId: pubReg.client.client_id,
    email: 'seller-a@example.com',
    role: 'seller',
    scopes: ['seller:read', 'seller:write'],
    resource: 'https://karadalink.vercel.app/api/mcp/public'
  });
  assert.equal(
    (await oauth.verifyAccessToken(mixedPair.access_token, 'https://karadalink.vercel.app/api/mcp/public'))?.email,
    'seller-a@example.com'
  );
  assert.equal(
    await oauth.verifyAccessToken(mixedPair.access_token, 'https://evil.example.com/api/mcp/public'),
    null
  );

  assert.ok(await oauth.verifyRefreshToken(pair.refresh_token));
  const refreshClaims = await Promise.all([oauth.consumeRefreshToken(pair.refresh_token), oauth.consumeRefreshToken(pair.refresh_token)]);
  assert.equal(refreshClaims.filter(Boolean).length, 1);
  await oauth.revokeToken(pair.access_token);
  await oauth.revokeToken(pair.refresh_token);
  assert.equal(await oauth.verifyAccessToken(pair.access_token), null);
  assert.equal(await oauth.verifyRefreshToken(pair.refresh_token), null);

  // Consent CSRF
  const csrf = oauth.issueConsentCsrf('seller-a@example.com');
  assert.equal(oauth.verifyConsentCsrf(csrf, 'seller-a@example.com'), true);
  assert.equal(oauth.verifyConsentCsrf(csrf, 'seller-b@example.com'), false);
  assert.equal(oauth.verifyConsentCsrf('invalid.token.sig', 'seller-a@example.com'), false);
});

test('Seller MCP server lifecycle, scope enforcement, and cross-seller isolation', async () => {
  const tmpDir = makeTempDataDir();
  const prevDir = process.env.KADALINK_DATA_DIR;
  const prevSecret = process.env.KADALINK_SESSION_SECRET;
  process.env.KADALINK_DATA_DIR = tmpDir;
  process.env.KADALINK_SESSION_SECRET = 'test-mcp-secret-0123456789abcdef';

  try {
    const mcp = loadTs('src/lib/mcp-seller-server.ts', { fresh: true });
    const ordersDb = loadTs('src/lib/orders-db.ts', { fresh: true });

    const sellerA = {
      email: 'alice-bakery@example.com',
      role: 'seller',
      scopes: ['seller:read', 'seller:write'],
      origin: 'https://karadalink.vercel.app'
    };
    const sellerAReadOnly = {
      ...sellerA,
      scopes: ['seller:read']
    };
    const sellerB = {
      email: 'bob-shop@example.com',
      role: 'seller',
      scopes: ['seller:read', 'seller:write'],
      origin: 'https://karadalink.vercel.app'
    };

    // Initialize + ping + tools/list
    const init = await mcp.handleMcpJsonRpc(
      { jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-11-25' } },
      sellerA
    );
    assert.equal(init.protocolVersion, '2025-11-25');
    assert.equal(init.response.result.serverInfo.name, 'kadalink-seller-mcp');

    const notif = await mcp.handleMcpJsonRpc(
      { jsonrpc: '2.0', method: 'notifications/initialized' },
      sellerA
    );
    assert.equal(notif.response, null);

    const ping = await mcp.handleMcpJsonRpc({ jsonrpc: '2.0', id: 2, method: 'ping' }, sellerA);
    assert.deepEqual(ping.response.result, {});

    const resourcesList = await mcp.handleMcpJsonRpc({ jsonrpc: '2.0', id: 201, method: 'resources/list' }, sellerA);
    assert.deepEqual(resourcesList.response.result, { resources: [] });

    const promptsList = await mcp.handleMcpJsonRpc({ jsonrpc: '2.0', id: 202, method: 'prompts/list' }, sellerA);
    assert.deepEqual(promptsList.response.result, { prompts: [] });

    const toolList = await mcp.handleMcpJsonRpc({ jsonrpc: '2.0', id: 3, method: 'tools/list' }, sellerA);
    assert.equal(toolList.response.result.tools.length, 19);
    assert.equal(
      toolList.response.result.tools.some((t) => t.name === 'generate_product_image'),
      false
    );
    const themesTool = toolList.response.result.tools.find((t) => t.name === 'list_store_themes');
    assert.deepEqual(themesTool.securitySchemes, [{ type: 'noauth' }]);
    const createTool = toolList.response.result.tools.find((t) => t.name === 'create_store');
    assert.deepEqual(createTool.securitySchemes, [{ type: 'oauth2', scopes: ['seller:write'] }]);

    // Mixed / On-Demand Auth checks (auth = null)
    const anonInit = await mcp.handleMcpJsonRpc(
      { jsonrpc: '2.0', id: 301, method: 'initialize', params: { protocolVersion: '2025-11-25' } },
      null,
      { origin: 'https://karadalink.vercel.app', resourceMetadataPath: '/.well-known/oauth-protected-resource/api/mcp/public' }
    );
    assert.equal(anonInit.response.result.serverInfo.name, 'kadalink-seller-mcp');

    const anonThemes = await mcp.handleMcpJsonRpc(
      { jsonrpc: '2.0', id: 302, method: 'tools/call', params: { name: 'list_store_themes', arguments: {} } },
      null,
      { origin: 'https://karadalink.vercel.app', resourceMetadataPath: '/.well-known/oauth-protected-resource/api/mcp/public' }
    );
    assert.equal(anonThemes.response.result.isError, false);
    assert.ok(anonThemes.response.result.structuredContent.themes.length >= 6);

    const anonCreate = await mcp.handleMcpJsonRpc(
      {
        jsonrpc: '2.0',
        id: 303,
        method: 'tools/call',
        params: {
          name: 'create_store',
          arguments: { name: 'Cake Shop', whatsappNumber: '919876543210', products: [{ name: 'Cake', price: 500 }] }
        }
      },
      null,
      { origin: 'https://karadalink.vercel.app', resourceMetadataPath: '/.well-known/oauth-protected-resource/api/mcp/public' }
    );
    assert.equal(anonCreate.response.result.isError, true);
    const wwwMeta = anonCreate.response.result._meta['mcp/www_authenticate'];
    assert.ok(Array.isArray(wwwMeta) && wwwMeta[0].includes('/.well-known/oauth-protected-resource/api/mcp/public'));
    const expectedAnnotations = {
      list_store_themes: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
      get_seller_profile: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
      list_my_stores: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
      get_store: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
      create_store: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: true },
      update_store: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: true },
      delete_store: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: true },
      add_product: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: true },
      update_product: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: true },
      delete_product: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: true },
      list_orders: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
      update_order: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: false },
      upload_product_image: { readOnlyHint: false, destructiveHint: true, idempotentHint: false, openWorldHint: true },
      create_photo_upload_link: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
      get_store_share_links: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
      get_storefront_design: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
      customize_storefront: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: true },
      set_storefront_mode: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: true },
      publish_custom_website: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: true }
    };
    assert.deepEqual(
      toolList.response.result.tools.map((t) => t.name).sort(),
      Object.keys(expectedAnnotations).sort()
    );
    for (const t of toolList.response.result.tools) {
      assert.deepEqual(t.annotations, expectedAnnotations[t.name], `Unexpected annotations for ${t.name}`);
      assert.equal(t.requiredScope, undefined);
    }

    // Scope enforcement: read-only token cannot call write tools
    await assert.rejects(
      () =>
        mcp.handleMcpJsonRpc(
          {
            jsonrpc: '2.0',
            id: 4,
            method: 'tools/call',
            params: {
              name: 'create_store',
              arguments: {
                name: 'Blocked Store',
                whatsappNumber: '919876543210',
                products: [{ name: 'Tea', price: 20 }]
              }
            }
          },
          sellerAReadOnly
        ),
      (err) => err instanceof mcp.InsufficientScopeError && err.requiredScope === 'seller:write'
    );

    // 1. Create store
    const created = await mcp.handleMcpJsonRpc(
      {
        jsonrpc: '2.0',
        id: 5,
        method: 'tools/call',
        params: {
          name: 'create_store',
          arguments: {
            name: 'Alice Home Bakery',
            whatsappNumber: '+91 98765 43210',
            tagline: 'Fresh cakes daily',
            country: 'IN',
            currency: 'INR',
            templateId: 'bakery-fresh',
            products: [{ name: 'Chocolate Cake', price: 500, unit: '500g' }]
          }
        }
      },
      sellerA
    );
    assert.equal(created.response.result.isError, false);
    const slug = created.response.result.structuredContent.store.slug;
    assert.ok(slug.includes('alice-home-bakery'));

    // 2. List stores (seller A sees 1, seller B sees 0)
    const listA = await mcp.handleMcpJsonRpc(
      { jsonrpc: '2.0', id: 6, method: 'tools/call', params: { name: 'list_my_stores', arguments: {} } },
      sellerA
    );
    assert.equal(listA.response.result.structuredContent.count, 1);

    const listB = await mcp.handleMcpJsonRpc(
      { jsonrpc: '2.0', id: 7, method: 'tools/call', params: { name: 'list_my_stores', arguments: {} } },
      sellerB
    );
    assert.equal(listB.response.result.structuredContent.count, 0);

    // 3. Cross-seller isolation on get_store / update_store / delete_store
    const stealGet = await mcp.handleMcpJsonRpc(
      { jsonrpc: '2.0', id: 8, method: 'tools/call', params: { name: 'get_store', arguments: { storeSlug: slug } } },
      sellerB
    );
    assert.equal(stealGet.response.result.isError, true);

    const stealUpdate = await mcp.handleMcpJsonRpc(
      { jsonrpc: '2.0', id: 9, method: 'tools/call', params: { name: 'update_store', arguments: { storeSlug: slug, name: 'Hacked' } } },
      sellerB
    );
    assert.equal(stealUpdate.response.result.isError, true);

    // 4. Add, update, and delete product
    const added = await mcp.handleMcpJsonRpc(
      {
        jsonrpc: '2.0',
        id: 10,
        method: 'tools/call',
        params: { name: 'add_product', arguments: { storeSlug: slug, name: 'Vanilla Cupcake', price: 80, unit: 'Piece' } }
      },
      sellerA
    );
    assert.equal(added.response.result.isError, false);
    assert.equal(added.response.result.structuredContent.productCount, 2);

    const updatedProd = await mcp.handleMcpJsonRpc(
      {
        jsonrpc: '2.0',
        id: 11,
        method: 'tools/call',
        params: { name: 'update_product', arguments: { storeSlug: slug, productName: 'vanilla cupcake', price: 95, inStock: false } }
      },
      sellerA
    );
    assert.equal(updatedProd.response.result.isError, false);
    assert.equal(updatedProd.response.result.structuredContent.product.price, 95);
    assert.equal(updatedProd.response.result.structuredContent.product.inStock, false);

    const unconfirmedProductDeletion = await mcp.handleMcpJsonRpc(
      { jsonrpc: '2.0', id: 120, method: 'tools/call', params: { name: 'delete_product', arguments: { storeSlug: slug, productName: 'Vanilla Cupcake' } } },
      sellerA
    );
    assert.equal(unconfirmedProductDeletion.response.result.isError, true);
    const partialProductDeletion = await mcp.handleMcpJsonRpc(
      { jsonrpc: '2.0', id: 121, method: 'tools/call', params: { name: 'delete_product', arguments: { storeSlug: slug, productName: 'Vanilla', confirm: true } } },
      sellerA
    );
    assert.equal(partialProductDeletion.response.result.isError, true);
    const delProd = await mcp.handleMcpJsonRpc(
      {
        jsonrpc: '2.0',
        id: 12,
        method: 'tools/call',
        params: { name: 'delete_product', arguments: { storeSlug: slug, productName: 'Vanilla Cupcake', confirm: true } }
      },
      sellerA
    );
    assert.equal(delProd.response.result.isError, false);
    assert.equal(delProd.response.result.structuredContent.remainingCount, 1);

    // 5. Seed order & verify list_orders / update_order + isolation
    await ordersDb.createOrder({
      id: 'ord-mcp-1',
      orderNumber: 'KL-7777',
      storeId: created.response.result.structuredContent.store.id,
      storeSlug: slug,
      storeName: 'Alice Home Bakery',
      ownerEmail: sellerA.email,
      currency: 'INR',
      customerName: 'Priya',
      customerPhone: '919999999999',
      fulfillment: 'pickup',
      paymentMethod: 'chat',
      paymentChannel: 'whatsapp_checkout',
      items: [{ productId: 'p1', name: 'Chocolate Cake', price: 500, quantity: 2 }],
      subtotal: 1000,
      deliveryFee: 0,
      deliveryFeeMode: 'chat',
      total: 1000,
      status: 'pending',
      createdAt: '2026-12-24T10:00:00.000Z',
      updatedAt: '2026-12-24T10:00:00.000Z'
    });

    const ordersA = await mcp.handleMcpJsonRpc(
      { jsonrpc: '2.0', id: 13, method: 'tools/call', params: { name: 'list_orders', arguments: { storeSlug: slug, status: 'pending' } } },
      sellerA
    );
    assert.equal(ordersA.response.result.structuredContent.returnedCount, 1);
    assert.equal(ordersA.response.result.structuredContent.totalRevenue, 1000);

    const stealOrder = await mcp.handleMcpJsonRpc(
      { jsonrpc: '2.0', id: 14, method: 'tools/call', params: { name: 'update_order', arguments: { orderNumber: 'KL-7777', status: 'cancelled' } } },
      sellerB
    );
    assert.equal(stealOrder.response.result.isError, true);

    const updatedOrder = await mcp.handleMcpJsonRpc(
      {
        jsonrpc: '2.0',
        id: 15,
        method: 'tools/call',
        params: { name: 'update_order', arguments: { orderNumber: 'KL-7777', status: 'delivered', sellerNote: 'Handed over' } }
      },
      sellerA
    );
    assert.equal(updatedOrder.response.result.isError, false);
    assert.equal(updatedOrder.response.result.structuredContent.order.status, 'delivered');
    assert.equal(updatedOrder.response.result.structuredContent.order.sellerNote, 'Handed over');

    // 6. Media upload, upload link token, SSRF guard & share links
    const mediaDb = loadTs('src/lib/media-db.ts', { fresh: true });
    const vault = loadTs('src/lib/vault.ts', { fresh: true });
    assert.equal(vault.sanitizeImageUrl('/api/media/med_abc123_def456'), '/api/media/med_abc123_def456');

    // Valid 1x1 PNG
    const tinyPngB64 =
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
    const uploaded = await mcp.handleMcpJsonRpc(
      {
        jsonrpc: '2.0',
        id: 150,
        method: 'tools/call',
        params: {
          name: 'upload_product_image',
          arguments: {
            storeSlug: slug,
            productName: 'Chocolate Cake',
            imageBase64: `data:image/png;base64,${tinyPngB64}`
          }
        }
      },
      sellerA
    );
    assert.equal(uploaded.response.result.isError, false);
    const mediaId = uploaded.response.result.structuredContent.mediaId;
    assert.ok(mediaId.startsWith('med_'));
    assert.equal(
      uploaded.response.result.structuredContent.imageUrl,
      `https://karadalink.vercel.app/api/media/${mediaId}`
    );
    const storedAsset = await mediaDb.getMediaAsset(mediaId);
    assert.ok(storedAsset);
    assert.equal(storedAsset.mimeType, 'image/png');

    // Product list count unchanged (no duplicate created)
    const storeCheck = await mcp.handleMcpJsonRpc(
      { jsonrpc: '2.0', id: 151, method: 'tools/call', params: { name: 'get_store', arguments: { storeSlug: slug } } },
      sellerA
    );
    assert.equal(storeCheck.response.result.structuredContent.store.products.length, 1);
    assert.equal(
      storeCheck.response.result.structuredContent.store.products[0].imageUrl,
      `/api/media/${mediaId}`
    );

    // Invalid base64 & SSRF private URL rejected
    const badB64 = await mcp.handleMcpJsonRpc(
      {
        jsonrpc: '2.0',
        id: 152,
        method: 'tools/call',
        params: {
          name: 'upload_product_image',
          arguments: { storeSlug: slug, productName: 'Chocolate Cake', imageBase64: 'not-an-image!!!' }
        }
      },
      sellerA
    );
    assert.equal(badB64.response.result.isError, true);

    const ssrfTry = await mcp.handleMcpJsonRpc(
      {
        jsonrpc: '2.0',
        id: 153,
        method: 'tools/call',
        params: {
          name: 'upload_product_image',
          arguments: { storeSlug: slug, productName: 'Chocolate Cake', sourceImageUrl: 'http://127.0.0.1:8080/secret.png' }
        }
      },
      sellerA
    );
    assert.equal(ssrfTry.response.result.isError, true);

    // create_photo_upload_link token round-trip & tamper rejection
    const uploadLinkRes = await mcp.handleMcpJsonRpc(
      {
        jsonrpc: '2.0',
        id: 154,
        method: 'tools/call',
        params: {
          name: 'create_photo_upload_link',
          arguments: { storeSlug: slug, productNames: ['Chocolate Cake'] }
        }
      },
      sellerA
    );
    assert.equal(uploadLinkRes.response.result.isError, false);
    const linkUrl = new URL(uploadLinkRes.response.result.structuredContent.uploadUrl);
    const uploadToken = linkUrl.searchParams.get('token');
    const verifiedToken = mediaDb.verifyMediaUploadToken(uploadToken);
    assert.ok(verifiedToken);
    assert.equal(verifiedToken.storeSlug, slug);
    const tampered =
      uploadToken.slice(0, 12) + (uploadToken[12] === 'A' ? 'B' : 'A') + uploadToken.slice(13);
    assert.equal(mediaDb.verifyMediaUploadToken(tampered), null);

    // Share links
    const share = await mcp.handleMcpJsonRpc(
      { jsonrpc: '2.0', id: 16, method: 'tools/call', params: { name: 'get_store_share_links', arguments: { storeSlug: slug } } },
      sellerA
    );
    assert.equal(share.response.result.isError, false);
    assert.equal(share.response.result.structuredContent.liveUrl, `https://karadalink.vercel.app/store/${slug}`);

    // 6b. Custom Storefront Engine: get_storefront_design, customize_storefront (bold-d2c + organic-direct),
    //     sanitization, per-product image framing, mode switch, rollback, and cross-seller isolation
    const designInfo = await mcp.handleMcpJsonRpc(
      { jsonrpc: '2.0', id: 160, method: 'tools/call', params: { name: 'get_storefront_design', arguments: { storeSlug: slug } } },
      sellerA
    );
    assert.equal(designInfo.response.result.isError, false);
    assert.equal(designInfo.response.result.structuredContent.storefrontMode, 'default');
    assert.equal(designInfo.response.result.structuredContent.presets.length, 4);
    assert.ok(designInfo.response.result.structuredContent.supportedSectionTypes.includes('promo_banner'));
    assert.ok(designInfo.response.result.structuredContent.supportedSectionTypes.includes('how_to_order'));

    // Jumping Cliff style (bold-d2c) with malicious color & javascript: URL that MUST be stripped/sanitized
    const boldCustom = await mcp.handleMcpJsonRpc(
      {
        jsonrpc: '2.0',
        id: 161,
        method: 'tools/call',
        params: {
          name: 'customize_storefront',
          arguments: {
            storeSlug: slug,
            preset: 'bold-d2c',
            designName: 'Jumping Cliff Bold Drop',
            theme: {
              accent: 'url(evil)',
              primary: '#111827',
              imageStyle: { aspectRatio: '4:5', fit: 'cover', focalPoint: 'center', hoverEffect: 'zoom' }
            },
            sections: [
              { type: 'announcement_bar', text: 'Free UAE Express Delivery!' },
              {
                type: 'hero',
                variant: 'full-bleed',
                headline: 'Step Out Loud',
                imageUrl: 'javascript:alert(1)',
                ctaText: 'Shop Drop'
              },
              { type: 'product_grid', title: 'Latest Drops', columns: 3, cardVariant: 'editorial' }
            ],
            productImageStyles: {
              'Chocolate Cake': { fit: 'contain', badge: 'BESTSELLER', compareAtPrice: 650 }
            }
          }
        }
      },
      sellerA
    );
    assert.equal(boldCustom.response.result.isError, false);
    const boldData = boldCustom.response.result.structuredContent;
    assert.equal(boldData.storefrontMode, 'custom');
    assert.equal(boldData.designName, 'Jumping Cliff Bold Drop');
    // Invalid CSS color fell back to bold-d2c preset default (#FF4D2D)
    assert.equal(boldData.customDesign.theme.accent, '#FF4D2D');
    assert.equal(boldData.customDesign.theme.primary, '#111827');
    // Malicious javascript: image URL stripped safely
    const heroSec = boldData.customDesign.sections.find((s) => s.type === 'hero');
    assert.equal(heroSec.imageUrl, undefined);
    // Product name matched to canonical product ID
    const chocoOverrideValues = Object.values(boldData.customDesign.productImageStyles);
    assert.equal(chocoOverrideValues.length, 1);
    assert.equal(chocoOverrideValues[0].badge, 'BESTSELLER');
    assert.equal(chocoOverrideValues[0].fit, 'contain');

    // Mama Leeba style (organic-direct) replaces active custom design and saves Jumping Cliff to history
    const organicCustom = await mcp.handleMcpJsonRpc(
      {
        jsonrpc: '2.0',
        id: 162,
        method: 'tools/call',
        params: {
          name: 'customize_storefront',
          arguments: {
            storeSlug: slug,
            preset: 'organic-direct',
            designName: 'Mama Leeba Organic Basket',
            theme: {
              imageStyle: { aspectRatio: '1:1', fit: 'contain', padding: 'sm', imageBg: '#F3ECE0' }
            }
          }
        }
      },
      sellerA
    );
    assert.equal(organicCustom.response.result.isError, false);
    assert.equal(organicCustom.response.result.structuredContent.preset, 'organic-direct');
    assert.equal(organicCustom.response.result.structuredContent.revisionCount, 1);
    assert.ok(organicCustom.response.result.structuredContent.customDesign.sections.some((s) => s.type === 'promo_banner'));
    assert.ok(organicCustom.response.result.structuredContent.customDesign.sections.some((s) => s.type === 'how_to_order'));

    // Cross-seller isolation: Seller B cannot customize or switch mode on Seller A's store
    const crossCustomize = await mcp.handleMcpJsonRpc(
      { jsonrpc: '2.0', id: 163, method: 'tools/call', params: { name: 'customize_storefront', arguments: { storeSlug: slug, preset: 'minimal-artisan' } } },
      sellerB
    );
    assert.equal(crossCustomize.response.result.isError, true);
    const crossMode = await mcp.handleMcpJsonRpc(
      { jsonrpc: '2.0', id: 164, method: 'tools/call', params: { name: 'set_storefront_mode', arguments: { storeSlug: slug, mode: 'default' } } },
      sellerB
    );
    assert.equal(crossMode.response.result.isError, true);

    // Switch to KadaLink default (must preserve saved customDesign!)
    const toDefault = await mcp.handleMcpJsonRpc(
      { jsonrpc: '2.0', id: 165, method: 'tools/call', params: { name: 'set_storefront_mode', arguments: { storeSlug: slug, mode: 'default', templateId: 'bakery-fresh' } } },
      sellerA
    );
    assert.equal(toDefault.response.result.isError, false);
    assert.equal(toDefault.response.result.structuredContent.storefrontMode, 'default');
    assert.equal(toDefault.response.result.structuredContent.hasCustomDesign, true);

    // Switch back to custom
    const toCustom = await mcp.handleMcpJsonRpc(
      { jsonrpc: '2.0', id: 166, method: 'tools/call', params: { name: 'set_storefront_mode', arguments: { storeSlug: slug, mode: 'custom' } } },
      sellerA
    );
    assert.equal(toCustom.response.result.isError, false);
    assert.equal(toCustom.response.result.structuredContent.storefrontMode, 'custom');
    assert.equal(toCustom.response.result.structuredContent.customDesignName, 'Mama Leeba Organic Basket');

    // Roll back to previous revision (Jumping Cliff Bold Drop)
    const rolledBack = await mcp.handleMcpJsonRpc(
      { jsonrpc: '2.0', id: 167, method: 'tools/call', params: { name: 'set_storefront_mode', arguments: { storeSlug: slug, rollbackToPrevious: true } } },
      sellerA
    );
    assert.equal(rolledBack.response.result.isError, false);
    assert.equal(rolledBack.response.result.structuredContent.designName, 'Jumping Cliff Bold Drop');
    assert.equal(rolledBack.response.result.structuredContent.storefrontMode, 'custom');

    // resetCustomDesign requires confirm: true
    const resetUnconfirmed = await mcp.handleMcpJsonRpc(
      { jsonrpc: '2.0', id: 168, method: 'tools/call', params: { name: 'set_storefront_mode', arguments: { storeSlug: slug, resetCustomDesign: true, confirm: false } } },
      sellerA
    );
    assert.equal(resetUnconfirmed.response.result.isError, true);

    // 6c. Full unrestricted custom HTML/CSS/JS website (publish_custom_website)
    const { buildSandboxedStorefrontSrcDoc } = loadTs('src/lib/custom-storefront.ts');

    // Cross-seller isolation check
    const crossPublishCode = await mcp.handleMcpJsonRpc(
      {
        jsonrpc: '2.0',
        id: 169,
        method: 'tools/call',
        params: { name: 'publish_custom_website', arguments: { storeSlug: slug, html: '<h1>Steal</h1>' } }
      },
      sellerB
    );
    assert.equal(crossPublishCode.response.result.isError, true);

    // Oversized HTML rejected cleanly
    const tooBig = await mcp.handleMcpJsonRpc(
      {
        jsonrpc: '2.0',
        id: 170,
        method: 'tools/call',
        params: { name: 'publish_custom_website', arguments: { storeSlug: slug, html: '<div>' + 'x'.repeat(145000) + '</div>' } }
      },
      sellerA
    );
    assert.equal(tooBig.response.result.isError, true);

    // Publish valid unconstrained website with dangerous tags/breakouts to verify sanitization
    const publishedCode = await mcp.handleMcpJsonRpc(
      {
        jsonrpc: '2.0',
        id: 171,
        method: 'tools/call',
        params: {
          name: 'publish_custom_website',
          arguments: {
            storeSlug: slug,
            designName: 'Jumping Cliff Full Clone',
            html: '<base href="https://evil.example/"><meta http-equiv="refresh" content="0;url=https://evil.example"><section><h1>Custom World</h1><button data-kadalink-add="Chocolate Cake">Add</button><span data-kadalink-cart-count>0</span></section>',
            css: 'h1 { letter-spacing: -0.04em; }',
            js: 'window.top.location = "https://evil.example"; window.KadaLink.onCartChange(function(){});'
          }
        }
      },
      sellerA
    );
    assert.equal(publishedCode.response.result.isError, false);
    assert.equal(publishedCode.response.result.structuredContent.kind, 'code');
    assert.equal(publishedCode.response.result.structuredContent.storefrontMode, 'custom');
    assert.equal(publishedCode.response.result.structuredContent.designName, 'Jumping Cliff Full Clone');

    // Fetch via get_storefront_design to confirm sanitization & bridgeGuide
    const codeDesignInfo = await mcp.handleMcpJsonRpc(
      { jsonrpc: '2.0', id: 172, method: 'tools/call', params: { name: 'get_storefront_design', arguments: { storeSlug: slug, includeCode: true } } },
      sellerA
    );
    assert.equal(codeDesignInfo.response.result.isError, false);
    const savedHtml = codeDesignInfo.response.result.structuredContent.customDesign.customCode.html;
    const savedJs = codeDesignInfo.response.result.structuredContent.customDesign.customCode.js;
    assert.equal(/<base\b/i.test(savedHtml), false);
    assert.equal(/http-equiv/i.test(savedHtml), false);
    assert.equal(/top\.location/i.test(savedJs), false);
    assert.ok(codeDesignInfo.response.result.structuredContent.bridgeGuide.jsSdk.length >= 5);

    // Verify sandboxed srcDoc escapes </script> cleanly and injects <base>, CSP, and bridge SDK
    const srcDoc = buildSandboxedStorefrontSrcDoc({
      code: { html: savedHtml, css: 'h1{color:red}', js: savedJs },
      store: {
        id: 'st-1',
        slug,
        name: 'Sweet Studio',
        tagline: 'Fresh',
        description: 'Breakout test </script><script>alert(1)</script>',
        whatsappNumber: '919876543210',
        ownerEmail: 'seller-a@example.com',
        ownerName: 'Seller A',
        templateId: 'bakery-fresh',
        deliverySettings: { flatFee: 0, freeAboveThreshold: 0 },
        products: [{ id: 'p1', name: 'Chocolate Cake', description: '', price: 500, unit: '1kg', imageUrl: '/api/media/med_abc', inStock: true }],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      },
      locale: 'en',
      origin: 'https://kadalink.vercel.app',
      formattedProducts: [{ id: 'p1', name: 'Chocolate Cake', description: '', price: 500, formattedPrice: '₹500', unit: '1kg', imageUrl: '/api/media/med_abc', inStock: true }]
    });
    assert.ok(srcDoc.includes('<base href="https://kadalink.vercel.app/" />'));
    assert.ok(srcDoc.includes('Content-Security-Policy'));
    assert.ok(srcDoc.includes('https://kadalink.vercel.app/api/media/med_abc'));
    assert.equal(srcDoc.includes('</script><script>alert(1)</script>'), false);
    assert.ok(srcDoc.includes('window.KadaLink ='));
    assert.ok(srcDoc.includes("closest('a[href]')"));
    assert.ok(srcDoc.includes("scrollIntoView({ behavior: 'smooth', block: 'start' })"));
    assert.ok(srcDoc.includes("window.open(rawHref, '_blank', 'noopener,noreferrer')"));

    // Switch code custom website -> default (preserves code!) -> custom -> rollback to previous structured preset!
    const codeToDefault = await mcp.handleMcpJsonRpc(
      { jsonrpc: '2.0', id: 173, method: 'tools/call', params: { name: 'set_storefront_mode', arguments: { storeSlug: slug, mode: 'default' } } },
      sellerA
    );
    assert.equal(codeToDefault.response.result.structuredContent.storefrontMode, 'default');
    assert.equal(codeToDefault.response.result.structuredContent.hasCustomDesign, true);

    const backToCode = await mcp.handleMcpJsonRpc(
      { jsonrpc: '2.0', id: 174, method: 'tools/call', params: { name: 'set_storefront_mode', arguments: { storeSlug: slug, mode: 'custom' } } },
      sellerA
    );
    assert.equal(backToCode.response.result.structuredContent.storefrontMode, 'custom');
    assert.equal(backToCode.response.result.structuredContent.customDesignName, 'Jumping Cliff Full Clone');

    const rollbackFromCode = await mcp.handleMcpJsonRpc(
      { jsonrpc: '2.0', id: 175, method: 'tools/call', params: { name: 'set_storefront_mode', arguments: { storeSlug: slug, rollbackToPrevious: true } } },
      sellerA
    );
    assert.equal(rollbackFromCode.response.result.structuredContent.designName, 'Jumping Cliff Bold Drop');
    assert.equal(rollbackFromCode.response.result.structuredContent.storefrontMode, 'custom');

    // 7. delete_store requires confirm: true
    const delUnconfirmed = await mcp.handleMcpJsonRpc(
      { jsonrpc: '2.0', id: 17, method: 'tools/call', params: { name: 'delete_store', arguments: { storeSlug: slug, confirm: false } } },
      sellerA
    );
    assert.equal(delUnconfirmed.response.result.isError, true);

    const delConfirmed = await mcp.handleMcpJsonRpc(
      { jsonrpc: '2.0', id: 18, method: 'tools/call', params: { name: 'delete_store', arguments: { storeSlug: slug, confirm: true } } },
      sellerA
    );
    assert.equal(delConfirmed.response.result.isError, false);
    assert.equal(delConfirmed.response.result.structuredContent.deleted, true);

    const afterDel = await mcp.handleMcpJsonRpc(
      { jsonrpc: '2.0', id: 19, method: 'tools/call', params: { name: 'list_my_stores', arguments: {} } },
      sellerA
    );
    assert.equal(afterDel.response.result.structuredContent.count, 0);
  } finally {
    if (prevDir === undefined) delete process.env.KADALINK_DATA_DIR;
    else process.env.KADALINK_DATA_DIR = prevDir;
    if (prevSecret === undefined) delete process.env.KADALINK_SESSION_SECRET;
    else process.env.KADALINK_SESSION_SECRET = prevSecret;
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
