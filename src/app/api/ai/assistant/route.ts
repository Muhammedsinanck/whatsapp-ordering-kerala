import { NextRequest, NextResponse } from 'next/server';
import { SESSION_COOKIE, readSession } from '@/lib/session';
import { isAdminEmail } from '@/lib/accounts';
import {
  buildStoreSystemPrompt,
  parseCommandLocally,
  sanitizeAssistantActions
} from '@/lib/store-assistant';
import type { Store } from '@/types';

async function callGeminiFlash(apiKey: string, systemPrompt: string, message: string) {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`;
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: systemPrompt }] },
      contents: [{ role: 'user', parts: [{ text: message }] }],
      generationConfig: {
        temperature: 0.2,
        responseMimeType: 'application/json',
        thinkingConfig: { thinkingBudget: 0 }
      }
    })
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Gemini API error (${res.status}): ${errText.slice(0, 200)}`);
  }

  const data = await res.json();
  const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
  return JSON.parse(rawText) as { reply?: string; actions?: unknown };
}

async function callGroqLlama(apiKey: string, systemPrompt: string, message: string) {
  const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`
    },
    body: JSON.stringify({
      model: 'llama-3.3-70b-versatile',
      temperature: 0.2,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: message }
      ]
    })
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Groq API error (${res.status}): ${errText.slice(0, 200)}`);
  }

  const data = await res.json();
  const rawText = data?.choices?.[0]?.message?.content || '{}';
  return JSON.parse(rawText) as { reply?: string; actions?: unknown };
}

async function transcribeWithGroqWhisper(apiKey: string, audioBase64: string, mimeType = 'audio/webm') {
  const cleanBase64 = audioBase64.includes(',') ? audioBase64.split(',')[1] : audioBase64;
  const buffer = Buffer.from(cleanBase64, 'base64');
  const ext = mimeType.includes('mp4') ? 'mp4' : mimeType.includes('ogg') ? 'ogg' : 'webm';
  const form = new FormData();
  form.append('file', new Blob([buffer], { type: mimeType }), `voice.${ext}`);
  form.append('model', 'whisper-large-v3-turbo');

  const res = await fetch('https://api.groq.com/openai/v1/audio/transcriptions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}` },
    body: form
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Groq Whisper error (${res.status}): ${errText.slice(0, 200)}`);
  }

  const data = (await res.json()) as { text?: string };
  return (data.text || '').trim();
}

export async function POST(request: NextRequest) {
  const session = readSession(request.cookies.get(SESSION_COOKIE)?.value);
  if (!session) {
    return NextResponse.json({ error: 'Sign in required to use the Store Assistant.' }, { status: 401 });
  }

  try {
    const body = (await request.json()) as {
      message?: string;
      store?: Store;
      provider?: 'auto' | 'gemini' | 'groq' | 'built-in';
      customApiKey?: string;
      audioBase64?: string;
      audioMimeType?: string;
    };

    const store = body.store;
    if (!store || !store.id) {
      return NextResponse.json({ error: 'Store context is required.' }, { status: 400 });
    }

    const canAccess =
      store.ownerEmail.toLowerCase() === session.email.toLowerCase() ||
      (session.role === 'admin' && isAdminEmail(session.email));
    if (!canAccess) {
      return NextResponse.json({ error: 'Unauthorized for this store.' }, { status: 403 });
    }

    const provider = body.provider || 'auto';
    const customKey = typeof body.customApiKey === 'string' ? body.customApiKey.trim() : '';

    const geminiKey =
      provider === 'gemini' && customKey
        ? customKey
        : provider === 'auto' && customKey.startsWith('AIza')
        ? customKey
        : process.env.GEMINI_API_KEY || '';

    const groqKey =
      provider === 'groq' && customKey
        ? customKey
        : provider === 'auto' && customKey.startsWith('gsk_')
        ? customKey
        : process.env.GROQ_API_KEY || '';

    let userMessage = typeof body.message === 'string' ? body.message.trim() : '';
    let transcript: string | undefined;

    if (!userMessage && body.audioBase64) {
      if (!groqKey) {
        return NextResponse.json(
          {
            error:
              'Voice file transcription requires a free Groq API key (Whisper), or use the built-in browser Mic button.'
          },
          { status: 400 }
        );
      }
      transcript = await transcribeWithGroqWhisper(groqKey, body.audioBase64, body.audioMimeType);
      userMessage = transcript;
    }

    if (!userMessage) {
      return NextResponse.json({ error: 'Speak or type a command first.' }, { status: 400 });
    }

    if (provider !== 'built-in') {
      const systemPrompt = buildStoreSystemPrompt(store);

      if ((provider === 'gemini' || provider === 'auto') && geminiKey) {
        const parsed = await callGeminiFlash(geminiKey, systemPrompt, userMessage);
        return NextResponse.json({
          mode: 'gemini',
          transcript,
          reply: parsed.reply || 'Done! Review the proposed change below.',
          actions: sanitizeAssistantActions(store, parsed.actions)
        });
      }

      if ((provider === 'groq' || provider === 'auto') && groqKey) {
        const parsed = await callGroqLlama(groqKey, systemPrompt, userMessage);
        return NextResponse.json({
          mode: 'groq',
          transcript,
          reply: parsed.reply || 'Done! Review the proposed change below.',
          actions: sanitizeAssistantActions(store, parsed.actions)
        });
      }
    }

    // Fallback: Built-in Zero-Cost Parser (works with no external API key)
    const localResult = parseCommandLocally(userMessage, store);
    return NextResponse.json({
      ...localResult,
      transcript
    });
  } catch (error) {
    console.error('Store assistant error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Assistant request failed.' },
      { status: 500 }
    );
  }
}
