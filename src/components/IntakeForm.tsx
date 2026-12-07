import React, { useState } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import type {
  GiftTypePreference,
  IntakeFormState,
  OccasionOption,
  RelationshipOption,
} from "../types/giftwise";

const RELATIONSHIP_OPTIONS: RelationshipOption[] = [
  "Parent",
  "Sibling",
  "Grandparent",
  "Partner",
  "Close friend",
  "Roommate",
  "Professor or mentor",
  "Coworker",
  "Other",
];

const OCCASION_OPTIONS: OccasionOption[] = [
  "Birthday",
  "Christmas or holiday",
  "Graduation",
  "Thank-you",
  "Anniversary",
  "Other",
];

const GIFT_TYPE_OPTIONS: GiftTypePreference[] = [
  "Any",
  "Physical item",
  "Experience",
  "DIY or personalized",
  "Consumable",
];

interface IntakeFormProps {
  formState: IntakeFormState;
  onChange: (next: IntakeFormState) => void;
  onSubmit: () => void;
  isLoading: boolean;
  formRef: React.RefObject<HTMLElement | null>;
}

export function buildIntakeMessage(form: IntakeFormState): string {
  const relationship =
    form.relationship === "Other"
      ? form.relationshipOther.trim()
      : form.relationship;
  const occasion =
    form.occasion === "Other" ? form.occasionOther.trim() : form.occasion;
  const budget = form.budget.trim();
  const interests = form.interests.trim();

  const parts: string[] = [
    `${occasion} gift for my ${relationship.toLowerCase()}.`,
    `Interests: ${interests}.`,
    `Budget: $${budget} CAD.`,
  ];

  if (form.ageRange.trim()) {
    parts.push(`Recipient's age range: ${form.ageRange.trim()}.`);
  }
  if (form.avoid.trim()) {
    parts.push(`Things to avoid: ${form.avoid.trim()}.`);
  }
  if (form.dateNeeded.trim()) {
    parts.push(`Date needed: ${form.dateNeeded.trim()}.`);
  }
  if (form.preferredGiftType && form.preferredGiftType !== "Any") {
    parts.push(`Preferred gift type: ${form.preferredGiftType}.`);
  }
  if (form.askedFor.trim()) {
    parts.push(`Something they have asked for: ${form.askedFor.trim()}.`);
  }

  return parts.join(" ");
}

export function isIntakeValid(form: IntakeFormState): boolean {
  const hasRelationship =
    form.relationship !== "" &&
    (form.relationship !== "Other" || form.relationshipOther.trim().length > 0);
  const hasOccasion =
    form.occasion !== "" &&
    (form.occasion !== "Other" || form.occasionOther.trim().length > 0);
  const numericBudget = Number(form.budget);
  const hasBudget = form.budget.trim().length > 0 && Number.isFinite(numericBudget) && numericBudget > 0;
  const hasInterests = form.interests.trim().length > 0;

  return hasRelationship && hasOccasion && hasBudget && hasInterests;
}

export function IntakeForm({
  formState,
  onChange,
  onSubmit,
  isLoading,
  formRef,
}: IntakeFormProps) {
  const [showOptional, setShowOptional] = useState(false);

  const canSubmit = isIntakeValid(formState) && !isLoading;

  const updateField = <K extends keyof IntakeFormState>(
    key: K,
    value: IntakeFormState[K]
  ) => {
    onChange({ ...formState, [key]: value });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;
    onSubmit();
  };

  const inputClassName =
    "w-full rounded-lg border border-[#D8D1C5] bg-white px-3.5 py-2.5 text-[15px] text-[#1C1917] placeholder:text-[#8A8178] focus:border-[#C2412D] focus:outline-none focus:ring-2 focus:ring-[#C2412D]/20 transition-colors";
  const labelClassName = "block text-sm font-medium text-[#292524] mb-1.5";

  return (
    <section
      ref={formRef}
      id="intake-form"
      aria-labelledby="intake-heading"
      className="bg-white border border-[#E6E1D8] rounded-xl p-6 sm:p-8"
    >
      <div className="mb-6">
        <h2
          id="intake-heading"
          className="font-display text-2xl font-medium text-[#1C1917] tracking-tight"
        >
          Who are you shopping for?
        </h2>
        <p className="mt-1 text-sm text-[#57534E]">
          Share four quick details to get five tailored gift ideas in CAD.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <div>
            <label htmlFor="relationship" className={labelClassName}>
              Relationship
            </label>
            <select
              id="relationship"
              value={formState.relationship}
              onChange={(e) =>
                updateField(
                  "relationship",
                  e.target.value as IntakeFormState["relationship"]
                )
              }
              className={inputClassName}
              required
            >
              <option value="" disabled>
                Select relationship
              </option>
              {RELATIONSHIP_OPTIONS.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>

            {formState.relationship === "Other" && (
              <div className="mt-2.5">
                <label htmlFor="relationship-other" className="sr-only">
                  Specify relationship
                </label>
                <input
                  id="relationship-other"
                  type="text"
                  value={formState.relationshipOther}
                  onChange={(e) =>
                    updateField("relationshipOther", e.target.value)
                  }
                  placeholder="e.g., lab partner, cousin, neighbour"
                  className={inputClassName}
                  required
                />
              </div>
            )}
          </div>

          <div>
            <label htmlFor="occasion" className={labelClassName}>
              Occasion
            </label>
            <select
              id="occasion"
              value={formState.occasion}
              onChange={(e) =>
                updateField(
                  "occasion",
                  e.target.value as IntakeFormState["occasion"]
                )
              }
              className={inputClassName}
              required
            >
              <option value="" disabled>
                Select occasion
              </option>
              {OCCASION_OPTIONS.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>

            {formState.occasion === "Other" && (
              <div className="mt-2.5">
                <label htmlFor="occasion-other" className="sr-only">
                  Specify occasion
                </label>
                <input
                  id="occasion-other"
                  type="text"
                  value={formState.occasionOther}
                  onChange={(e) => updateField("occasionOther", e.target.value)}
                  placeholder="e.g., housewarming, end of semester"
                  className={inputClassName}
                  required
                />
              </div>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
          <div>
            <label htmlFor="budget" className={labelClassName}>
              Budget (CAD)
            </label>
            <div className="relative">
              <span
                aria-hidden="true"
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-medium text-[#78716C]"
              >
                $
              </span>
              <input
                id="budget"
                type="number"
                min="1"
                step="any"
                inputMode="decimal"
                value={formState.budget}
                onChange={(e) => updateField("budget", e.target.value)}
                placeholder="40"
                className={`${inputClassName} pl-7 pr-14 tabular-nums`}
                required
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-medium text-[#78716C]"
              >
                CAD
              </span>
            </div>
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="interests" className={labelClassName}>
              Interests
            </label>
            <input
              id="interests"
              type="text"
              value={formState.interests}
              onChange={(e) => updateField("interests", e.target.value)}
              placeholder="e.g., gardening, mystery novels"
              className={inputClassName}
              required
            />
          </div>
        </div>

        <div className="pt-1 border-t border-[#EFECE6]">
          <button
            type="button"
            onClick={() => setShowOptional((prev) => !prev)}
            aria-expanded={showOptional}
            aria-controls="optional-details-panel"
            className="inline-flex items-center gap-2 py-2 text-sm font-medium text-[#44403C] hover:text-[#1C1917] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C2412D] rounded-md"
          >
            <span>More details (optional)</span>
            {showOptional ? (
              <ChevronUp className="w-4 h-4" aria-hidden="true" />
            ) : (
              <ChevronDown className="w-4 h-4" aria-hidden="true" />
            )}
          </button>

          {showOptional && (
            <div
              id="optional-details-panel"
              className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-5"
            >
              <div>
                <label htmlFor="age-range" className={labelClassName}>
                  Recipient's age range
                </label>
                <input
                  id="age-range"
                  type="text"
                  value={formState.ageRange}
                  onChange={(e) => updateField("ageRange", e.target.value)}
                  placeholder="e.g., early 20s, mid-50s"
                  className={inputClassName}
                />
              </div>

              <div>
                <label htmlFor="date-needed" className={labelClassName}>
                  Date needed
                </label>
                <input
                  id="date-needed"
                  type="text"
                  value={formState.dateNeeded}
                  onChange={(e) => updateField("dateNeeded", e.target.value)}
                  placeholder="e.g., this Friday, Dec 20"
                  className={inputClassName}
                />
              </div>

              <div>
                <label htmlFor="preferred-type" className={labelClassName}>
                  Preferred gift type
                </label>
                <select
                  id="preferred-type"
                  value={formState.preferredGiftType}
                  onChange={(e) =>
                    updateField(
                      "preferredGiftType",
                      e.target.value as GiftTypePreference
                    )
                  }
                  className={inputClassName}
                >
                  {GIFT_TYPE_OPTIONS.map((typeOption) => (
                    <option key={typeOption} value={typeOption}>
                      {typeOption}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="asked-for" className={labelClassName}>
                  Something they have asked for
                </label>
                <input
                  id="asked-for"
                  type="text"
                  value={formState.askedFor}
                  onChange={(e) => updateField("askedFor", e.target.value)}
                  placeholder="e.g., a warm scarf or pour-over kettle"
                  className={inputClassName}
                />
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="things-to-avoid" className={labelClassName}>
                  Things to avoid (including items they already own)
                </label>
                <input
                  id="things-to-avoid"
                  type="text"
                  value={formState.avoid}
                  onChange={(e) => updateField("avoid", e.target.value)}
                  placeholder="e.g., scented candles, already has a French press"
                  className={inputClassName}
                />
              </div>
            </div>
          )}
        </div>

        <div className="pt-2 flex items-center justify-end">
          <button
            type="submit"
            disabled={!canSubmit}
            className="w-full sm:w-auto px-6 py-3 rounded-lg text-sm font-semibold text-white bg-[#C2412D] hover:bg-[#A83523] disabled:bg-[#E6E1D8] disabled:text-[#78716C] disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#C2412D]"
          >
            {isLoading ? "Finding gifts..." : "Find gifts"}
          </button>
        </div>
      </form>
    </section>
  );
}
