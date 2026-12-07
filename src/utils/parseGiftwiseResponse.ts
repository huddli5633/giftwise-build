import type { GiftIdeaCard, ParsedGiftwiseReply } from "../types/giftwise";

function cleanCellText(raw: string): string {
  return raw
    .replace(/\\([*_`\\|])/g, "$1")
    .replace(/\*\*(.*?)\*\*/g, "$1")
    .replace(/__(.*?)__/g, "$1")
    .replace(/\*(.*?)\*/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/[*_]/g, "")
    .replace(/^\s*[-•]\s+/, "")
    .replace(/\s+/g, " ")
    .trim();
}

function splitMarkdownRow(line: string): string[] {
  let working = line.trim();
  if (working.startsWith("|")) {
    working = working.slice(1);
  }
  if (working.endsWith("|") && !working.endsWith("\\|")) {
    working = working.slice(0, -1);
  }

  const cells: string[] = [];
  let current = "";
  for (let i = 0; i < working.length; i++) {
    const ch = working[i];
    if (ch === "\\" && i + 1 < working.length && working[i + 1] === "|") {
      current += "|";
      i++;
    } else if (ch === "|") {
      cells.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  cells.push(current.trim());
  return cells;
}

function isSeparatorRow(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed.includes("-") || !trimmed.includes("|")) {
    return false;
  }
  const cells = splitMarkdownRow(trimmed);
  if (cells.length < 3) {
    return false;
  }
  return cells.every((cell) => /^:?-{2,}:?$/.test(cell.trim()));
}

function extractGiftAndCategory(rawGiftCell: string): {
  giftName: string;
  category: string;
} {
  const cleaned = cleanCellText(rawGiftCell);
  const bracketMatch = cleaned.match(
    /^(.*?)\s*(?:\(([^()]+)\)|\[([^\[\]]+)\])\s*[.,;]?$/
  );
  if (bracketMatch) {
    const giftName = bracketMatch[1].replace(/[-–—:]\s*$/, "").trim();
    const category = cleanCellText(bracketMatch[2] || bracketMatch[3] || "");
    if (giftName) {
      return { giftName, category };
    }
  }
  return { giftName: cleaned, category: "" };
}

function extractProfileSummary(text: string): string | null {
  if (!text.trim()) return null;
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const profileHeadingIdx = lines.findIndex((line) =>
    /^(?:#{1,4}\s*)?(?:\*\*|__)?(?:recipient\s+profile|profile\s+summary|here(?:'s| is)\s+(?:the\s+)?recipient\s+profile)(?:\*\*|__)?:?/i.test(
      line
    )
  );

  if (profileHeadingIdx !== -1) {
    const headerLine = lines[profileHeadingIdx];
    const afterColon = cleanCellText(
      headerLine.replace(
        /^(?:#{1,4}\s*)?(?:\*\*|__)?(?:recipient\s+profile|profile\s+summary|here(?:'s| is)\s+(?:the\s+)?recipient\s+profile)(?:\*\*|__)?:?\s*/i,
        ""
      )
    );

    const collected: string[] = [];
    if (afterColon) {
      collected.push(afterColon);
    }

    for (
      let i = profileHeadingIdx + 1;
      i < Math.min(lines.length, profileHeadingIdx + 6);
      i++
    ) {
      const next = lines[i];
      if (
        /^(?:#{1,4}\s*)?(?:\*\*|__)?(?:gift\s+ideas|here\s+are|please\s+confirm|does\s+this|would\s+you)/i.test(
          next
        ) ||
        next.includes("|")
      ) {
        break;
      }
      const cleanedLine = cleanCellText(next);
      if (cleanedLine) {
        collected.push(cleanedLine);
      }
    }

    if (collected.length > 0) {
      return collected.join(" · ");
    }
  }

  return null;
}

export function parseGiftwiseResponse(rawText: string): ParsedGiftwiseReply {
  const lines = rawText.split(/\r?\n/);

  let headerIdx = -1;
  let separatorIdx = -1;
  let tableEndIdx = -1;

  for (let i = 0; i < lines.length - 1; i++) {
    const current = lines[i].trim();
    const next = lines[i + 1].trim();
    if (current.includes("|") && isSeparatorRow(next)) {
      const headerCells = splitMarkdownRow(current);
      if (headerCells.length >= 4) {
        headerIdx = i;
        separatorIdx = i + 1;
        let end = i + 2;
        while (end < lines.length && lines[end].trim().includes("|") && !isSeparatorRow(lines[end])) {
          const rowCells = splitMarkdownRow(lines[end]);
          if (rowCells.length < 3) break;
          end++;
        }
        tableEndIdx = end;
        break;
      }
    }
  }

  if (headerIdx === -1 || separatorIdx === -1) {
    return {
      rawText,
      hasTable: false,
      cards: [],
      notesAboveCards: rawText.trim(),
      profileSummary: extractProfileSummary(rawText),
    };
  }

  const headerCells = splitMarkdownRow(lines[headerIdx]).map((h) => cleanCellText(h).toLowerCase());
  const giftCol = headerCells.findIndex((h) => h.includes("gift"));
  const priceCol = headerCells.findIndex((h) => h.includes("price") || h.includes("cad"));
  const whyCol = headerCells.findIndex((h) => h.includes("why"));
  const whereCol = headerCells.findIndex(
    (h) => h.includes("where") || h.includes("how to make") || h.includes("look")
  );

  const gIdx = giftCol >= 0 ? giftCol : 0;
  const pIdx = priceCol >= 0 ? priceCol : 1;
  const wIdx = whyCol >= 0 ? whyCol : 2;
  const lIdx = whereCol >= 0 ? whereCol : 3;

  const cards: GiftIdeaCard[] = [];
  for (let r = separatorIdx + 1; r < tableEndIdx; r++) {
    const rowCells = splitMarkdownRow(lines[r]);
    if (rowCells.length < 2) continue;

    const { giftName, category } = extractGiftAndCategory(rowCells[gIdx] ?? "");
    const priceRange = cleanCellText(rowCells[pIdx] ?? "");
    const whyItFits = cleanCellText(rowCells[wIdx] ?? "");
    const whereToLook = cleanCellText(rowCells[lIdx] ?? "");

    if (!giftName) continue;

    cards.push({
      id: `gift-${r}-${giftName.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
      giftName,
      category,
      priceRange,
      whyItFits,
      whereToLook,
    });
  }

  if (cards.length === 0) {
    return {
      rawText,
      hasTable: false,
      cards: [],
      notesAboveCards: rawText.trim(),
      profileSummary: extractProfileSummary(rawText),
    };
  }

  const preText = lines.slice(0, headerIdx).join("\n").trim();
  const postText = lines.slice(tableEndIdx).join("\n").trim();
  const notesAboveCards = [preText, postText].filter(Boolean).join("\n\n");
  const profileSummary = extractProfileSummary(preText);

  return {
    rawText,
    hasTable: true,
    cards,
    notesAboveCards,
    profileSummary,
  };
}
