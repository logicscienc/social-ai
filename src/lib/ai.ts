import { GoogleGenAI } from "@google/genai";
import { StateGraph, Annotation, START, END } from "@langchain/langgraph";
import { findUnsupportedClaims } from "./claims";
import { z } from "zod";

export const inputSchema = z.object({
  business: z.string().min(10).max(1000),
  topic: z.string().min(3).max(200),
  audience: z.string().min(3).max(200),
  tone: z.string().min(3).max(50),
});

const outputSchema = z.object({
  caption: z.string().min(1),
  hashtags: z.array(z.string()),
  cta: z.string().min(1),
});

const State = Annotation.Root({
  input: Annotation<z.infer<typeof inputSchema>>(),
  draft: Annotation<z.infer<typeof outputSchema>>(),
  warnings: Annotation<string[]>(),
});

async function generate(state: typeof State.State) {
  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

  let res;
  for (let attempt = 1; attempt <= 4; attempt++) {
    try {
      res = await ai.models.generateContent({
        model: process.env.GEMINI_MODEL || "gemini-3.5-flash-lite",
        contents: `Write a social media post as JSON with keys "caption" (string), "hashtags" (string array) and "cta" (string).
    Use only facts given in the business details. Do not invent prices, discounts, awards, numbers or guarantees.
    Details: ${JSON.stringify(state.input)}`,
        config: { responseMimeType: "application/json" },
      });
      break;
    } catch (err) {
      const status = (err as { status?: number })?.status;
      if (status !== 503 || attempt === 4) throw err;
      await new Promise((r) => setTimeout(r, 1000 * 2 ** attempt));
    }
  }

  return { draft: outputSchema.parse(JSON.parse(res!.text ?? "{}")) };
}

async function validate(state: typeof State.State) {
  const { caption, cta, hashtags } = state.draft;
  return { warnings: findUnsupportedClaims(`${caption} ${cta} ${hashtags.join(" ")}`, state.input.business) };
}

export const contentGraph = new StateGraph(State)
  .addNode("generate", generate)
  .addNode("validate", validate)
  .addEdge(START, "generate")
  .addEdge("generate", "validate")
  .addEdge("validate", END)
  .compile();