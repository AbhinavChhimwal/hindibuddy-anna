import * as React from "react";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { comparable, type SavedPhrase } from "@/lib/hindi/core";

interface PhrasebookViewProps {
  phrases: SavedPhrase[];
  query: string;
  busyOrLoading: boolean;
  onQueryChange: (q: string) => void;
  onRemovePhrase: (id: string) => void;
  onPracticePhrase: (phrase: SavedPhrase) => void;
  onOpenChat: () => void;
  onOpenMenu: () => void;
}

const formatShortDate = (iso: string) =>
  new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" });

export function PhrasebookView({
  phrases,
  query,
  busyOrLoading,
  onQueryChange,
  onRemovePhrase,
  onPracticePhrase,
  onOpenChat,
  onOpenMenu,
}: PhrasebookViewProps) {
  const normalizedQuery = comparable(query);
  const filtered = phrases.filter((item) =>
    comparable(`${item.hindi} ${item.transliteration} ${item.meaning} ${item.example}`).includes(
      normalizedQuery,
    ),
  );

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
            <Icon name="book-open" size={16} className="hidden sm:inline-block" />
            <span className="truncate">Your phrasebook</span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs text-pencil-text">{phrases.length} saved</span>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={onOpenChat}
            aria-label="Return to conversation"
          >
            <Icon name="message-circle" size={18} />
          </Button>
        </div>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-6 sm:px-8">
        <div className="mx-auto flex max-w-3xl flex-col gap-5">
          <div>
            <p className="text-[11px] font-semibold tracking-wider text-pencil-text uppercase">
              Your growing collection
            </p>
            <h1 className="mt-1 font-hand text-2xl font-bold text-ink sm:text-3xl">
              A few words, kept close.
            </h1>
            <p className="mt-1 text-sm text-ink-soft">
              Useful Hindi expressions from your conversations. Ready for the next one.
            </p>
          </div>

          <label className="relative flex items-center">
            <Icon
              name="search"
              size={16}
              className="pointer-events-none absolute left-3.5 text-pencil-text"
            />
            <span className="sr-only">Search saved expressions</span>
            <input
              type="search"
              value={query}
              maxLength={120}
              onChange={(e) => onQueryChange(e.target.value)}
              placeholder="Search Hindi, transliteration, or English…"
              className="h-11 w-full rounded-xl border border-pencil-mark/65 bg-slip pr-4 pl-10 text-sm text-ink placeholder:text-pencil-text focus:border-ink-you focus:outline-none"
            />
          </label>

          {filtered.length === 0 ? (
            <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-pencil-mark/55 bg-slip/60 px-6 py-10 text-center">
              <span className="flex size-12 items-center justify-center rounded-xl border border-pencil-mark/40 bg-paper text-ink-soft">
                <Icon name="book-open" size={22} />
              </span>
              <h2 className="font-hand text-xl font-bold text-ink">
                {normalizedQuery
                  ? "No matching expressions yet."
                  : "Good words deserve a second conversation."}
              </h2>
              <p className="max-w-md text-sm text-ink-soft">
                {normalizedQuery
                  ? "Try another word or clear your search."
                  : "Save a Hindi expression from Buddy’s reply. Find it here whenever you want to practise it again."}
              </p>
              <Button
                type="button"
                variant="default"
                onClick={normalizedQuery ? () => onQueryChange("") : onOpenChat}
              >
                {normalizedQuery ? "Clear search" : "Back to conversation"}
                <Icon name="arrow-right" size={15} />
              </Button>
            </div>
          ) : (
            <>
              <p role="status" className="text-xs text-pencil-text">
                {filtered.length}{" "}
                {filtered.length === 1 ? "expression" : "expressions"}
                {normalizedQuery ? " found" : " to make your own"}
              </p>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {filtered.map((item) => (
                  <article
                    key={item.id}
                    className="flex flex-col gap-2 rounded-2xl border border-pencil-mark/50 bg-slip p-4 shadow-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-semibold tracking-wider text-pencil-text uppercase">
                        Expression
                      </span>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-xs"
                        onClick={() => onRemovePhrase(item.id)}
                        aria-label={`Remove expression: ${item.hindi}`}
                      >
                        <Icon name="x" size={14} />
                      </Button>
                    </div>

                    <h2 className="font-hindi text-xl font-semibold text-ink">
                      {item.hindi}
                    </h2>
                    {item.transliteration ? (
                      <p className="text-sm italic text-ink-soft">
                        {item.transliteration}
                      </p>
                    ) : null}
                    <p className="text-sm text-ink-muted">{item.meaning}</p>

                    {item.example ? (
                      <blockquote className="font-hindi rounded-lg border-l-2 border-marker/70 bg-paper/80 px-3 py-2 text-sm text-ink-soft">
                        {item.example}
                      </blockquote>
                    ) : null}

                    <div className="mt-auto flex items-center justify-between border-t border-pencil-mark/25 pt-2.5 text-xs text-pencil-text">
                      <span>Saved {formatShortDate(item.createdAt)}</span>
                      <button
                        type="button"
                        disabled={busyOrLoading}
                        onClick={() => onPracticePhrase(item)}
                        className="inline-flex items-center gap-1 font-hand text-sm font-bold text-link hover:text-link-hover disabled:opacity-50"
                      >
                        Practise this <Icon name="arrow-right" size={13} />
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </main>
  );
}
