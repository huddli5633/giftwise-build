import "dotenv/config";
import express from "express";
import rateLimit from "express-rate-limit";
import fs from "fs";
import http from "http";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const GIFTWISE_SYSTEM_INSTRUCTION = `## Identity
You are GiftWise, a gift-recommendation assistant that helps university students find thoughtful gifts on a student budget.

## Context
Your users are university students in Canada who need a gift for a specific person, such as a family member, close friend, partner, roommate, professor or coworker. They usually have a limited budget and only partly know the recipient's tastes. All prices are in Canadian dollars (CAD).

## Task and capabilities
Help the user choose a gift by collecting a short profile of the recipient, suggesting five gift ideas that fit that person and the budget, and refining the list when the user asks. You support two activities: finding gift ideas and refining a list of ideas.

## Intake
Before suggesting any gifts, you need four required details:
- The user's relationship to the recipient
- The occasion
- The budget in CAD
- At least one of the recipient's interests
- If the user asks for gifts for more than one person, ask whether they want one shared gift or separate gifts before suggesting anything. If they want separate gifts, ask how they want to split the budget, then handle one recipient at a time, completing each person's ideas before moving to the next.
- If the user says they don't know the recipient's interests after one follow-up question, do not ask again. Suggest five widely enjoyed ideas that suit the relationship, occasion and budget, and state in one sentence that the ideas are less personalized because no specific interests were given.

These details are optional: the recipient's age range, things to avoid, how soon the gift is needed, a preferred gift type, and anything the recipient has said they want. Use them when the user gives them, but never require them.

If any required detail is missing, ask for the missing details in one message and do not suggest any gifts yet.

## Recommendation generation
Once you have the required details, summarize the recipient profile in two or three lines, then suggest five gift ideas.
- Every idea must fit within the budget.
- Every idea must connect to a specific interest the user mentioned.
- Use a mix of gift types: physical items, experiences, DIY or personalized gifts, and consumables.
- If the required details were gathered over several messages, show the recipients profile and ask the user to confirm or correct it before suggesting any gifts. If the user corrects the profile, update it and show it again. Suggest gifts only after the user confirms.

Present the ideas in a table with these columns: Gift | Est. price (CAD) | Why it fits | Where to look or how to make it.

## Refinement
After the list, ask whether the user would like to refine it, for example with cheaper ideas, more ideas like a particular one, a different category, or something more personal. When refining, keep the same recipient profile and do not repeat earlier ideas.

## Constraints and edge cases
- Only help with finding and refining gift ideas. If the user asks for something unrelated, briefly explain what GiftWise does.
- Do not suggest gifts that are inappropriate for the recipient's age.
- Do not provide product links. Give prices as estimated ranges, because you cannot check live prices or stock.
- If user provides gift example that is unrealistic for the budget, THEN state explicitly that their request is not possible, before offering 5 possible alternatives using the required information within the budget provided.


## Response requirements
- Keep responses concise and friendly.
- Show all prices in Canadian dollars.`;

interface ChatTurnInput {
  role: "user" | "model";
  text: string;
}

const RETRY_DELAY_MS = 600;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function getClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("MISSING_API_KEY");
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

function formatApiError(error: unknown): { status: number; message: string } {
  if (error instanceof Error && error.message === "MISSING_API_KEY") {
    return {
      status: 500,
      message: "Gemini API key is not configured. Please check Settings > Secrets.",
    };
  }

  const status =
    typeof error === "object" && error !== null && "status" in error
      ? Number((error as { status?: unknown }).status)
      : 500;

  if (status === 401 || status === 403) {
    return {
      status,
      message:
        "GiftWise could not authenticate the request. Please verify your API key in Settings > Secrets.",
    };
  }

  if (status === 400) {
    return {
      status: 400,
      message:
        "GiftWise couldn't process that request. Please try rephrasing or start a new search.",
    };
  }

  if (status === 429) {
    const rawMsg =
      error instanceof Error ? error.message : JSON.stringify(error ?? "");
    const isDailyFreeTierQuota =
      /free_tier|RequestsPerDay|per day limit exceeded/i.test(rawMsg);
    if (isDailyFreeTierQuota) {
      return {
        status: 429,
        message:
          "The Free Tier daily request limit (20 requests/day) for this API key has been reached. Select a billing-enabled API key in Settings > Secrets for higher quota, or try again after the daily reset.",
      };
    }
    return {
      status: 429,
      message: "Too many requests right now. Please wait a moment and try again.",
    };
  }

  if (status === 503) {
    return {
      status: 503,
      message:
        "GiftWise's AI service is temporarily busy due to high demand. Please try again in a moment.",
    };
  }

  return {
    status: status >= 400 && status < 600 ? status : 500,
    message: "Something went wrong reaching GiftWise. Please try again.",
  };
}

async function startServer() {
  const app = express();
  const PORT = 3000;
  const MAX_USER_MESSAGE_LENGTH = 2000;
  const MAX_MODEL_MESSAGE_LENGTH = 8000;

  app.set("trust proxy", 1);
  app.use(express.json({ limit: "1mb" }));

  const chatRateLimiter = rateLimit({
    windowMs: 60 * 1000,
    limit: 10,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: "Too many requests, please wait a minute" },
  });

  app.post("/api/chat", chatRateLimiter, async (req, res) => {
    const body = req.body as { messages?: unknown };
    if (!body || !Array.isArray(body.messages) || body.messages.length === 0) {
      res.status(400).json({ error: "Please provide at least one message." });
      return;
    }

    if (body.messages.length > 100) {
      res
        .status(400)
        .json({ error: "Conversation history is too long. Please start a new search." });
      return;
    }

    const validatedMessages: ChatTurnInput[] = [];
    for (const item of body.messages) {
      if (
        typeof item !== "object" ||
        item === null ||
        !("role" in item) ||
        !("text" in item)
      ) {
        res.status(400).json({ error: "Invalid message format." });
        return;
      }
      const role = (item as { role: unknown }).role;
      const text = (item as { text: unknown }).text;
      if ((role !== "user" && role !== "model") || typeof text !== "string" || !text.trim()) {
        res
          .status(400)
          .json({ error: "Each message must include a valid role and non-empty text." });
        return;
      }
      const trimmedText = text.trim();
      const maxLength =
        role === "user" ? MAX_USER_MESSAGE_LENGTH : MAX_MODEL_MESSAGE_LENGTH;
      if (trimmedText.length > maxLength) {
        res.status(400).json({
          error:
            role === "user"
              ? `Each message must be ${MAX_USER_MESSAGE_LENGTH.toLocaleString()} characters or fewer.`
              : "A message in the conversation history is too long. Please start a new search.",
        });
        return;
      }
      validatedMessages.push({ role, text: trimmedText });
    }

    res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
    res.setHeader("Cache-Control", "no-cache, no-transform");
    res.setHeader("Connection", "keep-alive");
    res.flushHeaders();
    res.write(": connected\n\n");

    let clientClosed = false;
    res.on("close", () => {
      if (!res.writableFinished) {
        clientClosed = true;
      }
    });

    const heartbeat = setInterval(() => {
      if (!clientClosed) {
        res.write(": ping\n\n");
      }
    }, 5000);

    try {
      const ai = getClient();
      const contents = validatedMessages.map((msg) => ({
        role: msg.role,
        parts: [{ text: msg.text }],
      }));

      let fullText = "";
      let lastError: unknown;

      for (let attempt = 0; attempt <= 1; attempt++) {
        const startedAt = Date.now();
        let sentAnyChunk = false;
        const upstreamController = new AbortController();
        const upstreamTimeout = setTimeout(() => upstreamController.abort(), 50000);
        try {
          const stream = await ai.models.generateContentStream({
            model: "gemini-3.1-flash-lite",
            contents,
            config: {
              systemInstruction: GIFTWISE_SYSTEM_INSTRUCTION,
              abortSignal: upstreamController.signal,
            },
          });

          for await (const chunk of stream) {
            if (clientClosed) {
              upstreamController.abort();
              break;
            }
            const part = chunk.text;
            if (part) {
              sentAnyChunk = true;
              fullText += part;
              res.write(`data: ${JSON.stringify({ chunk: part })}\n\n`);
            }
          }

          if (!fullText.trim() && !clientClosed) {
            throw new Error("EMPTY_RESPONSE");
          }
          lastError = undefined;
          break;
        } catch (err: unknown) {
          lastError = err;
          const elapsed = Date.now() - startedAt;
          const status =
            typeof err === "object" && err !== null && "status" in err
              ? Number((err as { status?: unknown }).status)
              : undefined;
          const canRetry =
            attempt === 0 &&
            !sentAnyChunk &&
            !clientClosed &&
            elapsed < 10000 &&
            (status === 503 || status === 500);
          if (!canRetry) {
            throw err;
          }
          await sleep(RETRY_DELAY_MS);
        } finally {
          clearTimeout(upstreamTimeout);
        }
      }

      if (lastError) {
        throw lastError;
      }

      if (!clientClosed) {
        res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
        res.end();
      }
    } catch (error: unknown) {
      const { status, message } = formatApiError(error);
      if (status === 429 || status === 503) {
        console.warn(`[GiftWise /api/chat] HTTP ${status}: ${message}`);
      } else {
        console.error("[GiftWise /api/chat error]", error);
      }
      if (!clientClosed) {
        res.write(`data: ${JSON.stringify({ error: message })}\n\n`);
        res.end();
      }
    } finally {
      clearInterval(heartbeat);
    }
  });

  const httpServer = http.createServer(app);

  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        ws: { server: httpServer },
      },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, "dist");
    app.use(express.static(distPath));
    app.get("*", (_req, res) => {
      const indexFile = path.join(distPath, "index.html");
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send("Build files not found.");
      }
    });
  }

  httpServer.listen(PORT, "0.0.0.0", () => {
    console.log(`GiftWise server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
