import fs from 'node:fs';
import path from 'node:path';
import { list, put } from '@vercel/blob';
import { decryptVaultPayload, encryptVaultPayload, getVaultBlobPath } from '@/lib/vault';
import { BLOB_WRITE_TIMEOUT_MS, isBlobAvailable, reportBlobFailure, withBlobTimeout } from '@/lib/blob-health';

export type AiChatLogEventType =
  | 'chat_turn'
  | 'confirmation'
  | 'client_error'
  | 'server_error';

export type AiChatLogStatus =
  | 'ok'
  | 'error'
  | 'fallback'
  | 'pending_confirm'
  | 'confirmed'
  | 'cancelled';

export interface AiChatAuditEntry {
  id: string;
  createdAt: string;
  userEmail: string;
  currentPath?: string;
  activeStoreSlug?: string;
  eventType: AiChatLogEventType;
  status: AiChatLogStatus;
  inputMode?: 'voice' | 'text' | 'action';
  userMessage?: string;
  transcript?: string;
  assistantReply?: string;
  provider?: string;
  model?: string;
  latencyMs?: number;
  uiDirectives?: Array<{ type: string; path?: string; tab?: string; storeSlug?: string; productName?: string }>;
  actions?: Array<{ type: string; summary: string; storeSlug?: string }>;
  errorMessage?: string;
  debugDetail?: string;
}

const DEFAULT_DATA_DIR = path.join(process.cwd(), '.kadalink-data');
function getDataDir(): string {
  return process.env.KADALINK_DATA_DIR || DEFAULT_DATA_DIR;
}
function getChatLogsFile(): string {
  return path.join(getDataDir(), 'ai-chat-logs.json');
}

const MAX_LOG_ENTRIES = 500;
const CACHE_TTL_MS = 10_000;

let memoryLogs: AiChatAuditEntry[] | null = null;
let lastSync = 0;
let writeQueue: Promise<void> = Promise.resolve();

function hasBlobToken(): boolean {
  return isBlobAvailable();
}

function readLocalLogs(): AiChatAuditEntry[] {
  try {
    const file = getChatLogsFile();
    if (!fs.existsSync(file)) return [];
    const parsed = JSON.parse(fs.readFileSync(file, 'utf8'));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeLocalLogs(logs: AiChatAuditEntry[]): void {
  try {
    fs.mkdirSync(getDataDir(), { recursive: true });
    fs.writeFileSync(getChatLogsFile(), JSON.stringify(logs, null, 2), 'utf8');
  } catch (err) {
    console.warn('Could not write local AI chat logs:', err);
  }
}

async function writeEncryptedLogsBlob(logs: AiChatAuditEntry[]): Promise<void> {
  const vaultPath = getVaultBlobPath('ai-chat-logs');
  await put(vaultPath, encryptVaultPayload(logs), {
    access: 'public',
    contentType: 'application/octet-stream',
    addRandomSuffix: false,
    allowOverwrite: true
  });
}

/** Loads persisted AI chat turns and chatbot errors from Vercel Blob vault or local disk. */
export async function getAllAiChatLogs(): Promise<AiChatAuditEntry[]> {
  const now = Date.now();
  if (memoryLogs && now - lastSync < CACHE_TTL_MS) {
    return memoryLogs;
  }

  if (hasBlobToken()) {
    try {
      const vaultPath = getVaultBlobPath('ai-chat-logs');
      const { blobs } = await withBlobTimeout(list({ prefix: vaultPath }), 'ai-chat-logs list');
      const encryptedBlob = blobs.find((b) => b.pathname === vaultPath);
      if (encryptedBlob) {
        const res = await withBlobTimeout(fetch(encryptedBlob.url, { cache: 'no-store' }), 'ai-chat-logs fetch');
        if (res.ok) {
          const decrypted = decryptVaultPayload<AiChatAuditEntry[]>(await res.text());
          if (Array.isArray(decrypted)) {
            writeLocalLogs(decrypted);
            memoryLogs = decrypted;
            lastSync = now;
            return decrypted;
          }
        }
      }
    } catch (err) {
      reportBlobFailure('ai-chat-logs read', err);
    }
  }

  const local = readLocalLogs();
  memoryLogs = local;
  lastSync = now;
  return local;
}

/** Appends a chat interaction or chatbot error entry to the admin audit log. */
export async function recordAiChatLog(
  input: Omit<AiChatAuditEntry, 'id' | 'createdAt'> & { createdAt?: string }
): Promise<AiChatAuditEntry> {
  const entry: AiChatAuditEntry = {
    ...input,
    userEmail: input.userEmail.trim().toLowerCase(),
    userMessage: input.userMessage?.slice(0, 1200),
    transcript: input.transcript?.slice(0, 1200),
    assistantReply: input.assistantReply?.slice(0, 1600),
    errorMessage: input.errorMessage?.slice(0, 800),
    debugDetail: input.debugDetail?.slice(0, 1200),
    id: `ail-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    createdAt: input.createdAt || new Date().toISOString()
  };

  const operation = async () => {
    const current = await getAllAiChatLogs();
    const updated = [...current, entry].slice(-MAX_LOG_ENTRIES);
    memoryLogs = updated;
    lastSync = Date.now();
    writeLocalLogs(updated);
    if (hasBlobToken()) {
      try {
        await withBlobTimeout(writeEncryptedLogsBlob(updated), 'ai-chat-logs write', BLOB_WRITE_TIMEOUT_MS);
      } catch (err) {
        reportBlobFailure('ai-chat-logs write', err);
      }
    }
  };

  const chained = writeQueue.then(operation);
  writeQueue = chained.then(
    () => undefined,
    () => undefined
  );
  await chained;
  return entry;
}

/** Clears all stored admin AI chat & error audit logs. */
export async function clearAllAiChatLogs(): Promise<void> {
  const operation = async () => {
    memoryLogs = [];
    lastSync = Date.now();
    writeLocalLogs([]);
    if (hasBlobToken()) {
      try {
        await withBlobTimeout(writeEncryptedLogsBlob([]), 'ai-chat-logs write', BLOB_WRITE_TIMEOUT_MS);
      } catch (err) {
        reportBlobFailure('ai-chat-logs clear', err);
      }
    }
  };
  const chained = writeQueue.then(operation);
  writeQueue = chained.then(
    () => undefined,
    () => undefined
  );
  await chained;
}
