import * as React from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { Switch } from "@/components/ui/switch";
import {
  LEVEL_HINTS,
  LEVELS,
  type LevelKey,
  type Settings,
} from "@/lib/hindi/core";

export type ModalKind = "" | "settings" | "chat-options" | "delete-chat";

interface DialogsProps {
  modal: ModalKind;
  settings: Settings;
  activeTitle: string;
  hasPractice: boolean;
  busyOrLoading: boolean;
  isStandalone: boolean;
  onClose: () => void;
  onUpdateSettings: (patch: Partial<Settings>) => void;
  onNewChat: () => void;
  onExport: () => void;
  onRequestDelete: () => void;
  onConfirmDelete: () => void;
}

export function Dialogs({
  modal,
  settings,
  activeTitle,
  hasPractice,
  busyOrLoading,
  isStandalone,
  onClose,
  onUpdateSettings,
  onNewChat,
  onExport,
  onRequestDelete,
  onConfirmDelete,
}: DialogsProps) {
  return (
    <Dialog open={Boolean(modal)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-x-hidden overflow-y-auto bg-paper! opacity-100! sm:max-w-md">
        {modal === "settings" ? (
          <>
            <DialogHeader>
              <DialogTitle className="font-hand text-2xl">
                Make yourself comfortable.
              </DialogTitle>
              <DialogDescription>
                A few small choices for your Hindi practice. Change them anytime.
              </DialogDescription>
            </DialogHeader>

            <div className="flex flex-col gap-4 py-2">
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="settings-level"
                  className="text-sm font-medium text-ink"
                >
                  Hindi level
                </label>
                <select
                  id="settings-level"
                  disabled={busyOrLoading}
                  value={settings.level}
                  onChange={(e) =>
                    onUpdateSettings({ level: e.target.value as LevelKey })
                  }
                  className="h-10 rounded-lg border border-pencil-mark/65 bg-slip px-3 font-hand text-base font-bold text-ink focus:border-ink-you focus:outline-none disabled:opacity-50"
                >
                  {Object.entries(LEVELS).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
                <p className="text-xs text-pencil-text">
                  {LEVEL_HINTS[settings.level]}
                </p>
              </div>

              <div className="flex items-center justify-between gap-4 border-t border-pencil-mark/30 pt-3">
                <div>
                  <p className="text-sm font-medium text-ink">
                    Gentle language notes
                  </p>
                  <p className="text-xs text-pencil-text">
                    One helpful Hindi correction when you need it.
                  </p>
                </div>
                <Switch
                  aria-label="Gentle language notes"
                  disabled={busyOrLoading}
                  checked={settings.corrections}
                  onCheckedChange={(checked) =>
                    onUpdateSettings({ corrections: checked })
                  }
                />
              </div>

              <div className="flex items-center justify-between gap-4 border-t border-pencil-mark/30 pt-3">
                <div>
                  <p className="text-sm font-medium text-ink">
                    Roman transliteration
                  </p>
                  <p className="text-xs text-pencil-text">
                    Show Hinglish pronunciation under Devanagari.
                  </p>
                </div>
                <Switch
                  aria-label="Roman transliteration"
                  disabled={busyOrLoading}
                  checked={settings.showTransliteration}
                  onCheckedChange={(checked) =>
                    onUpdateSettings({ showTransliteration: checked })
                  }
                />
              </div>

              <div className="flex items-center justify-between gap-4 border-t border-pencil-mark/30 pt-3">
                <div>
                  <p className="text-sm font-medium text-ink">
                    English translation
                  </p>
                  <p className="text-xs text-pencil-text">
                    Show English meaning alongside Buddy’s Hindi replies.
                  </p>
                </div>
                <Switch
                  aria-label="English translation"
                  disabled={busyOrLoading}
                  checked={settings.showEnglish}
                  onCheckedChange={(checked) =>
                    onUpdateSettings({ showEnglish: checked })
                  }
                />
              </div>

              <div className="flex flex-col gap-2 border-t border-pencil-mark/30 pt-3">
                <p className="text-xs font-medium text-ink-soft">
                  Your practice belongs to you.
                </p>
                <Button
                  type="button"
                  variant="outline"
                  onClick={onExport}
                  className="w-full justify-start"
                >
                  <Icon name="download" size={15} />
                  Export my practice
                </Button>
              </div>

              <p className="text-[11px] leading-relaxed text-pencil-text">
                Chat text is sent to Anna’s AI when you request a reply. Your
                saved practice uses private Anna Storage.
                {isStandalone
                  ? " This standalone preview saves only on this device."
                  : ""}
              </p>
            </div>
          </>
        ) : modal === "delete-chat" ? (
          <>
            <DialogHeader>
              <DialogTitle className="font-hand text-2xl">
                Delete this conversation?
              </DialogTitle>
              <DialogDescription>
                “{activeTitle}” will be removed from your history. Expressions
                you saved will stay in your phrasebook.
              </DialogDescription>
            </DialogHeader>
            <div className="flex flex-wrap justify-end gap-2 pt-3">
              <Button type="button" variant="outline" onClick={onClose}>
                Keep conversation
              </Button>
              <Button
                type="button"
                variant="destructive"
                onClick={onConfirmDelete}
              >
                Delete conversation
              </Button>
            </div>
          </>
        ) : modal === "chat-options" ? (
          <>
            <DialogHeader>
              <DialogTitle className="font-hand text-2xl">
                This conversation
              </DialogTitle>
              <DialogDescription>{activeTitle}</DialogDescription>
            </DialogHeader>
            <div className="flex flex-col gap-2 py-2">
              <Button
                type="button"
                variant="outline"
                className="justify-start"
                onClick={onNewChat}
              >
                <Icon name="plus" size={15} />
                Start a new conversation
              </Button>
              <Button
                type="button"
                variant="outline"
                className="justify-start"
                onClick={onExport}
              >
                <Icon name="download" size={15} />
                Export all my practice
              </Button>
              <Button
                type="button"
                variant="destructive"
                className="justify-start"
                disabled={!hasPractice}
                onClick={onRequestDelete}
              >
                <Icon name="trash-2" size={15} />
                Delete this conversation
              </Button>
            </div>
          </>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
