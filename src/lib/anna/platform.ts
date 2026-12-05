import {
  buildRequest,
  bytes,
  LIMITS,
  normalizeStore,
  parseReply,
  type Conversation,
  type ParsedReply,
  type Settings,
  type Store,
} from "@/lib/hindi/core";

export const PREFIX = "hindibuddy/v1";
export const INDEX_KEY = `${PREFIX}/index`;
export const PHRASES_KEY = `${PREFIX}/phrases`;
export const chatKey = (id: string) => `${PREFIX}/chats/${id}`;
const LOCAL_KEY = "hindibuddy:standalone:v1";

interface AnnaRuntimeClient {
  window: {
    set_title(args: { title: string }): Promise<unknown>;
    ready(args: Record<string, never>): Promise<unknown>;
  };
  storage: {
    get(args: { key: string }, opts?: { timeoutMs?: number }): Promise<unknown>;
    set(
      args: { key: string; value: unknown; if_match?: string },
      opts?: { timeoutMs?: number },
    ): Promise<unknown>;
    delete(
      args: { key: string; if_match?: string },
      opts?: { timeoutMs?: number },
    ): Promise<unknown>;
  };
  llm?: {
    complete(args: unknown, opts?: { timeoutMs?: number }): Promise<unknown>;
  };
  audio?: {
    transcribe(
      args: { audioBase64: string; format: string; language?: string },
      opts?: { timeoutMs?: number },
    ): Promise<unknown>;
  };
}

export function unwrap<T = Record<string, unknown>>(response: unknown): T {
  let value = response;
  for (let depth = 0; depth < 3; depth++) {
    if (value && typeof value === "object") {
      const obj = value as Record<string, unknown>;
      if (obj.ok === false || obj.success === false) {
        const errObj = (obj.error && typeof obj.error === "object" ? obj.error : null) as
          | { message?: string; code?: string }
          | null;
        const error = new Error(errObj?.message || String(obj.error || "Anna request failed")) as Error & {
          code?: string;
        };
        error.code = errObj?.code;
        throw error;
      }
      if ("result" in obj) {
        value = obj.result;
        continue;
      }
    }
    return value as T;
  }
  return value as T;
}

export class Platform {
  anna: AnnaRuntimeClient | null;
  mode: "anna" | "device";
  etags = new Map<string, string>();
  fingerprints = new Map<string, string>();
  persistedIds = new Set<string>();
  queue: Promise<void> = Promise.resolve();

  constructor(anna: AnnaRuntimeClient | null = null) {
    this.anna = anna;
    this.mode = anna ? "anna" : "device";
  }

  async connect(): Promise<this> {
    const hosted = window.parent !== window || new URLSearchParams(location.search).has("wid");
    if (!hosted) return this;
    const sdkPath = "/static/anna-apps/_sdk/latest/index.js";
    const { AnnaAppRuntime } = (await import(/* @vite-ignore */ sdkPath)) as {
      AnnaAppRuntime: { connect(): Promise<AnnaRuntimeClient> };
    };
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      this.anna = await Promise.race([
        AnnaAppRuntime.connect(),
        new Promise<never>((_, reject) => {
          timer = setTimeout(() => reject(new Error("Anna connection timed out")), 12000);
        }),
      ]);
    } finally {
      clearTimeout(timer);
    }
    this.mode = "anna";
    await this.anna.window.set_title({ title: "HindiBuddy" });
    await this.anna.window.ready({});
    return this;
  }

  async read<T = unknown>(key: string): Promise<T | null> {
    if (!this.anna) return null;
    const result = unwrap<{ etag?: string; exists?: boolean; value?: T }>(
      await this.anna.storage.get({ key }, { timeoutMs: 12000 }),
    );
    if (result?.etag) this.etags.set(key, result.etag);
    const value = result?.exists === false ? null : (result?.value ?? null);
    if (value !== null) this.fingerprints.set(key, JSON.stringify(value));
    return value;
  }

  async load(): Promise<Store> {
    if (!this.anna) {
      const raw = JSON.parse(localStorage.getItem(LOCAL_KEY) || "{}") as Record<string, unknown>;
      return normalizeStore(raw, { recoverInterrupted: true });
    }
    const index = await this.read<{
      version: number;
      settings?: Settings;
      activeId?: string;
      conversationIds: string[];
    }>(INDEX_KEY);
    if (!index) return normalizeStore();
    if (
      index.version !== 1 ||
      !Array.isArray(index.conversationIds)
    ) {
      throw new Error("Saved practice format is not supported.");
    }
    if (!index.conversationIds.every((id) => typeof id === "string" && /^[a-zA-Z0-9_-]{1,80}$/.test(id))) {
      throw new Error("Saved chat references are invalid.");
    }
    const conversations: unknown[] = [];
    for (let offset = 0; offset < index.conversationIds.length; offset += 4) {
      const batch = await Promise.all(index.conversationIds.slice(offset, offset + 4).map((id) => this.read(chatKey(id))));
      if (batch.some((item) => !item)) {
        throw new Error("A saved conversation could not be loaded. Retry before making changes.");
      }
      conversations.push(...batch);
    }
    const phrases = (await this.read<unknown[]>(PHRASES_KEY)) || [];
    this.persistedIds = new Set(index.conversationIds);
    return normalizeStore({ ...index, conversations, phrases }, { recoverInterrupted: true });
  }

  save(store: Store): Promise<void> {
    const snapshot = normalizeStore(structuredClone(store) as unknown as Record<string, unknown>);
    const operation = this.queue.catch(() => {}).then(() => this.saveSnapshot(snapshot));
    this.queue = operation;
    return operation;
  }

  async write(key: string, value: unknown): Promise<void> {
    if (!this.anna) return;
    const serialized = JSON.stringify(value);
    if (this.fingerprints.get(key) === serialized) return;
    if (bytes(value) > LIMITS.recordBytes) {
      throw new Error("This conversation is full. Export it and start a new chat.");
    }
    const etag = this.etags.get(key);
    const result = unwrap<{ etag?: string }>(
      await this.anna.storage.set({ key, value, ...(etag ? { if_match: etag } : {}) }, { timeoutMs: 12000 }),
    );
    if (result?.etag) this.etags.set(key, result.etag);
    this.fingerprints.set(key, serialized);
  }

  async saveSnapshot(store: Store): Promise<void> {
    if (!this.anna) {
      localStorage.setItem(LOCAL_KEY, JSON.stringify(store));
      return;
    }
    for (const conversation of store.conversations) {
      await this.write(chatKey(conversation.id), conversation);
    }
    await this.write(PHRASES_KEY, store.phrases);
    const ids = new Set(store.conversations.map((item) => item.id));
    await this.write(INDEX_KEY, {
      version: 1,
      settings: store.settings,
      activeId: store.activeId,
      conversationIds: [...ids],
    });
    for (const id of this.persistedIds) {
      if (ids.has(id)) continue;
      const key = chatKey(id);
      unwrap(
        await this.anna.storage.delete(
          { key, ...(this.etags.has(key) ? { if_match: this.etags.get(key) } : {}) },
          { timeoutMs: 12000 },
        ),
      );
      this.etags.delete(key);
      this.fingerprints.delete(key);
    }
    this.persistedIds = ids;
  }

  async reply(conversation: Conversation, settings: Settings): Promise<ParsedReply> {
    if (!this.anna?.llm?.complete) throw new Error("standalone");
    const latest = conversation.messages.filter((m) => m.role === "user").at(-1)?.text || "";
    let lastError: unknown;
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const result = unwrap<{ content?: { text?: string }; text?: string }>(
          await this.anna.llm.complete(buildRequest(conversation, settings, attempt === 1), { timeoutMs: 65000 }),
        );
        const text =
          typeof result?.content?.text === "string"
            ? result.content.text
            : typeof result?.text === "string"
              ? result.text
              : "";
        if (!text.trim()) throw new Error("empty_reply");
        return parseReply(text, latest, settings);
      } catch (error) {
        lastError = error;
        const msg = error instanceof Error ? error.message : "";
        if (!/reply_format|empty_reply/.test(msg)) break;
      }
    }
    throw lastError;
  }

  async transcribeAudio(audioBase64: string, format: string): Promise<string> {
    if (!this.anna?.audio?.transcribe) {
      throw new Error("Speech-to-text is not available in this browser.");
    }
    const result = unwrap<{ text?: string }>(
      await this.anna.audio.transcribe({ audioBase64, format }, { timeoutMs: 30000 }),
    );
    return typeof result?.text === "string" ? result.text.trim() : "";
  }
}
