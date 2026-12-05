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
}: ChatWorkspaceProps) {
  const logRef = React.useRef<HTMLDivElement>(null);
  const textareaRef = React.useRef<HTMLTextAreaElement>(null);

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
              placeholder="Write in Hindi, Hinglish, or English…"
              className="font-hindi max-h-36 min-h-9 flex-1 resize-none bg-transparent py-1 text-base text-ink placeholder:text-pencil-text focus:outline-none disabled:opacity-50"
            />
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
