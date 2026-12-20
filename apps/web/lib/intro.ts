import "server-only";
import { z } from "zod";
import { askJson } from "./llm";

/** Bump when the prompt below changes, so every note is retold. */
export const INTRO_VERSION = "i2";

/** The political topic never reaches an AI model (CLAUDE.md rule 8). Their match gets this fixed note instead, and asks in person. */
export const POLITICAL = "political";
export const POLITICAL_NOTE = "There's a cause they care about. Ask them about it, if you're both up for it.";

// Placeholder wording, like the vibe prompt. The team can change it freely.
const PROMPT = `You write the little "ticket notes" Brewmance hands to someone's coffee date once they're matched, so the two have something to talk about.
You get what one person wrote about one or two topics: a film, and an opinion they'd happily defend.
For each topic, write one note for their match, under 160 characters, in a light, playful, coffee-and-trains voice.

Rules:
- Say it in your own words. Never copy more than four words in a row from them, except the name of a film, book, show, song, food or place, which you keep exactly.
- Keep their meaning. Don't add facts, examples, opinions or feelings they didn't give, and don't exaggerate. If they wrote only a few words, the note can be short too.
- Talk about them as "your match" or "they". No names.
- Warm, never mocking. Tease the opinion a little, never the person.
- If a topic turns serious or political, don't retell it: write "They'd rather tell you this one in person."
- Leave out contact details, social media handles, links, and anything rude, sexual or hateful. If a whole answer is like that, write "They'd rather tell you this one in person."
- Write plain English with everyday words and no dashes joining clauses.
Return only JSON: {"notes": [{"topic": string, "text": string}]}, one note for each topic you were given, in the same order, using its "topic" id.`;

const notes = z.object({ notes: z.array(z.object({ topic: z.string(), text: z.string().trim().min(5).max(220) })) });
export type Note = { topic: string; text: string };

/** Retells the topics for the person's match. Null if no AI model could answer: we never invent one.
 *  The political topic is never sent: it gets POLITICAL_NOTE, in its place in the list. */
export async function retellTopics(topics: { topic: string; question: string; answer: string }[]): Promise<Note[] | null> {
  const sent = topics.filter((t) => t.topic !== POLITICAL);
  let told: Note[] = [];
  if (sent.length) {
    const made = await askJson(notes, PROMPT, sent);
    const list = made?.data.notes;
    if (!list || list.length !== sent.length || list.some((n, i) => n.topic !== sent[i].topic)) return null;
    told = list.map(({ topic, text }) => ({ topic, text }));
  }
  return topics.map((t) => (t.topic === POLITICAL ? { topic: t.topic, text: POLITICAL_NOTE } : told.find((n) => n.topic === t.topic)!));
}
