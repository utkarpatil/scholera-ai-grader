import "dotenv/config";
import { google } from "@ai-sdk/google";
import { openai } from "@ai-sdk/openai";
import { anthropic } from "@ai-sdk/anthropic";
import type { LanguageModel } from "ai";

// MODEL looks like "google:gemini-2.5-flash-lite". Change it in .env.
export function getModel(): LanguageModel {
  const spec = process.env.MODEL ?? "google:gemini-2.5-flash-lite";
  const [provider, ...rest] = spec.split(":");
  const id = rest.join(":");
  if (!id) throw new Error(`MODEL should look like provider:model-id, got "${spec}"`);

  switch (provider) {
    case "google":
      return google(id);
    case "openai":
      return openai(id);
    case "anthropic":
      return anthropic(id);
    default:
      throw new Error(`Unknown provider "${provider}". Use google, openai, or anthropic, or add your own.`);
  }
}
