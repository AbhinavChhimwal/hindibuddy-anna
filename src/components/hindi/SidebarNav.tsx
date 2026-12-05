import * as React from "react";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { Badge } from "@/components/ui/badge";
import { LIMITS, type Conversation } from "@/lib/hindi/core";
import { cn } from "@/lib/utils";

interface SidebarNavProps {
  view: "chat" | "phrases";
  conversations: Conversation[];
  activeId: string;
  phraseCount: number;
  busyOrLoading: boolean;
  syncText: string;
  hasSyncWarning: boolean;
  onNavigate: (view: "chat" | "phrases") => void;
  onNewChat: () => void;
  onOpenChat: (id: string) => void;
  onOpenSettings: () => void;
  onCloseMobile?: () => void;
}

const formatShortDate = (iso: string) =>
  new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" });

export function SidebarNav({
  view,
  conversations,
  activeId,
  phraseCount,
  busyOrLoading,
  syncText,
  hasSyncWarning,
  onNavigate,
  onNewChat,
  onOpenChat,
  onOpenSettings,
  onCloseMobile,
}: SidebarNavProps) {
  return (
    <div className="flex h-full flex-col gap-4 bg-pad/95 p-4 text-ink">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => onNavigate("chat")}
          className="group flex items-center gap-3 text-left focus-visible:outline-none"
        >
          <span
            aria-hidden="true"
            className="flex size-10 shrink-0 items-center justify-center rounded-xl border-2 border-ink bg-ink font-hindi text-lg font-bold text-paper shadow-[2px_2px_0_0_var(--ll-marker)] transition-transform group-hover:-rotate-2"
          >
            हि
          </span>
          <span className="flex flex-col leading-tight">
            <span className="font-hand text-xl font-bold tracking-tight text-ink">
              hindibuddy
            </span>
            <span className="text-xs text-pencil-text">
              A little practice, every day.
            </span>
          </span>
        </button>
        {onCloseMobile ? (
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={onCloseMobile}
            aria-label="Close navigation"
          >
            <Icon name="x" size={18} />
          </Button>
        ) : null}
      </div>

      <Button
        variant="default"
        size="default"
        className="w-full justify-start"
        disabled={busyOrLoading}
        onClick={onNewChat}
      >
        <Icon name="plus" size={16} />
        New conversation
      </Button>

      <nav className="flex flex-col gap-1" aria-label="Main navigation">
        <button
          type="button"
          onClick={() => onNavigate("chat")}
          aria-current={view === "chat" ? "page" : undefined}
          className={cn(
            "flex min-h-10 items-center gap-2.5 rounded-lg px-3 py-2 text-left font-hand text-base font-bold transition-colors",
            view === "chat"
              ? "bg-paper text-ink ring-1 ring-ink/20 shadow-xs"
              : "text-ink-soft hover:bg-paper/60",
          )}
        >
          <Icon name="message-circle" size={16} />
          <span>Conversation</span>
        </button>
        <button
          type="button"
          onClick={() => onNavigate("phrases")}
          aria-current={view === "phrases" ? "page" : undefined}
          className={cn(
            "flex min-h-10 items-center justify-between gap-2 rounded-lg px-3 py-2 text-left font-hand text-base font-bold transition-colors",
            view === "phrases"
              ? "bg-paper text-ink ring-1 ring-ink/20 shadow-xs"
              : "text-ink-soft hover:bg-paper/60",
          )}
        >
          <span className="flex items-center gap-2.5">
            <Icon name="book-open" size={16} />
            <span>Phrasebook</span>
          </span>
          <Badge variant="secondary" className="text-xs">
            {phraseCount}
          </Badge>
        </button>
      </nav>

      <div className="flex items-center justify-between pt-2 text-[11px] font-medium tracking-wider text-pencil-text uppercase">
        <span>Recent conversations</span>
        {conversations.length > 0 ? (
          <span>
            {conversations.length}/{LIMITS.conversations}
          </span>
        ) : null}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto pr-1">
        {conversations.length > 0 ? (
          <ul className="flex flex-col gap-1">
            {conversations.map((item) => {
              const isCurrent = item.id === activeId && view === "chat";
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    disabled={busyOrLoading}
                    onClick={() => onOpenChat(item.id)}
                    className={cn(
                      "flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-sm transition-colors disabled:opacity-50",
                      isCurrent
                        ? "bg-paper font-medium text-ink ring-1 ring-ink/15"
                        : "text-ink-soft hover:bg-paper/55",
                    )}
                  >
                    <span className="font-hindi truncate">{item.title}</span>
                    <span className="shrink-0 text-[11px] text-pencil-text">
                      {formatShortDate(item.updatedAt)}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="rounded-lg border border-dashed border-pencil-mark/40 px-3 py-4 text-xs leading-relaxed text-pencil-text">
            Your conversations will find a home here.
          </p>
        )}
      </div>

      <div className="mt-auto flex flex-col gap-2 border-t border-pad-rule/60 pt-3">
        <div className="rounded-lg bg-sticky-yellow/45 px-3 py-2 text-xs leading-relaxed text-ink-soft">
          <span className="font-hand font-bold text-orange-text">* </span>
          You don’t need perfect Hindi. Just something to say.
        </div>

        <button
          type="button"
          onClick={onOpenSettings}
          className="flex min-h-10 items-center gap-2.5 rounded-lg px-3 py-2 text-left font-hand text-base font-bold text-ink-soft transition-colors hover:bg-paper/60 hover:text-ink"
        >
          <Icon name="settings" size={16} />
          <span>Preferences</span>
        </button>

        <div className="flex items-center gap-2 px-3 py-1 text-xs text-pencil-text">
          <span
            className={cn(
              "size-2 rounded-full",
              hasSyncWarning ? "bg-red" : "bg-green",
            )}
          />
          <span>{syncText}</span>
        </div>
      </div>
    </div>
  );
}
