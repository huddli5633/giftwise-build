export type RelationshipOption =
  | "Parent"
  | "Sibling"
  | "Grandparent"
  | "Partner"
  | "Close friend"
  | "Roommate"
  | "Professor or mentor"
  | "Coworker"
  | "Other";

export type OccasionOption =
  | "Birthday"
  | "Christmas or holiday"
  | "Graduation"
  | "Thank-you"
  | "Anniversary"
  | "Other";

export type GiftTypePreference =
  | "Any"
  | "Physical item"
  | "Experience"
  | "DIY or personalized"
  | "Consumable";

export interface IntakeFormState {
  relationship: RelationshipOption | "";
  relationshipOther: string;
  occasion: OccasionOption | "";
  occasionOther: string;
  budget: string;
  interests: string;
  ageRange: string;
  avoid: string;
  dateNeeded: string;
  preferredGiftType: GiftTypePreference;
  askedFor: string;
}

export interface GiftIdeaCard {
  id: string;
  giftName: string;
  category: string;
  priceRange: string;
  whyItFits: string;
  whereToLook: string;
}

export interface ParsedGiftwiseReply {
  rawText: string;
  hasTable: boolean;
  cards: GiftIdeaCard[];
  notesAboveCards: string;
  profileSummary: string | null;
}

export interface ConversationMessage {
  id: string;
  role: "user" | "model";
  text: string;
  parsed?: ParsedGiftwiseReply;
}
