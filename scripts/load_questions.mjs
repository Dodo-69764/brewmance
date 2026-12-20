// Loads supabase/questions/*.txt into question_bank. Edit a line there, then run this.
// Usage (from apps/web): node --env-file=.env.local ../../scripts/load_questions.mjs [--apply]
// Without --apply it only checks the files.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const dir = fileURLToPath(new URL("../supabase/questions/", import.meta.url));
/** The id comes from the words, so adding or moving lines never changes what an old answer means. */
const id = (text) => createHash("sha1").update(text).digest("hex").slice(0, 8);

function sections(file) {
  const out = { "": [] };
  let now = "";
  for (const raw of readFileSync(join(dir, file), "utf8").split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const head = line.match(/^\[(.+)\]$/);
    if (head) out[(now = head[1])] = [];
    else out[now].push(line);
  }
  for (const [name, lines] of Object.entries(out)) {
    const seen = new Set();
    for (const l of lines) {
      assert.ok(!seen.has(l.toLowerCase()), `${file} [${name}] repeats: ${l}`);
      seen.add(l.toLowerCase());
    }
  }
  return out;
}

const asks = sections("asks.txt");
const items = sections("items.txt")[""].map((l) => l.split("|").map((x) => x.trim())).map(([key, label]) => ({ id: key, label }));
const scenes = sections("scenes.txt")[""].map((text) => ({ id: id(text), text }));
// "[warmth]": the trait every card under it tests. Each person gets one card from each of six traits.
const flags = Object.entries(sections("flags.txt")).flatMap(([trait, lines]) => lines.map((label) => ({ id: id(label), label, trait }))).filter((f) => f.trait);
const traits = Object.groupBy(flags, (f) => f.trait);
// "[E/I]": opening counts for E, anything else for I. N/S and S/N are two halves of one pair.
const notes = Object.entries(sections("phone.txt")).flatMap(([name, lines]) =>
  lines.map((line) => {
    const [from, text, yes, no, extra] = line.split("|").map((x) => x.trim());
    const [open, other] = name.split("/");
    assert.ok(from && text && !extra && !yes === !no, `phone.txt: ${line}`);
    return {
      id: id(line), axis: { F: "T", N: "S" }[open] ?? open, from, text,
      points: { open, snooze: other, dismiss: other },
      ...(yes && { replies: [{ id: "yes", label: yes, point: open }, { id: "no", label: no, point: other }] }),
    };
  }),
);
// "[words | words]": the kind of love, then its tags for matching.
const jars = Object.entries(sections("jars.txt")).flatMap(([name, lines]) => {
  const [kind, tags] = name.split("|").map((x) => x.trim());
  return lines.map((label) => ({ id: id(label), kind, label, tags: tags.split(",").map((t) => t.trim()) }));
});
for (const [name, list] of Object.entries({ scenes, flags, notes, jars })) assert.equal(new Set(list.map((x) => x.id)).size, list.length, `${name}: ids clash`);

const JARS = new Set(jars.map((j) => j.kind)).size;
const stages = [["Unroasted bean", "haven't planted one yet"], ["Sprout", "a few months"], ["Young plant", "about a year"], ["Bearing fruit", "a few years"], ["Full harvest", "years and years"]].map(([label, hint]) => ({ id: label.toLowerCase().replaceAll(" ", "_"), label, hint }));

const tab = (key, label) => ({ id: key, label, hint: asks[key][0], asks: asks[key] });
const choices = [["movie", "Movie night"], ["beach", "A day at the beach"], ["sunset", "Watching the sunset"], ["stars", "Stargazing"], ["street_food", "Street food crawl"], ["cooking", "Cooking together"], ["drive", "A long drive"], ["boat", "A boat ride"]].map(([key, label]) => ({ id: key, label, art: key }));
const rows = {
  briefcase: { prompt: asks.trips[0], options: { asks: asks.trips, items, scenes } },
  topics: { options: [tab("movies", "Movies"), tab("political", "Political topic"), tab("hot_topic", "Hot topic")] },
  second_date: { prompt: asks.dates[0], options: { asks: asks.dates, choices } },
  flags: { options: flags, min_picks: 6, max_picks: 6 },
  phone: { options: notes, min_picks: 8, max_picks: 8 },
  coins: { options: jars, min_picks: JARS, max_picks: JARS, active: true },
  plant: { options: stages, active: true },
};

const axes = Object.groupBy(notes, (n) => n.axis);
console.log({ flags: `${flags.length} in ${Object.keys(traits).length} traits`, scenes: scenes.length, items: items.length, jars: jars.length, notes: Object.fromEntries(Object.entries(axes).map(([k, v]) => [k, v.length])), asks: Object.fromEntries(Object.entries(asks).filter(([k]) => k).map(([k, v]) => [k, v.length])) });
console.log("full sign-ups before anything repeats:", {
  flags: Math.floor((Math.min(...Object.values(traits).map((v) => v.length)) * Object.keys(traits).length) / 6), scenes: Math.floor(scenes.length / 4), phone: Math.min(...Object.values(axes).map((v) => Math.floor(v.length / 2))), jars: Math.min(...Object.values(Object.groupBy(jars, (j) => j.kind)).map((v) => v.length)), other: Math.min(...Object.entries(asks).filter(([k]) => k).map(([, v]) => v.length)),
});

if (process.argv.includes("--apply")) {
  const { createClient } = createRequire(join(process.cwd(), "package.json"))("@supabase/supabase-js");
  const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
  for (const [key, row] of Object.entries(rows)) {
    const { data, error } = await db.from("question_bank").update({ ...row, version: 3 }).eq("id", key).select("id");
    assert.ok(!error && data.length === 1, `${key}: ${error?.message ?? "not found, apply the migrations first"}`);
  }
  console.log("loaded into question_bank");

  // The signal map (docs/06-matching.md), built by scripts/build_signal_map.mjs. Replaces its map version as a whole.
  const mapFile = join(dir, "signal_map.json");
  if (existsSync(mapFile)) {
    const map = JSON.parse(readFileSync(mapFile, "utf8"));
    const entries = map.entries.map((e) => ({ map_version: map.map_version, source: e.source, card_id: e.card_id, answer: e.answer ?? "", tag: e.tag, weight: e.weight, reason: e.reason }));
    const del = await db.from("signal_map").delete().eq("map_version", map.map_version);
    assert.ok(!del.error, `signal_map: ${del.error?.message}`);
    for (let i = 0; i < entries.length; i += 500) {
      const { error } = await db.from("signal_map").insert(entries.slice(i, i + 500));
      assert.ok(!error, `signal_map: ${error?.message}`);
    }
    console.log(`loaded ${entries.length} signal map rows (${map.map_version})`);
  } else console.log("no signal_map.json yet: run scripts/build_signal_map.mjs");
}
