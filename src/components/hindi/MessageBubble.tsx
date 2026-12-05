import * as React from "react";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import type { ChatMessage, Settings } from "@/lib/hindi/core";
import { cn } from "@/lib/utils";

interface MessageBubbleProps {
  message: ChatMessage;
  settings: Settings;
  isSaved: boolean;
  busy: boolean;
  errorText?: string;
  onSavePhrase: (messageId: string) => void;
  onRetry: () => void;
  onEditFailed: () => void;
}

export function MessageBubble({
  message,
  settings,
  isSaved,
  busy,
  errorText,
  onSavePhrase,
  onRetry,
  onEditFailed,
}: MessageBubbleProps) {
  const isUser = message.role === "user";
  const time = new Date(message.createdAt).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });

  return (
    <article
      data-message={message.id}
      aria-label={isUser ? "You" : "Buddy"}
      className={cn(
        "flex gap-3",
        isUser ? "justify-end" : "justify-start",
      )}
    >
      {!isUser ? (
        <span
          aria-hidden="true"
          className="mt-1 flex size-8 shrink-0 items-center justify-center rounded-lg border border-ink/25 bg-sticky-green/70 font-hindi text-sm font-bold text-ink shadow-xs"
        >
          ब.
        </span>
      ) : null}

      <div
        className={cn(
          "flex max-w-[min(100%,40rem)] flex-col gap-2 rounded-2xl border px-4 py-3 shadow-xs",
          isUser
            ? "border-ink-you/25 bg-sticky-blue/25 text-ink"
            : "border-pencil-mark/45 bg-slip text-ink",
        )}
      >
        <div className="flex items-center justify-between gap-4 text-[11px] font-medium text-pencil-text">
          <span>{isUser ? "You" : "Buddy"}</span>
          <time dateTime={message.createdAt}>{time}</time>
        </div>

        <p className="font-hindi text-[1.12rem] leading-[1.72] text-ink sm:text-[1.18rem]">
          {message.text}
        </p>

        {!isUser && settings.showTransliteration && message.transliteration ? (
          <p className="text-sm italic leading-relaxed text-ink-soft">
            {message.transliteration}
          </p>
        ) : null}

        {!isUser && settings.showEnglish && message.english ? (
          <p className="border-t border-pencil-mark/25 pt-2 text-sm leading-relaxed text-ink-muted">
            {message.english}
          </p>
        ) : null}

        {!isUser && message.correction ? (
          <details className="mt-1 rounded-xl border border-check-rule/45 bg-check/55 px-3 py-2 text-sm">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-2 font-hand text-[15px] font-bold text-check-ink">
              <span className="flex items-center gap-1.5">
                <Icon name="edit" size={14} />
                A small language note
              </span>
              <span aria-hidden="true" className="text-xs opacity-75">
                +
              </span>
            </summary>
            <div className="mt-2 flex flex-col gap-1.5 border-t border-check-rule/30 pt-2">
              <p className="font-hindi text-sm text-pencil-text line-through">
                {message.correction.original}
              </p>
              <p className="font-hindi flex items-start gap-1.5 text-base font-semibold text-ink">
                <span className="mt-0.5 text-green">→</span>
                <span>{message.correction.better}</span>
              </p>
              {message.correction.transliteration ? (
                <p className="text-xs italic text-ink-soft">
                  {message.correction.transliteration}
                </p>
              ) : null}
              {message.correction.english ? (
                <p className="text-xs text-ink-muted">
                  “{message.correction.english}”
                </p>
              ) : null}
              <p className="text-xs leading-relaxed text-ink-soft">
                {message.correction.reason}
              </p>
            </div>
          </details>
        ) : null}

        {!isUser && message.phrase ? (
          <div className="mt-1 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-pencil-mark/35 bg-paper/80 px-3 py-2">
            <div className="min-w-0 flex-1">
              <span className="block text-[10px] font-semibold tracking-wider text-pencil-text uppercase">
                Useful Hindi phrase
              </span>
              <span className="font-hindi block text-base font-semibold text-ink">
                {message.phrase.hindi}
              </span>
              {message.phrase.transliteration ? (
                <span className="block text-xs italic text-ink-soft">
                  {message.phrase.transliteration} — {message.phrase.meaning}
                </span>
              ) : (
                <span className="block text-xs text-ink-soft">
                  {message.phrase.meaning}
                </span>
              )}
            </div>
            <Button
              type="button"
              variant={isSaved ? "secondary" : "outline"}
              size="sm"
              onClick={() => onSavePhrase(message.id)}
              aria-pressed={isSaved}
            >
              <Icon name={isSaved ? "check" : "bookmark"} size={14} />
              <span>{isSaved ? "Saved" : "Save"}</span>
            </Button>
          </div>
        ) : null}

        {isUser && message.status === "failed" ? (
          <div
            role="alert"
            className="mt-1 flex flex-col gap-2 rounded-xl border border-red/35 bg-sticky-pink/35 px-3 py-2 text-xs text-ink"
          >
            <p>{errorText || "This reply was interrupted. Your message is saved; try again when you’re ready."}</p>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                size="xs"
                variant="outline"
                disabled={busy}
                onClick={onRetry}
              >
                <Icon name="refresh-cw" size={12} />
                Retry reply
              </Button>
              <Button
                type="button"
                size="xs"
                variant="ghost"
                disabled={busy}
                onClick={onEditFailed}
              >
                Edit message
              </Button>
            </div>
          </div>
        ) : null}
      </div>
    </article>
  );
}
