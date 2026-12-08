import { useMemo, useRef, useState } from "react";
import { AlertCircle, X } from "lucide-react";
import { ConversationArea } from "./components/ConversationArea";
import { GiftResults } from "./components/GiftResults";
import { IntakeForm, buildIntakeMessage } from "./components/IntakeForm";
import type { ConversationMessage, IntakeFormState } from "./types/giftwise";
import { parseGiftwiseResponse } from "./utils/parseGiftwiseResponse";

const INITIAL_FORM_STATE: IntakeFormState = {
  relationship: "",
  relationshipOther: "",
  occasion: "",
  occasionOther: "",
  budget: "",
  interests: "",
  ageRange: "",
  avoid: "",
  dateNeeded: "",
  preferredGiftType: "Any",
  askedFor: "",
};

function createId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function formatProfileSummaryFromForm(form: IntakeFormState): string {
  const relationship =
    form.relationship === "Other"
      ? form.relationshipOther.trim()
      : form.relationship;
  const occasion =
    form.occasion === "Other" ? form.occasionOther.trim() : form.occasion;
  const budget = `$${form.budget.trim()} CAD`;
  const rawInterests = form.interests.trim();
  const interests = rawInterests
    ? rawInterests.charAt(0).toUpperCase() + rawInterests.slice(1)
    : "";

  return [relationship, occasion, budget, interests].filter(Boolean).join(" · ");
}

export default function App() {
  const [formState, setFormState] = useState<IntakeFormState>(INITIAL_FORM_STATE);
  const [messages, setMessages] = useState<ConversationMessage[]>([]);
  const [latestProfileSummary, setLatestProfileSummary] = useState<string | null>(
    null
  );
  const [streamingText, setStreamingText] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [activeAction, setActiveAction] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const formRef = useRef<HTMLElement | null>(null);
  const conversationAnchorRef = useRef<HTMLDivElement | null>(null);
  const lastActionRef = useRef<string | null>(null);

  const activeTableMessage = useMemo(() => {
    for (let i = messages.length - 1; i >= 0; i--) {
      const msg = messages[i];
      if (msg.role === "model" && msg.parsed?.hasTable) {
        return msg;
      }
    }
    return null;
  }, [messages]);

  const requestReply = async (
    nextMessages: ConversationMessage[],
    actionKey: string | null = null
  ) => {
    lastActionRef.current = actionKey;
    setIsLoading(true);
    setActiveAction(actionKey);
    setStreamingText("");
    setError(null);

    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 90000);

    const processSseEvent = (evt: string, currentAccumulated: string): string => {
      let updated = currentAccumulated;
      for (const line of evt.split(/\r?\n/)) {
        if (!line.startsWith("data:")) continue;
        const payloadStr = line.slice(5).trim();
        if (!payloadStr) continue;
        let payload: { chunk?: string; done?: boolean; error?: string };
        try {
          payload = JSON.parse(payloadStr) as {
            chunk?: string;
            done?: boolean;
            error?: string;
          };
        } catch {
          continue;
        }

        if (payload.error) {
          throw new Error(payload.error);
        }
        if (payload.chunk) {
          updated += payload.chunk;
          setStreamingText(updated);
        }
      }
      return updated;
    };

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          messages: nextMessages.map((m) => ({
            role: m.role,
            text: m.text,
          })),
        }),
      });

      const contentType = response.headers.get("content-type") || "";
      if (!response.ok || contentType.includes("application/json")) {
        const rawText = await response.text();
        let errMessage = `GiftWise could not respond right now (status ${response.status}). Please try again.`;
        if (rawText) {
          try {
            const parsedJson = JSON.parse(rawText) as {
              reply?: string;
              error?: string;
            };
            if (response.ok && parsedJson.reply) {
              const parsed = parseGiftwiseResponse(parsedJson.reply);
              setMessages([
                ...nextMessages,
                {
                  id: createId("model"),
                  role: "model",
                  text: parsedJson.reply,
                  parsed,
                },
              ]);
              if (parsed.profileSummary) {
                setLatestProfileSummary(parsed.profileSummary);
              }
              return;
            }
            if (parsedJson.error) {
              errMessage = parsedJson.error;
            }
          } catch {
            // keep default error message
          }
        }
        throw new Error(errMessage);
      }

      if (!response.body) {
        throw new Error("GiftWise returned an empty stream. Please try again.");
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let accumulated = "";

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const events = buffer.split(/\r?\n\r?\n/);
        buffer = events.pop() ?? "";

        for (const evt of events) {
          accumulated = processSseEvent(evt, accumulated);
        }
      }

      buffer += decoder.decode();
      if (buffer.trim()) {
        for (const evt of buffer.split(/\r?\n\r?\n/)) {
          accumulated = processSseEvent(evt, accumulated);
        }
      }

      const finalText = accumulated.trim();
      if (!finalText) {
        throw new Error("GiftWise did not return a response. Please try again.");
      }

      const parsed = parseGiftwiseResponse(finalText);
      const assistantMessage: ConversationMessage = {
        id: createId("model"),
        role: "model",
        text: finalText,
        parsed,
      };

      setMessages([...nextMessages, assistantMessage]);
      if (parsed.profileSummary) {
        setLatestProfileSummary(parsed.profileSummary);
      }
    } catch (err: unknown) {
      if (err instanceof DOMException && err.name === "AbortError") {
        setError("The request timed out. Please try again.");
      } else {
        const message =
          err instanceof Error
            ? err.message
            : "Something went wrong. Please try again.";
        setError(message);
      }
    } finally {
      window.clearTimeout(timeoutId);
      setStreamingText("");
      setActiveAction(null);
      setIsLoading(false);
    }
  };

  const handleFormSubmit = () => {
    const userPrompt = buildIntakeMessage(formState);
    const freshConversation: ConversationMessage[] = [
      {
        id: createId("user"),
        role: "user",
        text: userPrompt,
      },
    ];
    setMessages(freshConversation);
    setLatestProfileSummary(formatProfileSummaryFromForm(formState));
    window.setTimeout(() => {
      conversationAnchorRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    }, 50);
    void requestReply(freshConversation, "intake");
  };

  const handleSendFollowUp = (text: string, actionKey: string | null = null) => {
    if (isLoading) return;
    const baseMessages =
      messages.length > 0 && messages[messages.length - 1].role === "user"
        ? messages.slice(0, -1)
        : messages;

    const nextConversation: ConversationMessage[] = [
      ...baseMessages,
      {
        id: createId("user"),
        role: "user",
        text,
      },
    ];
    setMessages(nextConversation);
    void requestReply(nextConversation, actionKey);
  };

  const handleRetryLast = () => {
    if (messages.length === 0 || isLoading) return;
    void requestReply(messages, lastActionRef.current);
  };

  const handleEditProfile = () => {
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const handleReset = () => {
    setFormState(INITIAL_FORM_STATE);
    setMessages([]);
    setLatestProfileSummary(null);
    setStreamingText("");
    lastActionRef.current = null;
    setActiveAction(null);
    setError(null);
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const activeCards = activeTableMessage?.parsed?.cards ?? [];
  const activeNotesAboveCards = activeTableMessage?.parsed?.notesAboveCards ?? "";

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-[#1C1917] flex flex-col">
      <header className="border-b border-[#E6E1D8] bg-[#FAF8F5]">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          <a
            href="#intake-form"
            className="font-display text-2xl font-semibold tracking-tight text-[#1C1917] whitespace-nowrap shrink-0"
          >
            GiftWise
          </a>

          <nav
            aria-label="Page sections"
            className="hidden sm:flex items-center gap-6 text-sm font-medium text-[#57534E]"
          >
            <a
              href="#intake-form"
              className="hover:text-[#1C1917] transition-colors whitespace-nowrap shrink-0"
            >
              Intake form
            </a>
            {messages.length > 0 && (
              <a
                href="#conversation"
                className="hover:text-[#1C1917] transition-colors whitespace-nowrap shrink-0"
              >
                Conversation
              </a>
            )}
            {(latestProfileSummary || activeCards.length > 0) && (
              <a
                href="#gift-results"
                className="hover:text-[#1C1917] transition-colors whitespace-nowrap shrink-0"
              >
                Gift ideas
              </a>
            )}
          </nav>

          <div className="shrink-0">
            {messages.length > 0 ? (
              <button
                type="button"
                onClick={handleReset}
                className="px-4 py-2 rounded-lg border border-[#D8D1C5] bg-white text-sm font-medium text-[#1C1917] hover:border-[#C2412D] hover:text-[#C2412D] cursor-pointer transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C2412D]"
              >
                New search
              </button>
            ) : (
              <a
                href="#intake-form"
                className="px-4 py-2 rounded-lg text-sm font-semibold text-white bg-[#C2412D] hover:bg-[#A83523] transition-colors whitespace-nowrap shrink-0 inline-block"
              >
                Start finding
              </a>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-10">
        <div className="max-w-2xl">
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#1C1917] tracking-tight text-balance">
            Thoughtful gifts on a student budget
          </h1>
          <p className="mt-2.5 text-base text-[#57534E] leading-relaxed">
            Built for university students in Canada. Tell GiftWise a bit about
            one person and your budget in CAD, then refine the ideas together.
          </p>
        </div>

        <IntakeForm
          formState={formState}
          onChange={setFormState}
          onSubmit={handleFormSubmit}
          isLoading={isLoading}
          formRef={formRef}
        />

        <div ref={conversationAnchorRef} className="space-y-6">
          {error && (
            <div
              role="alert"
              className="bg-[#FDF2F0] border border-[#F3CBC4] rounded-xl px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-sm text-[#7F1D1D]"
            >
              <div className="flex items-start gap-3">
                <AlertCircle
                  className="w-5 h-5 text-[#C2412D] shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <p className="leading-relaxed">{error}</p>
              </div>
              <div className="flex items-center gap-2 self-end sm:self-auto shrink-0">
                {messages.length > 0 && (
                  <button
                    type="button"
                    onClick={handleRetryLast}
                    disabled={isLoading}
                    className="px-3.5 py-1.5 rounded-lg bg-[#C2412D] text-white text-xs font-semibold hover:bg-[#A83523] cursor-pointer transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C2412D]"
                  >
                    Try again
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setError(null)}
                  aria-label="Dismiss error"
                  className="text-[#7F1D1D] hover:text-[#1C1917] p-1 rounded cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C2412D]"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          )}

          <ConversationArea
            messages={messages}
            activeTableMessageId={activeTableMessage?.id ?? null}
            streamingText={streamingText}
            onSendMessage={(text) => handleSendFollowUp(text, "chat")}
            isLoading={isLoading}
          />
        </div>

        <GiftResults
          profileSummary={latestProfileSummary}
          notesAboveCards={activeNotesAboveCards}
          cards={activeCards}
          onEditProfile={handleEditProfile}
          onMoreLikeThis={(cardId, giftName) =>
            handleSendFollowUp(
              `Can you give me more ideas like ${giftName}?`,
              `more-like:${cardId}`
            )
          }
          onRefine={(actionKey, prompt) =>
            handleSendFollowUp(prompt, actionKey)
          }
          isLoading={isLoading}
          activeAction={activeAction}
          error={error}
          onRetry={handleRetryLast}
        />
      </main>

      <footer className="border-t border-[#E6E1D8] mt-12">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6 text-xs text-[#78716C] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <span>GiftWise — Canadian university student gift finder</span>
          <span>All prices shown are estimated ranges in CAD.</span>
        </div>
      </footer>
    </div>
  );
}
