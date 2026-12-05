import * as React from "react";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { TypingIndicator } from "@/components/ui/typing-indicator";
import { MessageBubble } from "@/components/hindi/MessageBubble";
import {
  canSend,
  LEVELS,
  LIMITS,
  STARTERS,
  TOPICS,
  type Conversation,
  type LevelKey,
  type Settings,
} from "@/lib/hindi/core";
import { cn } from "@/lib/utils";

interface ChatWorkspaceProps {
  conversation: Conversation | undefined;
  settings: Settings;
  draft: string;
  busy: boolean;
  loading: boolean;
  loadError: string;
  errorText: string;
  isStandalone: boolean;
  isPhraseSaved: (hindi: string) => boolean;
  onDraftChange: (value: string) => void;
  onSend: () => void;
  onRetry: () => void;
  onEditFailed: () => void;
  onSelectStarter: (key: keyof typeof STARTERS) => void;
  onLevelChange: (level: LevelKey) => void;
  onSavePhrase: (messageId: string) => void;
  onOpenMenu: () => void;
  onOpenOptions: () => void;
  onTranscribeAudio?: (audioBase64: string, format: string) => Promise<string>;
  onNotify?: (message: string) => void;
}

type SpeechRecLike = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((ev: { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null;
  onerror: ((ev: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
};

function MicSvg({ active }: { active: boolean }) {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {active ? (
        <rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor" />
      ) : (
        <>
          <rect x="9" y="2.5" width="6" height="11" rx="3" />
          <path d="M5 10.5a7 7 0 0 0 14 0" />
          <path d="M12 17.5v4" />
          <path d="M8.5 21.5h7" />
        </>
      )}
    </svg>
  );
}

export function ChatWorkspace({
  conversation,
  settings,
  draft,
  busy,
  loading,
  loadError,
  errorText,
  isStandalone,
  isPhraseSaved,
  onDraftChange,
  onSend,
  onRetry,
  onEditFailed,
  onSelectStarter,
  onLevelChange,
  onSavePhrase,
  onOpenMenu,
  onOpenOptions,
  onTranscribeAudio,
  onNotify,
}: ChatWorkspaceProps) {
  const logRef = React.useRef<HTMLDivElement>(null);
  const textareaRef = React.useRef<HTMLTextAreaElement>(null);
  const [listening, setListening] = React.useState(false);
  const [transcribing, setTranscribing] = React.useState(false);
  const [speechLang, setSpeechLang] = React.useState<"hi-IN" | "en-IN">("hi-IN");
  const recognitionRef = React.useRef<SpeechRecLike | null>(null);
  const recorderRef = React.useRef<MediaRecorder | null>(null);
  const baseDraftRef = React.useRef("");
  const draftRef = React.useRef(draft);
  draftRef.current = draft;

  const hasPractice = Boolean(conversation?.messages.some((m) => m.role === "user"));
  const failed = conversation?.messages.at(-1)?.status === "failed";
  const full = Boolean(conversation && !canSend(conversation));
  const busyOrLoading = busy || loading || Boolean(loadError);
  const unavailable = busyOrLoading || failed || full || isStandalone;

  const heading = conversation?.practicePhrase
    ? "Let’s try that expression."
    : conversation?.topic === "everyday"
      ? "Let’s talk about your day."
      : TOPICS[conversation?.topic || "everyday"]?.name || "Let’s talk.";

  React.useEffect(() => {
    const el = logRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [conversation?.messages.length, busy]);

  React.useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 140)}px`;
  }, [draft]);

  const stopListening = React.useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore stop errors
      }
      recognitionRef.current = null;
    }
    if (recorderRef.current && recorderRef.current.state !== "inactive") {
      try {
        recorderRef.current.stop();
      } catch {
        // ignore stop errors
      }
    }
    setListening(false);
  }, []);

  React.useEffect(() => () => stopListening(), [stopListening]);

  const startMediaRecorderFallback = async () => {
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      onNotify?.("Microphone dictation is not supported in this browser.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const chunks: BlobPart[] = [];
      const recorder = new MediaRecorder(stream);
      recorderRef.current = recorder;
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunks.push(ev.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        recorderRef.current = null;
        setListening(false);
        const blob = new Blob(chunks, { type: recorder.mimeType || "audio/webm" });
        if (blob.size < 400 || !onTranscribeAudio) return;
        setTranscribing(true);
        try {
          const base64 = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => {
              const res = String(reader.result || "");
              resolve(res.includes(",") ? res.split(",")[1] : res);
            };
            reader.onerror = () => reject(new Error("Could not read audio."));
            reader.readAsDataURL(blob);
          });
          const transcript = await onTranscribeAudio(base64, "webm");
          if (transcript) {
            const prefix = draftRef.current.trim();
            const joined = prefix ? `${prefix} ${transcript}` : transcript;
            onDraftChange(joined.slice(0, LIMITS.input));
          }
        } catch {
          onNotify?.("Could not transcribe audio. You can still type your message.");
        } finally {
          setTranscribing(false);
        }
      };
      recorder.start();
      setListening(true);
    } catch (err) {
      const name = err instanceof Error ? err.name : "Error";
      const msg = err instanceof Error ? err.message : String(err);
      let permState = "unknown";
      try {
        const perm = await navigator.permissions?.query?.({ name: "microphone" as PermissionName });
        if (perm?.state) permState = perm.state;
      } catch {
        // ignore permissions query errors
      }
      onNotify?.(`Mic blocked (${name}: ${msg || "denied"}; perm=${permState}).`);
      setListening(false);
    }
  };

  const toggleMic = () => {
    if (listening) {
      stopListening();
      return;
    }
    if (unavailable || transcribing) return;

    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecLike;
      webkitSpeechRecognition?: new () => SpeechRecLike;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
    const inIframe = window.parent !== window;

    // Inside an iframe, call getUserMedia directly on click so user activation is preserved
    // and we use Anna's host STT (anna.audio.transcribe) instead of iframe-blocked SpeechRecognition.
    if (!SpeechRec || (inIframe && onTranscribeAudio)) {
      void startMediaRecorderFallback();
      return;
    }

    try {
      const rec = new SpeechRec();
      rec.lang = speechLang;
      rec.interimResults = true;
      rec.continuous = true;
      baseDraftRef.current = draftRef.current.trim();

      rec.onresult = (event) => {
        let finalText = "";
        let interimText = "";
        for (let i = 0; i < event.results.length; i++) {
          const res = event.results[i];
          const text = res[0]?.transcript || "";
          if (res.isFinal) finalText += text + " ";
          else interimText += text;
        }
        const spoken = `${finalText}${interimText}`.trim();
        const combined = baseDraftRef.current
          ? `${baseDraftRef.current} ${spoken}`.trim()
          : spoken;
        onDraftChange(combined.slice(0, LIMITS.input));
      };

      rec.onerror = (ev) => {
        setListening(false);
        recognitionRef.current = null;
        if (ev.error === "not-allowed" || ev.error === "service-not-allowed" || ev.error === "network") {
          // Chromium often blocks Web SpeechRecognition inside iframes even when getUserMedia is allowed;
          // fall back to MediaRecorder + Anna audio.transcribe.
          if (onTranscribeAudio) {
            void startMediaRecorderFallback();
            return;
          }
          onNotify?.("Microphone access was denied. Please allow mic permission in your browser.");
        } else if (ev.error !== "aborted" && ev.error !== "no-speech") {
          onNotify?.("Could not hear clearly. Please try again or type your message.");
        }
      };

      rec.onend = () => {
        setListening(false);
        recognitionRef.current = null;
      };

      recognitionRef.current = rec;
      rec.start();
      setListening(true);
    } catch {
      void startMediaRecorderFallback();
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!unavailable && draft.trim()) onSend();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      if (!unavailable && draft.trim()) onSend();
    }
  };

  return (
    <main
      id="workspace"
      tabIndex={-1}
      className="flex min-h-0 flex-1 flex-col bg-paper"
    >
      <header className="flex shrink-0 items-center justify-between gap-2 border-b border-pencil-mark/35 bg-slip/85 px-3 py-2.5 sm:px-5">
        <div className="flex min-w-0 items-center gap-2">
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            className="lg:hidden"
            onClick={onOpenMenu}
            aria-label="Open navigation"
          >
            <Icon name="menu" size={18} />
          </Button>
          <div className="flex items-center gap-2 font-hand text-base font-bold text-ink">
            <Icon name="message-circle" size={16} className="hidden sm:inline-block" />
            <span className="truncate">Conversation</span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="hidden text-xs text-pencil-text sm:inline">
            Hindi level
          </span>
          <label className="sr-only" htmlFor="toolbar-level">
            Hindi level
          </label>
          <select
            id="toolbar-level"
            disabled={busyOrLoading}
            value={settings.level}
            onChange={(e) => onLevelChange(e.target.value as LevelKey)}
            className="h-8 rounded-lg border border-pencil-mark/60 bg-paper px-2.5 font-hand text-sm font-bold text-ink focus:border-focus focus:outline-none disabled:opacity-50"
          >
            {Object.entries(LEVELS).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            disabled={busyOrLoading}
            onClick={onOpenOptions}
            aria-label="Conversation options"
          >
            <Icon name="more-horizontal" size={18} />
          </Button>
        </div>
      </header>

      <div
        ref={logRef}
        role="log"
        aria-label="Conversation with Buddy"
        aria-live="polite"
        className="min-h-0 flex-1 overflow-y-auto px-3 py-5 sm:px-6"
      >
        <div className="mx-auto flex max-w-2xl flex-col gap-5">
          <div className="flex items-start justify-between gap-4 border-b border-dashed border-pencil-mark/40 pb-4">
            <div>
              <p className="text-[11px] font-semibold tracking-wider text-pencil-text uppercase">
                A space to find your Hindi words
              </p>
              <h1 className="mt-1 font-hand text-2xl font-bold text-ink sm:text-3xl">
                {heading}
              </h1>
              <p className="mt-1 text-sm text-ink-soft">
                Real conversation. Gentle feedback. Your own pace.
              </p>
            </div>
            <span
              aria-hidden="true"
              className="hidden size-11 shrink-0 items-center justify-center rounded-xl border border-pencil-mark/45 bg-sticky-green/45 text-ink sm:flex"
            >
              <Icon name="message-circle" size={20} />
            </span>
          </div>

          {conversation?.messages.map((msg) => (
            <MessageBubble
              key={msg.id}
              message={msg}
              settings={settings}
              isSaved={Boolean(msg.phrase && isPhraseSaved(msg.phrase.hindi))}
              busy={busy}
              errorText={errorText}
              onSavePhrase={onSavePhrase}
              onRetry={onRetry}
              onEditFailed={onEditFailed}
            />
          ))}

          {busy ? (
            <div role="status" className="flex items-center gap-3">
              <span
                aria-hidden="true"
                className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-ink/25 bg-sticky-green/70 font-hindi text-sm font-bold text-ink"
              >
                ब.
              </span>
              <div className="flex items-center gap-2 rounded-2xl border border-pencil-mark/45 bg-slip px-4 py-2.5 text-sm text-ink-soft">
                <span>Buddy is thinking</span>
                <TypingIndicator />
              </div>
            </div>
          ) : null}

          {!hasPractice ? (
            <div className="mt-2 flex flex-col gap-2.5">
              <p className="text-xs font-medium text-pencil-text">
                Pick a starter to send, or write in Hindi, Hinglish, or English
              </p>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                {(Object.entries(STARTERS) as [keyof typeof STARTERS, (typeof STARTERS)[keyof typeof STARTERS]][]).map(
                  ([key, item]) => (
                    <button
                      key={key}
                      type="button"
                      disabled={busyOrLoading || isStandalone}
                      onClick={() => onSelectStarter(key)}
                      className={cn(
                        "flex min-h-12 flex-col items-start justify-between gap-1 rounded-xl border border-pencil-mark/55 bg-slip px-3 py-2.5 text-left transition-colors hover:border-ink hover:bg-sticky-yellow/25 disabled:opacity-50",
                      )}
                    >
                      <span className="flex w-full items-center justify-between gap-1 text-xs font-medium text-ink">
                        <span className="flex items-center gap-1.5">
                          <Icon name={item.icon} size={14} />
                          {item.label}
                        </span>
                        <Icon name="arrow-right" size={12} />
                      </span>
                      <span className="font-hindi text-xs text-ink-soft">
                        {item.hindiLabel}
                      </span>
                    </button>
                  ),
                )}
              </div>
            </div>
          ) : null}
        </div>
      </div>

      <div className="shrink-0 border-t border-pencil-mark/35 bg-slip/95 px-3 py-3 sm:px-6">
        <div className="mx-auto flex max-w-2xl flex-col gap-1.5">
          {isStandalone && !loading && !loadError ? (
            <p className="rounded-lg bg-sticky-yellow/55 px-3 py-1.5 text-xs text-ink">
              You’re viewing a local preview. Open HindiBuddy inside Anna (or run{" "}
              <code className="font-mono">npm run anna:mock</code>) to chat with Buddy.
            </p>
          ) : null}
          {full ? (
            <p className="rounded-lg bg-sticky-orange/40 px-3 py-1.5 text-xs text-ink">
              This conversation is full. Start a new conversation to keep practising; this one stays in your history.
            </p>
          ) : null}

          <form
            onSubmit={handleSubmit}
            className="flex items-end gap-2 rounded-2xl border-2 border-pencil-mark/70 bg-paper px-3 py-2 focus-within:border-ink-you"
          >
            <label htmlFor="composer-input" className="sr-only">
              Your message in Hindi or English
            </label>
            <textarea
              ref={textareaRef}
              id="composer-input"
              rows={1}
              maxLength={LIMITS.input}
              disabled={unavailable}
              value={draft}
              onChange={(e) => onDraftChange(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={
                listening
                  ? `Listening (${speechLang === "hi-IN" ? "Hindi / Hinglish" : "English"})…`
                  : transcribing
                    ? "Transcribing your voice…"
                    : "Write or speak in Hindi, Hinglish, or English…"
              }
              className="font-hindi max-h-36 min-h-9 flex-1 resize-none bg-transparent py-1 text-base text-ink placeholder:text-pencil-text focus:outline-none disabled:opacity-50"
            />
            <button
              type="button"
              disabled={unavailable || listening}
              onClick={() =>
                setSpeechLang((prev) => (prev === "hi-IN" ? "en-IN" : "hi-IN"))
              }
              title="Switch voice input language (Hindi/Hinglish or English)"
              aria-label={`Voice input language: ${speechLang === "hi-IN" ? "Hindi or Hinglish" : "English"}. Click to switch.`}
              className="shrink-0 rounded-lg border border-pencil-mark/45 bg-slip px-2 py-1 font-hand text-xs font-bold text-ink-soft hover:border-ink hover:text-ink disabled:opacity-50"
            >
              {speechLang === "hi-IN" ? "हि/Hi" : "En"}
            </button>
            <Button
              type="button"
              size="icon"
              variant={listening ? "destructive" : "outline"}
              disabled={unavailable || transcribing}
              onClick={toggleMic}
              aria-label={listening ? "Stop voice input" : "Speak message"}
              aria-pressed={listening}
              className={cn(listening && "animate-pulse")}
            >
              <MicSvg active={listening} />
            </Button>
            <Button
              type="submit"
              size="icon"
              variant="default"
              disabled={unavailable || !draft.trim()}
              aria-label="Send message"
            >
              <Icon name="arrow-up" size={18} />
            </Button>
          </form>

          <div className="flex items-center justify-between px-1 text-[11px] text-pencil-text">
            <span>
              {busy
                ? "Take a breath. Buddy’s reply is on its way."
                : "Mistakes are welcome here."}
            </span>
            <span className="flex items-center gap-2">
              <span className="hidden sm:inline">Enter to send</span>
              <span>
                {draft.length}/{LIMITS.input}
              </span>
            </span>
          </div>
        </div>
      </div>
    </main>
  );
}
