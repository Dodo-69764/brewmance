// Illustrated demo avatars in The Line style, drawn from a small spec so 150+ people don't need 300 image files.
// Same look as the hand-made ones: flat colours, espresso outlines, two bubbles, a cup. Not based on anyone real.
const INK = "#2b1710";
const SKIN = ["#f1c9a5", "#e8b48c", "#d79c72", "#c08359", "#a86b45", "#8a5434"];
const HAIR = ["#2b1710", "#3b2116", "#4a2a1a", "#6b3b22", "#1d1d1d"];
const BG = ["#cfe6dd", "#d5e0db", "#fbd9b0", "#fbd0d0", "#e7efe9", "#f6e3c8"];
const SHIRT = ["#ffffff", "#c81e28", "#0a6b57", "#57463d", "#c98b4b", "#7b8f86", "#8a4b22", "#2b4a6b", "#e0a3a3", "#f3f7f5"];
const SCARF = ["#c98b4b", "#0a6b57", "#c81e28", "#57463d", "#e0a3a3", "#2b4a6b", "#7b8f86"];

/** A small, stable number from a string, so the same slug always draws the same face. */
export function hash(s) {
  let h = 2166136261;
  for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return h >>> 0;
}
const pick = (arr, n) => arr[n % arr.length];

/** gender, hair style, colours and extras, from a seed. Twins pass their parent's seed and a different shirt. */
export function avatarSpec(seed, gender, religion) {
  const h = hash(seed);
  const styles = gender === "female"
    ? (religion === "islam" ? ["hijab", "hijab", "long", "bun", "dupatta", "bob"] : religion === "sikhism" ? ["long", "bun", "dupatta"] : ["long", "bun", "bob", "dupatta", "curly"])
    : (religion === "sikhism" ? ["turban"] : ["crop", "side", "curly", "quiff", "crop"]);
  return {
    gender,
    hair: pick(styles, h >>> 3),
    skin: pick(SKIN, h >>> 7),
    hairColour: pick(HAIR, h >>> 11),
    bg: pick(BG, h >>> 13),
    shirt: pick(SHIRT, h >>> 17),
    scarf: pick(SCARF, h >>> 19),
    glasses: (h >>> 21) % 4 === 0,
    beard: gender === "male" && ((h >>> 23) % 3 === 0 || religion === "sikhism"),
    cupSide: (h >>> 25) % 2 ? "right" : "left",
  };
}

export function avatarSvg(s) {
  const o = `stroke="${INK}" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"`;
  const back = {
    long: `<path d="M98 175 C92 110 120 82 160 82 C200 82 228 110 222 175 L230 300 L90 300 Z" fill="${s.hairColour}" ${o}/>`,
    dupatta: `<path d="M92 190 C88 105 120 78 160 78 C200 78 232 105 228 190 L240 330 L80 330 Z" fill="${s.scarf}" ${o}/>`,
    hijab: `<path d="M96 200 C88 110 120 76 160 76 C200 76 232 110 224 200 L236 300 L84 300 Z" fill="${s.scarf}" ${o}/>`,
    bun: `<circle cx="160" cy="78" r="26" fill="${s.hairColour}" ${o}/>`,
    bob: `<path d="M100 170 C94 112 124 90 160 90 C196 90 226 112 220 170 L224 250 C200 262 120 262 96 250 Z" fill="${s.hairColour}" ${o}/>`,
    curly: s.gender === "female" ? `<path d="M100 200 C80 150 100 92 160 90 C220 92 240 150 220 200 Z" fill="${s.hairColour}" ${o}/>` : "",
  }[s.hair] ?? "";
  const shirt = `<path d="M60 400 C62 330 100 300 160 300 C220 300 258 330 260 400 Z" fill="${s.shirt}" ${o}/>`;
  const neck = `<path d="M142 250 L142 300 C150 308 170 308 178 300 L178 250 Z" fill="${s.skin}" ${o}/>`;
  const head = `<ellipse cx="160" cy="185" rx="50" ry="62" fill="${s.skin}" ${o}/>`;
  const front = {
    long: `<path d="M110 160 C112 118 140 102 162 104 C184 104 206 120 210 160 C190 140 150 132 110 160 Z" fill="${s.hairColour}" ${o}/>`,
    bob: `<path d="M104 200 C96 130 126 108 160 108 C194 108 224 130 216 200 C206 160 196 140 160 136 C124 140 114 160 104 200 Z" fill="${s.hairColour}" ${o}/>`,
    bun: `<path d="M110 165 C110 120 138 104 160 104 C182 104 210 120 210 165 C190 140 130 140 110 165 Z" fill="${s.hairColour}" ${o}/>`,
    curly: `<path d="M106 168 C96 120 130 100 160 100 C190 100 224 120 214 168 C204 150 196 146 186 150 C178 136 166 134 160 142 C150 132 138 138 132 150 C122 144 112 152 106 168 Z" fill="${s.hairColour}" ${o}/>`,
    hijab: `<path d="M106 200 C100 130 128 104 160 104 C192 104 220 130 214 200 C214 150 196 126 160 126 C124 126 106 150 106 200 Z" fill="${s.scarf}" ${o}/>`,
    dupatta: `<path d="M112 160 C116 122 140 108 160 108 C180 108 204 122 208 160 C188 146 132 146 112 160 Z" fill="${s.hairColour}" ${o}/>`,
    crop: `<path d="M110 168 C106 118 132 100 160 100 C188 100 214 118 210 168 C200 140 180 134 160 134 C140 134 120 140 110 168 Z" fill="${s.hairColour}" ${o}/>`,
    side: `<path d="M110 172 C104 118 134 98 164 100 C196 102 216 124 210 170 C204 146 190 132 150 130 C140 140 124 150 110 172 Z" fill="${s.hairColour}" ${o}/>`,
    quiff: `<path d="M110 168 C108 120 128 96 150 92 C176 86 214 104 210 168 C200 146 186 136 160 136 C140 136 120 144 110 168 Z" fill="${s.hairColour}" ${o}/>`,
    turban: `<path d="M104 160 C100 104 132 82 162 82 C196 82 222 106 216 160 C196 140 126 140 104 160 Z" fill="${s.scarf}" ${o}/><path d="M118 140 C140 110 182 106 206 132" fill="none" ${o}/>`,
  }[s.hair] ?? "";
  const beard = s.beard
    ? `<path d="M112 196 C114 238 136 252 160 252 C184 252 206 238 208 196 C196 220 182 226 160 226 C138 226 124 220 112 196 Z" fill="${s.hairColour}" ${o}/>`
    : "";
  const eyes = s.glasses
    ? `<circle cx="140" cy="186" r="13" fill="none" ${o}/><circle cx="180" cy="186" r="13" fill="none" ${o}/><path d="M153 186 L167 186" ${o}/><circle cx="140" cy="186" r="4" fill="${INK}"/><circle cx="180" cy="186" r="4" fill="${INK}"/>`
    : `<circle cx="140" cy="186" r="5" fill="${INK}"/><circle cx="180" cy="186" r="5" fill="${INK}"/>`;
  const face = `${eyes}<circle cx="128" cy="210" r="9" fill="#f4a3a8" opacity="0.8"/><circle cx="192" cy="210" r="9" fill="#f4a3a8" opacity="0.8"/><path d="M148 214 C154 222 166 222 172 214" fill="none" ${o}/>`;
  const x = s.cupSide === "right" ? 222 : 62;
  const cup = `<g transform="translate(${x} 318)"><path d="M0 0 L40 0 L36 40 C35 44 5 44 4 40 Z" fill="#ffffff" ${o}/><path d="M2 12 L38 12" stroke="#c98b4b" stroke-width="6"/><path d="M40 10 C54 10 54 28 38 28" fill="none" ${o}/><path d="M12 -10 C8 -18 16 -22 12 -30 M26 -10 C22 -18 30 -22 26 -30" fill="none" ${o}/></g>`;
  const bubbles = `<circle cx="48" cy="58" r="20" fill="none" stroke="#ffffff" stroke-width="3"/><circle cx="276" cy="78" r="12" fill="none" stroke="#ffffff" stroke-width="3"/><circle cx="44" cy="310" r="15" fill="none" stroke="#ffffff" stroke-width="3"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 400" width="320" height="400"><rect width="320" height="400" fill="${s.bg}"/>${bubbles}${back}${shirt}${neck}${head}${beard}${front}${face}${cup}</svg>`;
}
