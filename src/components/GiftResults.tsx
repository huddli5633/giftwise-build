import type { GiftIdeaCard } from "../types/giftwise";
import { MarkdownText } from "./MarkdownText";

interface GiftResultsProps {
  profileSummary: string | null;
  notesAboveCards: string;
  cards: GiftIdeaCard[];
  onEditProfile: () => void;
  onMoreLikeThis: (cardId: string, giftName: string) => void;
  onRefine: (actionKey: string, prompt: string) => void;
  isLoading: boolean;
  activeAction: string | null;
  error: string | null;
  onRetry: () => void;
}

export function GiftResults({
  profileSummary,
  notesAboveCards,
  cards,
  onEditProfile,
  onMoreLikeThis,
  onRefine,
  isLoading,
  activeAction,
  error,
  onRetry,
}: GiftResultsProps) {
  if (!profileSummary && cards.length === 0) {
    return null;
  }

  return (
    <section
      id="gift-results"
      aria-labelledby="results-heading"
      className="space-y-6"
    >
      {cards.length > 0 ? (
        <div className="space-y-5">
          <div className="space-y-3">
            <h2
              id="results-heading"
              className="font-display text-2xl font-medium text-[#1C1917]"
            >
              Gift Ideas
            </h2>

            {notesAboveCards && (
              <div className="bg-white border border-[#E6E1D8] rounded-xl px-5 py-4 text-[15px] text-[#292524]">
                <MarkdownText text={notesAboveCards} />
              </div>
            )}
          </div>

          {profileSummary && (
            <div className="bg-white border border-[#E6E1D8] rounded-xl px-5 py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div className="min-w-0 flex-1">
                <p
                  className="text-sm text-[#1C1917] sm:truncate"
                  title={profileSummary}
                >
                  <span className="font-semibold text-[#57534E] mr-2">
                    Profile:
                  </span>
                  <span>{profileSummary}</span>
                </p>
              </div>
              <button
                type="button"
                onClick={onEditProfile}
                className="self-start sm:self-auto px-4 py-1.5 rounded-lg border border-[#D8D1C5] bg-[#FAF8F5] text-sm font-medium text-[#1C1917] hover:border-[#C2412D] hover:text-[#C2412D] cursor-pointer transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C2412D]"
              >
                Edit
              </button>
            </div>
          )}

          {isLoading && (
            <div
              role="status"
              aria-live="polite"
              className="bg-[#FAF8F5] border border-[#E6E1D8] rounded-xl px-5 py-3 text-sm text-[#57534E]"
            >
              GiftWise is updating your gift ideas...
            </div>
          )}

          {error && !isLoading && (
            <div
              role="alert"
              className="bg-[#FDF2F0] border border-[#F3CBC4] rounded-xl px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm text-[#7F1D1D]"
            >
              <p className="leading-relaxed">{error}</p>
              <button
                type="button"
                onClick={onRetry}
                className="self-start sm:self-auto px-3.5 py-1.5 rounded-lg bg-[#C2412D] text-white text-xs font-semibold hover:bg-[#A83523] cursor-pointer transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C2412D]"
              >
                Try again
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {cards.map((card) => {
              const isThisCardLoading =
                isLoading && activeAction === `more-like:${card.id}`;

              return (
                <article
                  key={card.id}
                  className="bg-white border border-[#E6E1D8] rounded-xl p-6 flex flex-col justify-between gap-5"
                >
                  <div className="space-y-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="space-y-1.5 min-w-0">
                        <h3 className="text-lg font-semibold text-[#1C1917] leading-snug">
                          {card.giftName}
                        </h3>
                        {card.category && (
                          <span className="inline-block text-xs font-medium text-[#57534E] bg-[#F5F2EC] border border-[#E6E1D8] px-2 py-0.5 rounded">
                            {card.category}
                          </span>
                        )}
                      </div>

                      {card.priceRange && (
                        <span className="inline-block px-2.5 py-1 rounded-md text-xs font-semibold bg-[#FDF2F0] text-[#9E2F1E] border border-[#F3CBC4] tabular-nums whitespace-nowrap shrink-0">
                          {card.priceRange}
                        </span>
                      )}
                    </div>

                    <div className="space-y-3 pt-1 text-sm leading-relaxed">
                      <div>
                        <p className="text-xs font-semibold text-[#57534E] mb-0.5">
                          Why it fits
                        </p>
                        <p className="text-[#1C1917]">{card.whyItFits}</p>
                      </div>

                      <div>
                        <p className="text-xs font-semibold text-[#57534E] mb-0.5">
                          Where to look or how to make it
                        </p>
                        <p className="text-[#1C1917]">{card.whereToLook}</p>
                      </div>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-[#EFECE6]">
                    <button
                      type="button"
                      disabled={isLoading}
                      onClick={() => onMoreLikeThis(card.id, card.giftName)}
                      className="px-4 py-2 rounded-lg border border-[#D8D1C5] bg-white text-sm font-medium text-[#1C1917] hover:border-[#C2412D] hover:text-[#C2412D] cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C2412D]"
                    >
                      {isThisCardLoading ? "Finding ideas..." : "More like this"}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>

          <div
            aria-label="Refine gift ideas"
            className="bg-white border border-[#E6E1D8] rounded-xl px-5 py-4 flex flex-wrap items-center gap-3"
          >
            <span className="text-sm font-medium text-[#57534E] mr-1">
              Refine these ideas:
            </span>
            <button
              type="button"
              disabled={isLoading}
              onClick={() =>
                onRefine("cheaper", "Can you make them cheaper?")
              }
              className="px-4 py-2 rounded-lg border border-[#D8D1C5] bg-[#FAF8F5] text-sm font-medium text-[#1C1917] hover:border-[#C2412D] hover:text-[#C2412D] cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C2412D]"
            >
              {isLoading && activeAction === "cheaper"
                ? "Updating..."
                : "Cheaper"}
            </button>
            <button
              type="button"
              disabled={isLoading}
              onClick={() =>
                onRefine(
                  "different-category",
                  "Can you suggest ideas from a different category?"
                )
              }
              className="px-4 py-2 rounded-lg border border-[#D8D1C5] bg-[#FAF8F5] text-sm font-medium text-[#1C1917] hover:border-[#C2412D] hover:text-[#C2412D] cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C2412D]"
            >
              {isLoading && activeAction === "different-category"
                ? "Updating..."
                : "Different category"}
            </button>
            <button
              type="button"
              disabled={isLoading}
              onClick={() =>
                onRefine("more-personal", "Can you make them more personal?")
              }
              className="px-4 py-2 rounded-lg border border-[#D8D1C5] bg-[#FAF8F5] text-sm font-medium text-[#1C1917] hover:border-[#C2412D] hover:text-[#C2412D] cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C2412D]"
            >
              {isLoading && activeAction === "more-personal"
                ? "Updating..."
                : "More personal"}
            </button>
          </div>
        </div>
      ) : (
        profileSummary && (
          <div className="bg-white border border-[#E6E1D8] rounded-xl px-5 py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="min-w-0 flex-1">
              <p
                className="text-sm text-[#1C1917] sm:truncate"
                title={profileSummary}
              >
                <span className="font-semibold text-[#57534E] mr-2">
                  Profile:
                </span>
                <span>{profileSummary}</span>
              </p>
            </div>
            <button
              type="button"
              onClick={onEditProfile}
              className="self-start sm:self-auto px-4 py-1.5 rounded-lg border border-[#D8D1C5] bg-[#FAF8F5] text-sm font-medium text-[#1C1917] hover:border-[#C2412D] hover:text-[#C2412D] cursor-pointer transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C2412D]"
            >
              Edit
            </button>
          </div>
        )
      )}
    </section>
  );
}
