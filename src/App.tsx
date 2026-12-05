import * as React from "react";
import { InkProvider } from "@/lib/ink/react";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { SidebarNav } from "@/components/hindi/SidebarNav";
import { ChatWorkspace } from "@/components/hindi/ChatWorkspace";
import { PracticeNotebook } from "@/components/hindi/PracticeNotebook";
import { PhrasebookView } from "@/components/hindi/PhrasebookView";
import { Dialogs, type ModalKind } from "@/components/hindi/Dialogs";
import { Platform } from "@/lib/anna/platform";
import {
  addPhrase,
  canSend,
  cleanText,
  comparable,
  createConversation,
  friendlyError,
  LIMITS,
  normalizeStore,
  STARTERS,
  TOPICS,
  uid,
  type ChatMessage,
  type Conversation,
  type LevelKey,
  type SavedPhrase,
  type Settings,
  type Store,
  type TopicKey,
} from "@/lib/hindi/core";

const hasPractice = (c?: Conversation) =>
  Boolean(c?.messages.some((m) => m.role === "user"));

export function App() {
  const [platform] = React.useState(() => new Platform());
  const [store, setStore] = React.useState<Store>(() => normalizeStore());
  const [fresh, setFresh] = React.useState<Conversation | null>(() =>
    createConversation(),
  );
  const [mode, setMode] = React.useState<"anna" | "device">("device");
  const [loading, setLoading] = React.useState(true);
  const [loadError, setLoadError] = React.useState("");
  const [saveError, setSaveError] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [saves, setSaves] = React.useState(0);
  const [errorText, setErrorText] = React.useState("");
  const [view, setView] = React.useState<"chat" | "phrases">("chat");
  const [modal, setModal] = React.useState<ModalKind>("");
  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false);
  const [draft, setDraft] = React.useState("");
  const [query, setQuery] = React.useState("");
  const [toastState, setToastState] = React.useState<{
    message: string;
    undo?: { phrase: SavedPhrase; index: number };
  } | null>(null);

  const storeRef = React.useRef(store);
  storeRef.current = store;
  const freshRef = React.useRef(fresh);
  freshRef.current = fresh;
  const toastTimerRef = React.useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined,
  );

  const active =
    fresh || store.conversations.find((item) => item.id === store.activeId);

  const showToast = React.useCallback(
    (message: string, undo?: { phrase: SavedPhrase; index: number }) => {
      clearTimeout(toastTimerRef.current);
      setToastState({ message, undo });
      toastTimerRef.current = setTimeout(
        () => setToastState(null),
        undo ? 30000 : 6000,
      );
    },
    [],
  );

  const persist = React.useCallback(
    async (nextStore: Store) => {
      setSaves((s) => s + 1);
      try {
        await platform.save(nextStore);
        setSaveError("");
        return true;
      } catch (err) {
        setSaveError(err instanceof Error ? err.message : String(err));
        return false;
      } finally {
        setSaves((s) => Math.max(0, s - 1));
      }
    },
    [platform],
  );

  const initialize = React.useCallback(async () => {
    setLoading(true);
    setLoadError("");
    try {
      await platform.connect();
      setMode(platform.mode);
      const loaded = await platform.load();
      loaded.conversations = loaded.conversations.filter(hasPractice);
      loaded.activeId = "";
      setStore(loaded);
      setFresh(createConversation());
      setView("chat");
      setDraft("");
      setModal("");
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }, [platform]);

  React.useEffect(() => {
    void initialize();
  }, [initialize]);

  const busyOrLoading = busy || loading || Boolean(loadError);

  const syncText = loading
    ? "Connecting to Anna…"
    : loadError
      ? "Connection needs attention"
      : saveError
        ? "Changes not saved"
        : saves > 0
          ? "Saving your practice…"
          : mode === "anna"
            ? "Saved to Anna"
            : "Preview · on this device";

  const recentConversations = React.useMemo(
    () =>
      store.conversations
        .filter(hasPractice)
        .toSorted((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    [store.conversations],
  );

  const isPhraseSaved = React.useCallback(
    (hindi: string) =>
      store.phrases.some((p) => comparable(p.hindi) === comparable(hindi)),
    [store.phrases],
  );

  const startConversation = React.useCallback(
    (topic: TopicKey = "everyday", phrase: SavedPhrase | null = null) => {
      if (busyOrLoading) return;
      setFresh(createConversation(topic, phrase));
      setStore((prev) => ({ ...prev, activeId: "" }));
      setView("chat");
      setModal("");
      setMobileMenuOpen(false);
      setDraft("");
      setErrorText("");
    },
    [busyOrLoading],
  );

  const sendMessage = React.useCallback(
    async (opts?: { retry?: boolean; overrideText?: string }) => {
      if (busyOrLoading || mode !== "anna") return;
      const retry = Boolean(opts?.retry);
      const currentFresh = freshRef.current;
      const currentStore = storeRef.current;
      const currentConv =
        currentFresh ||
        currentStore.conversations.find((c) => c.id === currentStore.activeId);
      if (!currentConv) return;

      let nextStore = structuredClone(currentStore);
      let conv = nextStore.conversations.find((c) => c.id === currentConv.id);

      if (retry) {
        if (!conv) return;
        const last = conv.messages.at(-1);
        if (!last || last.role !== "user" || last.status !== "failed") return;
        last.status = "pending";
      } else {
        if (currentConv.messages.at(-1)?.status === "failed" || !canSend(currentConv)) {
          return;
        }
        const text = cleanText(opts?.overrideText ?? draft, LIMITS.input);
        if (!text) return;

        if (currentFresh) {
          if (nextStore.conversations.length >= LIMITS.conversations) {
            showToast(
              `Your history has ${LIMITS.conversations} chats. Delete one before starting another.`,
            );
            return;
          }
          conv = structuredClone(currentFresh);
          nextStore.conversations.unshift(conv);
          nextStore.activeId = conv.id;
          setFresh(null);
        } else if (!conv) {
          return;
        }

        if (!hasPractice(conv) && !conv.practicePhrase && conv.topic === "everyday") {
          conv.title = text.replace(/\s+/g, " ").slice(0, 46);
        }
        const userMsg: ChatMessage = {
          id: uid(),
          role: "user",
          text,
          status: "pending",
          createdAt: new Date().toISOString(),
        };
        conv.messages.push(userMsg);
        setDraft("");
      }

      conv.updatedAt = new Date().toISOString();
      setBusy(true);
      setErrorText("");
      setStore(nextStore);
      await persist(nextStore);

      try {
        const reply = await platform.reply(conv, nextStore.settings);
        const updatedStore = structuredClone(nextStore);
        const updatedConv = updatedStore.conversations.find((c) => c.id === conv.id)!;
        const lastUser = updatedConv.messages.at(-1);
        if (lastUser && lastUser.role === "user") lastUser.status = "complete";
        updatedConv.messages.push({
          id: uid(),
          role: "assistant",
          text: reply.text,
          transliteration: reply.transliteration,
          english: reply.english,
          correction: reply.correction,
          phrase: reply.phrase,
          source: "anna",
          createdAt: new Date().toISOString(),
        });
        updatedConv.updatedAt = new Date().toISOString();
        setStore(updatedStore);
        await persist(updatedStore);
      } catch (err) {
        const updatedStore = structuredClone(nextStore);
        const updatedConv = updatedStore.conversations.find((c) => c.id === conv.id)!;
        const lastUser = updatedConv.messages.at(-1);
        if (lastUser && lastUser.role === "user") lastUser.status = "failed";
        updatedConv.updatedAt = new Date().toISOString();
        setErrorText(friendlyError(err));
        setStore(updatedStore);
        await persist(updatedStore);
      } finally {
        setBusy(false);
      }
    },
    [busyOrLoading, draft, mode, persist, platform, showToast],
  );

  const handleSelectStarter = (key: keyof typeof STARTERS) => {
    if (busyOrLoading || !active || hasPractice(active)) return;
    const starter = STARTERS[key];
    if (fresh) {
      const updated: Conversation = {
        ...fresh,
        topic: starter.topic,
        title: starter.topic !== "everyday" ? TOPICS[starter.topic].name : fresh.title,
      };
      setFresh(updated);
      freshRef.current = updated;
    }
    void sendMessage({ overrideText: starter.text });
  };

  const handleEditFailed = () => {
    if (busyOrLoading || !active) return;
    const last = active.messages.at(-1);
    if (!last || last.status !== "failed") return;
    const nextStore = structuredClone(store);
    const conv = nextStore.conversations.find((c) => c.id === active.id);
    if (!conv) return;
    const popped = conv.messages.pop();
    setDraft(popped?.text || "");
    setErrorText("");
    setStore(nextStore);
    void persist(nextStore);
  };

  const handleOpenChat = (id: string) => {
    if (busyOrLoading) return;
    setFresh(null);
    const nextStore = { ...store, activeId: id };
    setStore(nextStore);
    setView("chat");
    setModal("");
    setMobileMenuOpen(false);
    setDraft("");
    setErrorText("");
    void persist(nextStore);
  };

  const handleUpdateSettings = (patch: Partial<Settings>) => {
    if (busyOrLoading) return;
    const nextStore: Store = {
      ...store,
      settings: { ...store.settings, ...patch },
    };
    setStore(nextStore);
    void persist(nextStore);
  };

  const handleSavePhrase = (messageId: string) => {
    const message = active?.messages.find((m) => m.id === messageId);
    if (!message?.phrase || !active) return;
    try {
      const nextStore = structuredClone(store);
      const res = addPhrase(nextStore, message.phrase, active.id, message.id);
      setStore(nextStore);
      void persist(nextStore);
      showToast(
        res.added
          ? "Expression saved to your phrasebook."
          : "This expression is already in your phrasebook.",
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not save phrase.");
    }
  };

  const handleRemovePhrase = (id: string) => {
    const index = store.phrases.findIndex((p) => p.id === id);
    if (index < 0) return;
    const nextStore = structuredClone(store);
    const [removed] = nextStore.phrases.splice(index, 1);
    setStore(nextStore);
    void persist(nextStore);
    showToast("Expression removed.", { phrase: removed, index });
  };

  const handleUndo = () => {
    if (!toastState?.undo) return;
    const { phrase, index } = toastState.undo;
    const nextStore = structuredClone(store);
    if (!nextStore.phrases.some((p) => comparable(p.hindi) === comparable(phrase.hindi))) {
      nextStore.phrases.splice(index, 0, phrase);
    }
    setStore(nextStore);
    void persist(nextStore);
    setToastState(null);
  };

  const handleDeleteChat = () => {
    if (busyOrLoading) return;
    const nextStore: Store = {
      ...store,
      conversations: store.conversations.filter((c) => c.id !== store.activeId),
      activeId: "",
    };
    setStore(nextStore);
    setFresh(createConversation());
    setModal("");
    setDraft("");
    void persist(nextStore);
    showToast("Conversation deleted. Your saved expressions are still here.");
  };

  const handleExport = () => {
    const payload = JSON.stringify(
      { app: "HindiBuddy", exportedAt: new Date().toISOString(), ...store },
      null,
      2,
    );
    const url = URL.createObjectURL(
      new Blob([payload], { type: "application/json" }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = `hindibuddy-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast("Your practice export is ready.");
  };

  return (
    <InkProvider>
      <div className="flex h-[100dvh] w-full overflow-hidden bg-desk text-ink">
        <aside
          aria-label="Navigation and history"
          className="hidden h-full w-64 shrink-0 border-r border-pencil-mark/40 lg:block"
        >
          <SidebarNav
            view={view}
            conversations={recentConversations}
            activeId={store.activeId}
            phraseCount={store.phrases.length}
            busyOrLoading={busyOrLoading}
            syncText={syncText}
            hasSyncWarning={Boolean(loadError || saveError)}
            onNavigate={(v) => setView(v)}
            onNewChat={() => startConversation()}
            onOpenChat={handleOpenChat}
            onOpenSettings={() => setModal("settings")}
          />
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          {loadError || saveError ? (
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-2 border-b border-red/35 bg-sticky-pink/55 px-4 py-2 text-xs text-ink"
            >
              <span>
                {loadError
                  ? `Your saved practice could not be loaded. ${friendlyError(loadError)}`
                  : /precondition|conflict/i.test(saveError)
                    ? friendlyError(saveError)
                    : "Your latest changes haven’t saved yet. Keep this window open and try saving again."}
              </span>
              <div className="flex gap-2">
                {loadError ? (
                  <button
                    type="button"
                    onClick={() => void initialize()}
                    className="font-hand font-bold underline"
                  >
                    Try again
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => void persist(store)}
                      className="font-hand font-bold underline"
                    >
                      Retry save
                    </button>
                    <button
                      type="button"
                      onClick={handleExport}
                      className="font-hand font-bold underline"
                    >
                      Export
                    </button>
                  </>
                )}
              </div>
            </div>
          ) : null}

          {view === "chat" ? (
            <ChatWorkspace
              conversation={active}
              settings={store.settings}
              draft={draft}
              busy={busy}
              loading={loading}
              loadError={loadError}
              errorText={errorText}
              isStandalone={mode !== "anna"}
              isPhraseSaved={isPhraseSaved}
              onDraftChange={setDraft}
              onSend={() => void sendMessage()}
              onRetry={() => void sendMessage({ retry: true })}
              onEditFailed={handleEditFailed}
              onSelectStarter={handleSelectStarter}
              onLevelChange={(level: LevelKey) => handleUpdateSettings({ level })}
              onSavePhrase={handleSavePhrase}
              onOpenMenu={() => setMobileMenuOpen(true)}
              onOpenOptions={() => setModal("chat-options")}
            />
          ) : (
            <PhrasebookView
              phrases={store.phrases}
              query={query}
              busyOrLoading={busyOrLoading}
              onQueryChange={setQuery}
              onRemovePhrase={handleRemovePhrase}
              onPracticePhrase={(phrase) => startConversation("everyday", phrase)}
              onOpenChat={() => setView("chat")}
              onOpenMenu={() => setMobileMenuOpen(true)}
            />
          )}
        </div>

        {view === "chat" ? (
          <PracticeNotebook
            conversation={active}
            conversations={store.conversations}
            isSaved={isPhraseSaved}
            onSavePhrase={handleSavePhrase}
            onOpenPhrasebook={() => setView("phrases")}
          />
        ) : null}

        <Sheet open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
          <SheetContent side="left" binding="none" className="w-72 overflow-x-hidden bg-pad! p-0! opacity-100!">
            <SheetTitle className="sr-only">Navigation and history</SheetTitle>
            <SidebarNav
              view={view}
              conversations={recentConversations}
              activeId={store.activeId}
              phraseCount={store.phrases.length}
              busyOrLoading={busyOrLoading}
              syncText={syncText}
              hasSyncWarning={Boolean(loadError || saveError)}
              onNavigate={(v) => {
                setView(v);
                setMobileMenuOpen(false);
              }}
              onNewChat={() => startConversation()}
              onOpenChat={handleOpenChat}
              onOpenSettings={() => {
                setMobileMenuOpen(false);
                setModal("settings");
              }}
            />
          </SheetContent>
        </Sheet>

        <Dialogs
          modal={modal}
          settings={store.settings}
          activeTitle={active?.title || "Everyday chat"}
          hasPractice={hasPractice(active)}
          busyOrLoading={busyOrLoading}
          isStandalone={mode !== "anna"}
          onClose={() => setModal("")}
          onUpdateSettings={handleUpdateSettings}
          onNewChat={() => startConversation()}
          onExport={handleExport}
          onRequestDelete={() => setModal("delete-chat")}
          onConfirmDelete={handleDeleteChat}
        />

        {toastState ? (
          <div
            role="status"
            aria-live="polite"
            className="fixed bottom-5 left-1/2 z-50 flex -translate-x-1/2 items-center gap-3 rounded-xl border border-ink bg-ink px-4 py-2.5 text-sm text-paper shadow-lg"
          >
            <span>{toastState.message}</span>
            {toastState.undo ? (
              <button
                type="button"
                onClick={handleUndo}
                className="font-hand font-bold text-hi underline"
              >
                Undo
              </button>
            ) : null}
          </div>
        ) : null}
      </div>
    </InkProvider>
  );
}

export default App;
