// Adds the demo profiles in scripts/demo/profiles.json, so matching has someone to find.
// Each one goes through the app's own pipeline (/api/answers/complete), so it gets a real
// vibe profile, embedding and notes for its match, made the same way as a real person's.
// Demo profiles are tagged is_demo, use illustrated avatars, and wait in the pool.
//
// Needs the app running (APP_URL, default http://localhost:3000) and the service role key.
// Usage (from apps/web):
//   node --env-file=.env.local ../../scripts/seed_demo.mjs            list what it would do
//   node --env-file=.env.local ../../scripts/seed_demo.mjs --apply    add or refresh them (safe to repeat)
//   node --env-file=.env.local ../../scripts/seed_demo.mjs --remove   delete them, and only them
import { randomBytes } from "node:crypto";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const require = createRequire(join(process.cwd(), "package.json"));
const { createServerClient } = require("@supabase/ssr");
const { createClient } = require("@supabase/supabase-js");

const APP = process.env.APP_URL ?? "http://localhost:3000";
const URL_ = process.env.NEXT_PUBLIC_SUPABASE_URL;
const ANON = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const admin = createClient(URL_, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const here = new URL("./demo/", import.meta.url);
const { people } = JSON.parse(readFileSync(new URL("profiles.json", here), "utf8"));
const mode = process.argv.includes("--remove") ? "remove" : process.argv.includes("--apply") ? "apply" : "list";
/** The emails mark which accounts are ours, so --remove can never touch a real person. */
const emailOf = (p) => `demo-${p.slug}@brewmance.test`;
const must = ({ data, error }, what) => {
  if (error) throw new Error(`${what}: ${error.message}`);
  return data;
};

async function demoUsers() {
  const found = new Map();
  for (let page = 1; ; page++) {
    const { users } = must(await admin.auth.admin.listUsers({ page, perPage: 1000 }), "list users");
    for (const u of users) if (/^demo-[a-z]+@brewmance\.test$/.test(u.email ?? "")) found.set(u.email, u);
    if (users.length < 1000) return found;
  }
}

/** A signed-in session for calling the app's API as this person, like a browser would. */
async function signedIn(email, password) {
  const jar = new Map();
  const cookies = {
    getAll: () => [...jar].map(([name, value]) => ({ name, value })),
    setAll: (l) => l.forEach((c) => (c.value ? jar.set(c.name, c.value) : jar.delete(c.name))),
  };
  const db = createServerClient(URL_, ANON, { cookies });
  must(await db.auth.signInWithPassword({ email, password }), "sign in");
  return async (path) => {
    const res = await fetch(APP + path, { method: "POST", headers: { cookie: [...jar].map(([k, v]) => `${k}=${v}`).join("; ") } });
    return { status: res.status, json: await res.json().catch(() => null) };
  };
}

/** Turns a person's answers in profiles.json into what the question screens would have saved. */
function answersFor(p, bank) {
  const a = p.answers;
  const bc = bank.briefcase.options;
  const fill = (mine, pool, n) => [...mine, ...pool.map((x) => x.id).filter((id) => !mine.includes(id))].slice(0, n);
  const sceneIds = a.briefcase.scenes.map(([id]) => id);
  const notes = bank.phone.options;
  // Two notes for each pair of letters, each answered the way their type would.
  const phoneDeal = ["E", "S", "T", "J"].flatMap((axis) => notes.filter((n) => n.axis === axis).slice(0, 2));
  const letter = (axis) => p.answers.phone.type["ESTJ".indexOf(axis)];
  const jarOf = Object.fromEntries(Object.entries(Object.groupBy(bank.coins.options, (j) => j.kind)).map(([kind, [j]]) => [kind, j.id]));
  const tabs = Object.fromEntries(bank.topics.options.map((t) => [t.id, t]));
  return {
    social_battery: a.battery,
    briefcase: {
      deal: [bc.asks[0], ...fill(a.briefcase.items, bc.items, 20), ...fill(sceneIds, bc.scenes, 4)],
      items: a.briefcase.items,
      scenes: Object.fromEntries(a.briefcase.scenes),
    },
    topics: {
      deal: bank.topics.options.map((t) => t.asks[a.topics[t.id]?.[0] ?? 0]),
      ...Object.fromEntries(Object.entries(a.topics).map(([id, [, text]]) => [id, text]).filter(([id]) => tabs[id])),
    },
    flags: { deal: a.flags.map(([id]) => id), ...Object.fromEntries(a.flags) },
    phone: {
      deal: phoneDeal.map((n) => n.id),
      actions: Object.fromEntries(phoneDeal.map((n) => [n.id, { did: Object.keys(n.points).find((did) => n.points[did] === letter(n.axis)) ?? "snooze", quick: letter("E") === "E" }])),
      type: a.phone.type,
    },
    second_date: { deal: [bank.second_date.options.asks[0]], picked: [a.second_date] },
    coins: { deal: Object.values(jarOf), coins: Object.fromEntries(Object.entries(a.coins).map(([kind, n]) => [jarOf[kind], n])) },
    plant: a.plant,
  };
}

const existing = await demoUsers();
if (mode === "list") {
  for (const p of people) console.log(`${existing.has(emailOf(p)) ? "update" : "add   "} ${p.name}, ${p.age}, ${p.gender}, ${p.city}`);
  console.log("\nNothing changed. Add --apply to write, or --remove to delete them.");
  process.exit(0);
}
if (mode === "remove") {
  for (const u of existing.values()) {
    const { data: files } = await admin.storage.from("photos").list(u.id);
    if (files?.length) await admin.storage.from("photos").remove(files.map((f) => `${u.id}/${f.name}`));
    must(await admin.auth.admin.deleteUser(u.id), `delete ${u.email}`); // profiles and everything else cascade
    console.log("removed", u.email);
  }
  process.exit(0);
}

const bank = Object.fromEntries(must(await admin.from("question_bank").select("*").eq("active", true), "questions").map((q) => [q.id, q]));
const cities = Object.fromEntries(must(await admin.from("cities").select("id,name"), "cities").map((c) => [c.name, c.id]));
const year = new Date().getUTCFullYear();

for (const p of people) {
  const t = Date.now();
  // A fresh random password each run, used once here and never stored or shown. Nobody signs in to these.
  const password = randomBytes(24).toString("base64url");
  let user = existing.get(emailOf(p));
  if (user) must(await admin.auth.admin.updateUserById(user.id, { password }), "password");
  else user = must(await admin.auth.admin.createUser({ email: emailOf(p), password, email_confirm: true, user_metadata: { terms_accepted_at: new Date().toISOString() } }), "create user").user;
  const id = user.id;
  const { data: before } = await admin.from("profiles").select("status").eq("id", id).maybeSingle();
  if (before && !["questions", "waiting"].includes(before.status)) {
    console.log(`skip ${p.name}: ${before.status}, so their profile stays as it is`);
    continue;
  }

  must(await admin.from("profiles").upsert({
    id, display_name: p.name, claimed_dob: `${year - p.age}-03-15`, gender: p.gender, seeking: p.seeking,
    // Wide on purpose, so testers of any age find someone.
    pref_age_min: 18, pref_age_max: 45, city_id: cities[p.city], city_verified: true,
    is_demo: true, signup_paid: true, status: "questions",
  }), "profile");
  // No must-haves, so a demo profile never refuses a tester.
  must(await admin.from("profile_details").upsert({ user_id: id, ...p.details, must_haves: [], pref_height_min: null, pref_height_max: null }), "details");

  const paths = { path_display: `${id}/avatar_1080.webp`, path_thumb: `${id}/avatar_320.webp` };
  for (const [size, path] of [["1080", paths.path_display], ["320", paths.path_thumb]])
    must(await admin.storage.from("photos").upload(path, readFileSync(new URL(`avatars/${p.slug}_${size}.webp`, here)), { contentType: "image/webp", upsert: true }), "avatar");
  must(await admin.from("photos").delete().eq("user_id", id), "old photos");
  must(await admin.from("photos").insert({ user_id: id, position: 1, ...paths }), "photo row");

  const answers = answersFor(p, bank);
  must(await admin.from("answers").upsert(Object.entries(answers).map(([question_id, value]) => ({ user_id: id, question_id, value }))), "answers");

  const call = await signedIn(emailOf(p), password);
  let r = await call("/api/answers/complete");
  for (let i = 0; i < 3 && r.status === 200 && r.json?.ready === false; i++) r = await call("/api/answers/complete"); // the AI was busy
  if (r.status !== 200 || !r.json?.ready) throw new Error(`${p.name}'s vibe profile: ${r.status} ${JSON.stringify(r.json)}`);
  const { data: me } = await admin.from("personalities").select("embedding").eq("user_id", id).single();
  if (!me?.embedding) throw new Error(`${p.name} has no embedding yet: is the ML service awake?`);

  // Ready and waiting in the pool, unless they're already in a match.
  must(await admin.from("profiles").update({ status: "waiting" }).eq("id", id).eq("status", "questions"), "status");
  console.log(`ok  ${p.name} (${p.city}): ${r.json.traits.title}, ${((Date.now() - t) / 1000).toFixed(0)}s`);
}
