import { NextRequest, NextResponse } from 'next/server';
import { put } from '@vercel/blob';
import { SESSION_COOKIE, readSession } from '@/lib/session';

export async function POST(request: NextRequest) {
  if (!readSession(request.cookies.get(SESSION_COOKIE)?.value)) {
    return NextResponse.json({ error: 'Sign in to add a picture.' }, { status: 401 });
  }
  try {
    const formData = await request.formData();
    const file = formData.get('file') as File | null;

    if (!(file instanceof File)) {
      return NextResponse.json({ error: 'No file provided in form data' }, { status: 400 });
    }

    if (!['image/jpeg','image/png','image/webp','image/gif'].includes(file.type) || file.size === 0 || file.size > 5 * 1024 * 1024) {
      return NextResponse.json({ error: 'Choose a JPG, PNG, WebP, or GIF picture under 5 MB.' }, { status: 400 });
    }

    // Sanitize filename
    const sanitizedName = file.name.replace(/[^a-zA-Z0-9.-]/g, '_');
    const filename = `uploads/products/${Date.now()}-${sanitizedName}`;

    // 1. If Vercel Blob credentials exist, upload to cloud
    if (!process.env.KADALINK_DATA_DIR && process.env.BLOB_READ_WRITE_TOKEN) {
      try {
        const blob = await put(filename, file, {
          access: 'public',
          addRandomSuffix: true
        });
        return NextResponse.json({ url: blob.url });
      } catch (blobErr) {
        console.warn('Vercel Blob upload failed, falling back to data URL:', blobErr);
      }
    }

    // 2. Fallback: Convert buffer to data URL so image works in all environments
    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);
    const mimeType = file.type || 'image/jpeg';
    const base64Data = buffer.toString('base64');
    const dataUrl = `data:${mimeType};base64,${base64Data}`;

    return NextResponse.json({ url: dataUrl });
  } catch (error) {
    console.error('File upload error:', error);
    return NextResponse.json({ error: 'Failed to process file upload' }, { status: 500 });
  }
}
