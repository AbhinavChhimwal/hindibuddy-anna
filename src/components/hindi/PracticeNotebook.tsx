import * as React from "react";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import type { ChatMessage, Conversation } from "@/lib/hindi/core";

interface PracticeNotebookProps {
  conversation: Conversation | undefined;
  conversations: Conversation[];
  isSaved: (hindi: string) => boolean;
  onSavePhrase: (messageId: string) => void;
  onOpenPhrasebook: () => void;
}

export function PracticeNotebook({
  conversation,
  conversations,
  isSaved,
  onSavePhrase,
  onOpenPhrasebook,
}: PracticeNotebookProps) {
  const messages = conversation?.messages || [];
  const latestNote = [...messages].reverse().find((m) => m.correction)?.correction;
  const latestPhraseMsg: ChatMessage | undefined = [...messages].reverse().find((m) => m.phrase);

  const today = new Date().toDateString();
  const turnsToday = conversations
    .flatMap((c) => c.messages)
    .filter(
      (m) =>
        m.role === "user" &&
        m.status === "complete" &&
        new Date(m.createdAt).toDateString() === today,
    ).length;

  return (
    <aside
      aria-label="Your practice notebook"
      className="hidden h-full w-72 shrink-0 flex-col gap-4 border-l border-pencil-mark/40 bg-slip/90 p-4 min-[1080px]:flex xl:w-80 xl:p-5"
    >
      <div>
        <div className="flex items-center gap-2 font-hand text-xl font-bold text-ink">
          <Icon name="edit" size={18} />
          <h2>Your notebook</h2>
        </div>
        <p className="text-xs text-pencil-text">Little things to take with you.</p>
      </div>

      <section className="flex flex-col gap-2 rounded-xl border border-pencil-mark/35 bg-paper p-4 shadow-xs">
        <div className="flex items-center gap-2 text-xs font-semibold tracking-wide text-check-ink uppercase">
          <span className="size-2 rounded-full bg-green" />
          <h3>A little more natural</h3>
        </div>
        {latestNote ? (
          <div className="flex flex-col gap-1.5 text-sm">
            <p className="font-hindi text-pencil-text line-through">
              {latestNote.original}
            </p>
            <p className="font-hindi text-base font-semibold text-ink">
              → {latestNote.better}
            </p>
            {latestNote.transliteration ? (
              <p className="text-xs italic text-ink-soft">
                {latestNote.transliteration}
              </p>
            ) : null}
            <p className="text-xs leading-relaxed text-ink-muted">
              {latestNote.reason}
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-2 py-2 text-xs text-pencil-text">
            <div className="flex flex-col gap-1.5 opacity-45" aria-hidden="true">
              <span className="h-1.5 w-3/4 rounded bg-pencil-mark/40" />
              <span className="h-1.5 w-1/2 rounded bg-pencil-mark/30" />
            </div>
            <p className="leading-relaxed">
              As we chat, a helpful Hindi language note will appear here.
            </p>
            <span className="text-[11px] opacity-80">
              One small improvement at a time.
            </span>
          </div>
        )}
      </section>

      <section className="flex flex-col gap-2 rounded-xl border border-pencil-mark/35 bg-paper p-4 shadow-xs">
        <div className="flex items-center gap-2 text-xs font-semibold tracking-wide text-ink-soft uppercase">
          <Icon name="bookmark" size={14} />
          <h3>Words worth keeping</h3>
        </div>
        {latestPhraseMsg?.phrase ? (
          <div className="flex flex-col gap-2">
            <p className="font-hindi text-lg font-semibold text-ink">
              “{latestPhraseMsg.phrase.hindi}”
            </p>
            {latestPhraseMsg.phrase.transliteration ? (
              <p className="text-xs italic text-ink-soft">
                {latestPhraseMsg.phrase.transliteration}
              </p>
            ) : null}
            <p className="text-xs leading-relaxed text-ink-muted">
              {latestPhraseMsg.phrase.meaning}
            </p>
            <Button
              type="button"
              variant={isSaved(latestPhraseMsg.phrase.hindi) ? "secondary" : "outline"}
              size="sm"
              className="mt-1 w-full"
              onClick={() => onSavePhrase(latestPhraseMsg.id)}
              aria-pressed={isSaved(latestPhraseMsg.phrase.hindi)}
            >
              <Icon
                name={isSaved(latestPhraseMsg.phrase.hindi) ? "check" : "plus"}
                size={14}
              />
              {isSaved(latestPhraseMsg.phrase.hindi)
                ? "Saved to phrasebook"
                : "Keep this expression"}
            </Button>
          </div>
        ) : (
          <div className="flex flex-col items-start gap-2 text-xs text-pencil-text">
            <p className="leading-relaxed">
              Found a Hindi phrase you like? Save it from Buddy’s reply and make
              it your own.
            </p>
            <button
              type="button"
              onClick={onOpenPhrasebook}
              className="inline-flex items-center gap-1 font-hand text-sm font-bold text-link hover:text-link-hover"
            >
              Open phrasebook <Icon name="arrow-right" size={13} />
            </button>
          </div>
        )}
      </section>

      <div className="rounded-xl border border-pencil-mark/30 bg-sticky-yellow/35 p-4">
        <div className="flex items-baseline gap-2">
          <span className="font-hand text-3xl font-bold text-ink">
            {String(turnsToday).padStart(2, "0")}
          </span>
          <span className="text-xs text-ink-soft">replies practised today</span>
        </div>
        <p className="mt-1 text-xs text-pencil-text">
          {turnsToday > 0
            ? "You showed up. That’s a good start."
            : "Your next sentence is a good place to start."}
        </p>
      </div>

      <p className="mt-auto text-center text-[11px] text-pencil-text">
        A Hindi conversation partner, powered by Anna.
      </p>
    </aside>
  );
}
