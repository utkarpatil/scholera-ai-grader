import "dotenv/config";
import { google } from "@ai-sdk/google";
import { openai } from "@ai-sdk/openai";
import { anthropic } from "@ai-sdk/anthropic";
import { wrapLanguageModel, type LanguageModel, type LanguageModelMiddleware } from "ai";
import { usageLog } from "./usage";

// Sits between our code and the model. Every call goes through it,
// so we can time it and read how many tokens it used.
const trackUsage: LanguageModelMiddleware = {
  specificationVersion: "v4",
  wrapGenerate: async ({ doGenerate }) => {
    const start = performance.now();
    const result = await doGenerate();
    usageLog.push({
      inputTokens: result.usage.inputTokens.total ?? 0,
      outputTokens: result.usage.outputTokens.total ?? 0,
      reasoningTokens: result.usage.outputTokens.reasoning ?? 0,
      ms: performance.now() - start,
    });
    return result;
  },
};

// MODEL looks like "google:gemini-3.5-flash-lite". Change it in .env.
export function getModel(): LanguageModel {
  const spec = process.env.MODEL ?? "google:gemini-3.5-flash-lite";
  const [provider, ...rest] = spec.split(":");
  const id = rest.join(":");
  if (!id) throw new Error(`MODEL should look like provider:model-id, got "${spec}"`);

  const track = (model: Parameters<typeof wrapLanguageModel>[0]["model"]) =>
    wrapLanguageModel({ model, middleware: trackUsage });

  switch (provider) {
    case "google":
      return track(google(id));
    case "openai":
      return track(openai(id));
    case "anthropic":
      return track(anthropic(id));
    default:
      throw new Error(`Unknown provider "${provider}". Use google, openai, or anthropic, or add your own.`);
  }
}