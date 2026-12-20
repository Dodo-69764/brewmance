import "server-only";
import { z } from "zod";
import { askJson } from "./llm";

/** Bump when the prompt below changes, so every note is retold. */
export const INTRO_VERSION = "i1";

// Placeholder wording, like the vibe prompt. The team can change it freely.
const PROMPT = `You write the little "ticket notes" Brewmance hands to someone's coffee date once they're matched, so the two have something to talk about.
You get what one person wrote about up to three topics: a film, a topic they care about, and an opinion they'd happily defend.
For each topic, write one note for their match, under 160 characters, in a light, playful, coffee-and-trains voice.

Rules:
- Say it in your own words. Never copy more than four words in a row from them, except the name of a film, book, show, song, food or place, which you keep exactly.
- Keep their meaning. Don't add facts, examples, opinions or feelings they didn't give, and don't exaggerate. If they wrote only a few words, the note can be short too.
- Talk about them as "your match" or "they". No names.
- Warm, never mocking. Tease the opinion a little, never the person.
- For a serious or political topic, say plainly and neutrally what they care about. No joke, and no side beyond what they wrote.
- Leave out contact details, social media handles, links, and anything rude, sexual or hateful. If a whole answer is like that, write "They'd rather tell you this one in person."
- Write plain English with everyday words and no dashes joining clauses.
Return only JSON: {"notes": [{"topic": string, "text": string}]}, one note for each topic you were given, in the same order, using its "topic" id.`;

const notes = z.object({ notes: z.array(z.object({ topic: z.string(), text: z.string().trim().min(5).max(220) })) });
export type Note = { topic: string; text: string };

/** Retells the topics for the person's match. Null if no AI model could answer: we never invent one. */
export async function retellTopics(topics: { topic: string; question: string; answer: string }[]): Promise<Note[] | null> {
  const made = await askJson(notes, PROMPT, topics);
  const list = made?.data.notes;
  if (!list || list.length !== topics.length || list.some((n, i) => n.topic !== topics[i].topic)) return null;
  return list.map(({ topic, text }) => ({ topic, text }));
}
