import { describe, it, expect } from "vitest";
import {
  addPhrase,
  buildRequest,
  canSend,
  createConversation,
  friendlyError,
  LIMITS,
  normalizeStore,
  parseReply,
  type Settings,
} from "@/lib/hindi/core";

const defaultSettings: Settings = {
  level: "beginner",
  corrections: true,
  showTransliteration: true,
  showEnglish: true,
};

describe("HindiBuddy core", () => {
  it("creates a fresh conversation with Devanagari opening", () => {
    const conv = createConversation();
    expect(conv.messages).toHaveLength(1);
    expect(conv.messages[0].role).toBe("assistant");
    expect(conv.messages[0].text).toContain("नमस्ते");
    expect(conv.messages[0].transliteration).toContain("Namaste");
    expect(conv.messages[0].english).toContain("Buddy");
  });

  it("creates a phrase-practice conversation", () => {
    const conv = createConversation("everyday", {
      hindi: "अदरक वाली चाय",
      transliteration: "adrak wali chai",
      meaning: "ginger tea",
      example: "",
    });
    expect(conv.practicePhrase).toBe("अदरक वाली चाय");
    expect(conv.messages[0].text).toContain("अदरक वाली चाय");
  });

  it("recovers interrupted pending user messages as failed", () => {
    const store = normalizeStore(
      {
        conversations: [
          {
            id: "conv-1",
            title: "Test",
            topic: "everyday",
            createdAt: "2026-12-01T10:00:00.000Z",
            updatedAt: "2026-12-01T10:00:00.000Z",
            messages: [
              {
                id: "m-1",
                role: "user",
                text: "नमस्ते",
                status: "pending",
                createdAt: "2026-12-01T10:00:00.000Z",
              },
            ],
          },
        ],
      },
      { recoverInterrupted: true },
    );
    expect(store.conversations[0].messages[0].status).toBe("failed");
  });

  it("parses valid structured Hindi JSON reply and validates correction & phrase", () => {
    const raw = JSON.stringify({
      hindi: "बहुत बढ़िया! चाय पीना अच्छा लगता है। आपको कौन-सी चाय पसंद है?",
      transliteration: "Bahut badhiya! Chai peena accha lagta hai. Aapko kaun-si chai pasand hai?",
      english: "Great! Drinking tea is nice. Which tea do you like?",
      correction: {
        original: "मैं चाय पीती हूँ",
        better: "मुझे चाय पीना पसंद है",
        transliteration: "Mujhe chai peena pasand hai",
        english: "I like drinking tea",
        reason: "More natural way to express liking something.",
      },
      phrase: {
        hindi: "अच्छा लगता है",
        transliteration: "accha lagta hai",
        meaning: "feels good / is nice",
        example: "सुबह टहलना अच्छा लगता है।",
      },
    });

    const parsed = parseReply(raw, "मैं चाय पीती हूँ", defaultSettings);
    expect(parsed.text).toContain("बहुत बढ़िया");
    expect(parsed.correction?.better).toBe("मुझे चाय पीना पसंद है");
    expect(parsed.phrase?.hindi).toBe("अच्छा लगता है");
  });

  it("drops hallucinated correction not present in latest user message", () => {
    const raw = JSON.stringify({
      hindi: "नमस्ते! आप कैसे हैं?",
      transliteration: "Namaste! Aap kaise hain?",
      english: "Hello! How are you?",
      correction: {
        original: "कल मैं बाजार गया",
        better: "कल मैं बाज़ार गया था",
        transliteration: "Kal main baazaar gaya tha",
        english: "Yesterday I went to the market",
        reason: "Add था for past context.",
      },
      phrase: null,
    });
    const parsed = parseReply(raw, "नमस्ते बडी", defaultSettings);
    expect(parsed.correction).toBeNull();
  });

  it("suppresses correction when corrections setting is off", () => {
    const raw = JSON.stringify({
      hindi: "नमस्ते! आप कैसे हैं?",
      transliteration: "Namaste! Aap kaise hain?",
      english: "Hello! How are you?",
      correction: {
        original: "मेरा नाम",
        better: "मेरा नाम",
        transliteration: "Mera naam",
        english: "My name",
        reason: "Test",
      },
      phrase: null,
    });
    const parsed = parseReply(raw, "मेरा नाम", { ...defaultSettings, corrections: false });
    expect(parsed.correction).toBeNull();
  });

  it("throws reply_format on invalid JSON", () => {
    expect(() => parseReply("Not JSON at all", "नमस्ते", defaultSettings)).toThrow("reply_format");
  });

  it("deduplicates and enforces phrasebook limits", () => {
    const store = normalizeStore();
    const first = addPhrase(store, {
      hindi: "नमस्ते",
      transliteration: "namaste",
      meaning: "hello",
      example: "",
    });
    expect(first.added).toBe(true);
    const dup = addPhrase(store, {
      hindi: "नमस्ते",
      transliteration: "namaste",
      meaning: "hello",
      example: "",
    });
    expect(dup.added).toBe(false);
    expect(store.phrases).toHaveLength(1);

    for (let i = 1; i < LIMITS.phrases; i++) {
      addPhrase(store, {
        hindi: `वाक्य ${i}`,
        transliteration: `vaakya ${i}`,
        meaning: `sentence ${i}`,
        example: "",
      });
    }
    expect(() =>
      addPhrase(store, {
        hindi: "अतिरिक्त",
        transliteration: "atirikt",
        meaning: "extra",
        example: "",
      }),
    ).toThrow();
  });

  it("builds Anna LLM request with thinking disabled and level guidance", () => {
    const conv = createConversation("chai");
    const req = buildRequest(conv, { ...defaultSettings, level: "confident" });
    expect(req.thinking).toBe(false);
    expect(req.systemPrompt).toContain("Confident Hindi");
    expect(canSend(conv)).toBe(true);
  });

  it("maps error codes to friendly messages", () => {
    expect(friendlyError({ code: "APP_QUOTA_EXCEEDED" })).toContain("quota");
    expect(friendlyError(new Error("standalone"))).toContain("Anna");
  });
});
