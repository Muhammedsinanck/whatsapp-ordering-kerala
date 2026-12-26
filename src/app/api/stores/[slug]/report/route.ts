import { createHash } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { getStoreBySlug } from '@/lib/db';
import { createStoreReport, withReportWrite } from '@/lib/reports-db';
import { checkRateLimit, getClientIp, rateLimitResponse } from '@/lib/rate-limit';
import type { StoreReport, StoreReportReason } from '@/types';

const VALID_REASONS = new Set<StoreReportReason>([
  'impersonation',
  'scam_fraud',
  'counterfeit',
  'inappropriate',
  'other'
]);

type Context = { params: Promise<{ slug: string }> };

export async function POST(request: NextRequest, { params }: Context) {
  const { slug } = await params;
  const cleanSlug = (slug || '').trim().toLowerCase();
  if (!cleanSlug) {
    return NextResponse.json({ error: 'Store slug is required.' }, { status: 400 });
  }

  const ip = getClientIp(request);
  const perStoreLimit = checkRateLimit(`store-report:${ip}:${cleanSlug}`, 3, 60 * 60 * 1000);
  if (!perStoreLimit.allowed) {
    return rateLimitResponse(
      perStoreLimit.retryAfterSeconds,
      'Too many reports submitted for this store recently. Please try again later.'
    );
  }
  const perIpLimit = checkRateLimit(`store-report-ip:${ip}`, 15, 60 * 60 * 1000);
  if (!perIpLimit.allowed) {
    return rateLimitResponse(
      perIpLimit.retryAfterSeconds,
      'Too many reports submitted recently. Please try again later.'
    );
  }

  try {
    const body = (await request.json()) as {
      reason?: string;
      details?: string;
      reporterContact?: string;
    };

    const reasonRaw = typeof body.reason === 'string' ? body.reason.trim() : '';
    if (!VALID_REASONS.has(reasonRaw as StoreReportReason)) {
      return NextResponse.json({ error: 'Please select a valid report reason.' }, { status: 400 });
    }

    const store = await getStoreBySlug(slug);
    if (!store || store.closed) {
      return NextResponse.json({ error: 'Store not found.' }, { status: 404 });
    }

    const details =
      typeof body.details === 'string' && body.details.trim()
        ? body.details.trim().slice(0, 500)
        : undefined;

    const reporterContact =
      typeof body.reporterContact === 'string' && body.reporterContact.trim()
        ? body.reporterContact.trim().slice(0, 120)
        : undefined;

    const reporterIpHash = createHash('sha256').update(ip).digest('hex').slice(0, 16);

    const report: StoreReport = {
      id: `rep-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      storeId: store.id,
      storeSlug: store.slug,
      storeName: store.name,
      ownerEmail: store.ownerEmail,
      reason: reasonRaw as StoreReportReason,
      details,
      reporterContact,
      reporterIpHash,
      createdAt: new Date().toISOString()
    };

    const saved = await withReportWrite(() => createStoreReport(report));
    return NextResponse.json({ ok: true, reportId: saved.id }, { status: 201 });
  } catch (err) {
    console.error('Store report submission failed:', err);
    return NextResponse.json({ error: 'Could not submit report. Please try again.' }, { status: 500 });
  }
}
