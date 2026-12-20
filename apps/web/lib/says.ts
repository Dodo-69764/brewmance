import type { Question } from "./answers";

/** What the Guard says. Placeholder jokes: add as many lines as you like, each person sees a random one. */
const LINES: Record<string, string[]> = {
  briefcase: ["Pack light, or pack everything. Both tell me something.", "I only travel with a lid.", "Nobody ever regrets snacks.", "I won't judge. I will notice.", "Pack for who you are, not who you follow.", "Trains leave. Cases open. Let's go."],
  scene: ["No wrong answers. Some funnier ones.", "I'd have panicked and spilled.", "Interesting…", "Quick, the stationmaster is watching.", "I know what I'd grab. A saucer.", "Oh, this one splits a carriage.", "Think less. Grab more.", "Go on, surprise me."],
  tabs: ["Go on, I can keep a secret.", "The longer the rant, the better the date.", "I've heard worse on the 7:15.", "Say it like nobody's marking it.", "Short is fine. Boring isn't.", "I'm all handle. I mean ears."],
  phone: ["Mine's on silent. It's a coffee thing.", "Don't be polite. Be honest.", "Thumbs ready?", "Nobody sees this. Well, I do.", "If you'd ignore it, ignore it."],
  battery: ["Mine runs on caffeine.", "Hold it like a first sip.", "Small batteries make great dates.", "No prizes for a full one."],
  coins: ["Spend like nobody's counting. I am, though.", "An empty jar is an answer too.", "You can't buy love. Good thing these aren't real.", "I put all mine on the chai."],
  plant: ["No rush. Good coffee takes years.", "Every harvest started as one bean.", "I don't judge. I'm a houseplant person.", "Short and sweet counts too."],
  pick_one: ["Ooh, good choices.", "I'd hold the umbrella.", "Pick the one you'd brag about.", "Say yes to the one you'd cancel plans for.", "First thought. No cheating."],
};

/** And what he makes of the last thing they packed or the last jar they chose. */
const REACTIONS: Record<string, string> = {
  umbrella: "Prepared. Or pessimistic. Let's see.", notebook: "A list person. I knew it.", camera: "Get my good side. It's the handle.", chai_flask: "Chai? In front of me?", novel: "Please don't tell me the ending.",
  speaker: "So the whole carriage hears it. Bold.", first_aid: "You're the one everyone calls, aren't you?", cards: "I'm not playing you for money.", sketchbook: "Draw me. With wings.", powerbank: "A hero at 2%.",
  snacks: "We're going to get along.", map: "You do know phones have those?", journal: "Am I in it?", football: "Mind the cup!", headphones: "Message received. No small talk.",
  perfume: "Smelling that good on a train? Show-off.", laptop: "Tell me you won't work.", plant: "Does it have a name? It has a name.", tea_set: "I'll pretend I didn't see that.", swiss_knife: "And you've used the tiny scissors once.",
  sunglasses: "For the sun, or for the mystery?", torch: "Somebody's told ghost stories before.", cricket_bat: "Every platform is a pitch to you.", candle: "Romantic. Or planning for a power cut.", compass: "You'd still ask for directions.",
  chocolate: "For sharing? …For sharing, right?", postcards: "You write back. I can tell.", dice: "You let luck pick the restaurant.", alarm_clock: "On holiday? Really?", guitar: "Please know more than one song.",
  words: "Say it again. Slower.", surprise: "Someone who shows up. Yes.", acts: "Romance is a clean kitchen.", gifts: "So you want a listener.", time: "Phones away? Brave. I love it.",
  touch: "Careful, I'm hot.", adventure: "Window seat's mine.", family: "Meeting the cousins already?", goals: "I'll bring the banner.", space: "Two cups. Two tables. Still in love.",
  binoculars: "Birds, or neighbours?", pillow: "You take sleep seriously. Respect.",
};

/** The same cards always get the same line, so it doesn't change while someone is answering. */
const lineFor = (kind: string, hand: string) => {
  const lines = LINES[kind];
  if (!lines) return undefined;
  let n = 7;
  for (const c of hand) n = (n * 31 + c.charCodeAt(0)) % 9973;
  return lines[n % lines.length];
};

export function guardSays(q: Question, hand: string[], { scene, last }: { scene?: string; last?: string }) {
  if (scene) return lineFor("scene", scene);
  return (last && REACTIONS[last]) || lineFor(q.kind, hand.join());
}
