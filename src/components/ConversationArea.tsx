import React, { useState } from "react";
import { Send } from "lucide-react";
import type { ConversationMessage } from "../types/giftwise";
import { MarkdownText } from "./MarkdownText";

interface ConversationAreaProps {
  messages: ConversationMessage[];
  activeTableMessageId: string | null;
  streamingText?: string;
  onSendMessage: (text: string) => void;
  isLoading: boolean;
}

export function ConversationArea({
  messages,
  activeTableMessageId,
  streamingText = "",
  onSendMessage,
  isLoading,
}: ConversationAreaProps) {
  const [replyText, setReplyText] = useState("");

  if (messages.length === 0) {
    return null;
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = replyText.trim();
    if (!trimmed || isLoading) return;
    setReplyText("");
    onSendMessage(trimmed);
  };

  return (
    <section
      id="conversation"
      aria-labelledby="conversation-heading"
      className="bg-white border border-[#E6E1D8] rounded-xl p-6 sm:p-8"
    >
      <div className="mb-5 pb-4 border-b border-[#EFECE6]">
        <h2
          id="conversation-heading"
          className="font-display text-xl font-medium text-[#1C1917]"
        >
          Conversation
        </h2>
      </div>

      <div className="space-y-4">
        {messages.map((msg) => {
          if (msg.role === "user") {
            return (
              <div key={msg.id} className="flex justify-end">
                <div className="max-w-2xl rounded-xl bg-[#F5F2EC] border border-[#E6E1D8] px-4 py-3 text-[15px] text-[#1C1917]">
                  <p className="text-xs font-semibold text-[#57534E] mb-1">You</p>
                  <p className="leading-relaxed whitespace-pre-wrap">{msg.text}</p>
                </div>
              </div>
            );
          }

          const hasTable = Boolean(msg.parsed?.hasTable);
          const isCurrentResultsTable = hasTable && msg.id === activeTableMessageId;

          return (
            <div key={msg.id} className="flex justify-start">
              <div className="w-full max-w-3xl rounded-xl bg-[#FAF8F5] border border-[#E6E1D8] px-4 py-3.5 text-[15px] text-[#1C1917]">
                <p className="text-xs font-semibold text-[#C2412D] mb-1.5">
                  GiftWise
                </p>

                {!hasTable && (
                  <MarkdownText text={msg.text} />
                )}

                {hasTable && isCurrentResultsTable && (
                  <p className="text-sm text-[#44403C] leading-relaxed">
                    {(() => {
                      const count = msg.parsed?.cards.length ?? 0;
                      return `${count} ${count === 1 ? "gift idea is" : "gift ideas are"} displayed in the results section below.`;
                    })()}
                  </p>
                )}

                {hasTable && !isCurrentResultsTable && msg.parsed && (
                  <div className="space-y-3">
                    {msg.parsed.notesAboveCards && (
                      <MarkdownText text={msg.parsed.notesAboveCards} />
                    )}
                    <ul className="space-y-1.5 pt-2 border-t border-[#E6E1D8] text-sm text-[#44403C]">
                      {msg.parsed.cards.map((card) => (
                        <li
                          key={card.id}
                          className="flex flex-wrap items-baseline justify-between gap-2"
                        >
                          <span className="font-medium text-[#1C1917]">
                            {card.giftName}
                            {card.category ? (
                              <span className="font-normal text-[#57534E]">
                                {" "}
                                ({card.category})
                              </span>
                            ) : null}
                          </span>
                          <span className="text-xs font-semibold text-[#9E2F1E] tabular-nums">
                            {card.priceRange}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </div>
          );
        })}

        {isLoading && (
          <div className="flex justify-start">
            <div className="w-full max-w-3xl rounded-xl bg-[#FAF8F5] border border-[#E6E1D8] px-4 py-3.5 text-[15px] text-[#1C1917]">
              <p className="text-xs font-semibold text-[#C2412D] mb-1.5">
                GiftWise
              </p>
              {streamingText ? (
                <p className="text-sm text-[#44403C] leading-relaxed whitespace-pre-wrap">
                  {streamingText}
                </p>
              ) : (
                <p className="text-sm text-[#57534E]">GiftWise is thinking...</p>
              )}
            </div>
          </div>
        )}
      </div>

      <form
        onSubmit={handleSubmit}
        className="mt-6 pt-5 border-t border-[#EFECE6]"
      >
        <label
          htmlFor="reply-input"
          className="block text-sm font-medium text-[#292524] mb-2"
        >
          Reply to GiftWise or ask for a change
        </label>
        <div className="flex flex-col sm:flex-row gap-3">
          <input
            id="reply-input"
            type="text"
            value={replyText}
            onChange={(e) => setReplyText(e.target.value)}
            placeholder="Reply to GiftWise or ask for a change"
            disabled={isLoading}
            className="flex-1 rounded-lg border border-[#D8D1C5] bg-white px-3.5 py-2.5 text-[15px] text-[#1C1917] placeholder:text-[#8A8178] focus:border-[#C2412D] focus:outline-none focus:ring-2 focus:ring-[#C2412D]/20 disabled:bg-[#F5F2EC] transition-colors"
          />
          <button
            type="submit"
            disabled={isLoading || replyText.trim().length === 0}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold text-white bg-[#C2412D] hover:bg-[#A83523] disabled:bg-[#E6E1D8] disabled:text-[#78716C] disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#C2412D]"
          >
            <Send className="w-4 h-4" aria-hidden="true" />
            <span>Send</span>
          </button>
        </div>
      </form>
    </section>
  );
}
