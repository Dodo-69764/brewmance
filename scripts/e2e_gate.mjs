// Tests the matching gate (gate_candidates and create_match in supabase/migrations/0006).
// Every rule gets a case that passes and one that fails, plus the edges: exactly at the end of
// an age or height range, blank details, the same pair the other way round, a declined pair,
// judges, demo profiles and blocked people.
// Uses the real Supabase project and deletes everything it creates.
// Usage (from apps/web): node --env-file=.env.local ../../scripts/e2e_gate.mjs
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { createRequire } from "node:module";
import { join } from "node:path";

const require = createRequire(join(process.cwd(), "package.json"));
const { createClient } = require("@supabase/supabase-js");
const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const must = ({ data, error }) => {
  assert.ifError(error);
  return data;
};
const created = [];
const cities = Object.fromEntries(must(await admin.from("cities").select("id,name")).map((c) => [c.name, c.id]));

// Ages are worked out in Pakistan time (UTC+5, no daylight saving), like the database.
const pk = new Date(Date.now() + 5 * 3600_000);
const pad = (n) => String(n).padStart(2, "0");
/** A birth date that makes someone exactly `years` old today, in Pakistan. */
const bornAgo = (years, dayShift = 0) => {
  const d = new Date(Date.UTC(pk.getUTCFullYear() - years, pk.getUTCMonth(), pk.getUTCDate() + dayShift));
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
};
const vector = Array.from({ length: 768 }, (_, i) => (i === 0 ? 1 : 0));

const BASE_DETAILS = { height_cm: 175, education: "bachelors", occupation: "Tester", religion: "islam", languages: ["english", "urdu"], goal: "serious", must_haves: [] };

/** A person who is ready to match unless the overrides say otherwise. `details: null` leaves the connection points blank. */
async function person({ profile = {}, details = {}, personality = {}, noPersonality = false } = {}) {
  const email = `e2e-gate-${randomBytes(6).toString("hex")}@example.com`;
  const { user } = must(await admin.auth.admin.createUser({ email, password: randomBytes(16).toString("hex"), email_confirm: true }));
  created.push(user.id);
  const status = profile.status ?? "waiting";
  must(await admin.from("profiles").insert({
    id: user.id, display_name: "Gate test", claimed_dob: bornAgo(30), gender: "male", seeking: "female",
    pref_age_min: 25, pref_age_max: 35, city_id: cities.Karachi, badge_photo_verified: true, ...profile, status,
  }));
  if (details !== null) must(await admin.from("profile_details").insert({ user_id: user.id, ...BASE_DETAILS, ...details }));
  if (!noPersonality) {
    must(await admin.from("personalities").insert({
      user_id: user.id, summary: "Test", traits: {}, embedding: JSON.stringify(vector), answers_hash: "test",
      prompt_version: "test", llm_model: "test", embed_model: "test", signals: { tags: {} }, ...personality,
    }));
  }
  return user.id;
}

const her = await person({ profile: { gender: "female", seeking: "male", claimed_dob: bornAgo(28) } });
const found = async (me) => must(await admin.rpc("gate_candidates", { p_user: me })).map((r) => r.candidate_id);
const check = async (name, cases) => {
  const t = Date.now();
  const mine = await found(her);
  for (const [why, id, expected] of cases) assert.equal(mine.includes(id), expected, `${name}: ${why}`);
  console.log(`ok  ${name} (${((Date.now() - t) / 1000).toFixed(1)}s)`);
};

try {
  const him = await person();
  await check("a pair that fits", [["the base pair", him, true]]);
  assert.ok((await found(him)).includes(her), "and the other way round");

  await check("gender, both ways", [
    ["a man looking for men", await person({ profile: { seeking: "male" } }), false],
    ["a woman", await person({ profile: { gender: "female", seeking: "male" } }), false],
  ]);

  await check("age ranges, inclusive at both ends, both ways", [
    ["exactly her maximum (35)", await person({ profile: { claimed_dob: bornAgo(35) } }), true],
    ["exactly her minimum (25)", await person({ profile: { claimed_dob: bornAgo(25) } }), true],
    ["35 and a day... still 35", await person({ profile: { claimed_dob: bornAgo(35, -1) } }), true],
    ["turns 36 today in Pakistan", await person({ profile: { claimed_dob: bornAgo(36) } }), false],
    ["turns 25 tomorrow", await person({ profile: { claimed_dob: bornAgo(25, 1) } }), false],
    ["she's 28, at the top of his range", await person({ profile: { pref_age_min: 20, pref_age_max: 28 } }), true],
    ["she's 28, above his range", await person({ profile: { pref_age_min: 20, pref_age_max: 27 } }), false],
    ["she's 28, below his range", await person({ profile: { pref_age_min: 29, pref_age_max: 40 } }), false],
  ]);

  await check("same city", [["Lahore", await person({ profile: { city_id: cities.Lahore } }), false]]);

  // The badge rule follows require_photo_badge() (off while testing, docs/06-matching.md).
  const badgeRequired = must(await admin.rpc("require_photo_badge"));
  await check(`photo-verified, with the demo and judge exceptions (badge ${badgeRequired ? "required" : "not required for now"})`, [
    ["no badge", await person({ profile: { badge_photo_verified: false } }), !badgeRequired],
    ["no badge, but a demo profile", await person({ profile: { badge_photo_verified: false, is_demo: true } }), true],
  ]);
  const unverified = await person({ profile: { gender: "female", seeking: "male", badge_photo_verified: false } });
  if (badgeRequired) assert.deepEqual(await found(unverified), [], "someone without the badge gets nobody");
  else assert.ok((await found(unverified)).includes(him), "without the rule, someone without the badge can match");

  const statuses = {};
  for (const status of ["questions", "matched", "on_cooldown", "blocked_age", "onboarding", "dating", "paused"]) statuses[status] = await person({ profile: { status } });
  const cooling = await person({ profile: { cooldown_until: new Date(Date.now() + 3600_000).toISOString() } });
  await check("only people waiting in the pool", [
    ...Object.entries(statuses).map(([status, id]) => [status, id, false]),
    ["waiting, but their cooldown hasn't ended", cooling, false],
  ]);

  // Out of step on purpose: they say "waiting", but a match is still open.
  const busy = await person();
  const other = await person({ profile: { gender: "female", seeking: "male" } });
  must(await admin.from("matches").insert({ user_a: [busy, other].sort()[0], user_b: [busy, other].sort()[1], score: 0.5, trigger: "manual", status: "proposed" }));
  // Declined before, saved the other way round from how we search.
  const declined = await person();
  must(await admin.from("matches").insert({ user_a: [her, declined].sort()[0], user_b: [her, declined].sort()[1], score: 0.5, trigger: "manual", status: "rejected" }));
  await check("no active match, and never the same pair twice", [
    ["has an open match", busy, false],
    ["a pair that was declined before", declined, false],
  ]);
  assert.ok(!(await found(declined)).includes(her), "declined, searched the other way round");

  await check("a finished vibe profile with signals", [
    ["the placeholder profile", await person({ personality: { llm_model: "template" } }), false],
    ["no embedding", await person({ personality: { embedding: null } }), false],
    ["no signals", await person({ personality: { signals: null } }), false],
    ["no vibe profile", await person({ noPersonality: true }), false],
    ["no connection points", await person({ details: null }), false],
  ]);

  // Her must-haves: each one passes for someone who has it and fails for someone who doesn't.
  must(await admin.from("profile_details").update({ must_haves: ["height", "education", "religion", "languages", "goal"], pref_height_min: 170, pref_height_max: 185, education: "masters" }).eq("user_id", her));
  await check("her must-haves", [
    ["meets all of them", await person({ details: { height_cm: 170, education: "masters" } }), true],
    ["exactly her tallest", await person({ details: { height_cm: 185, education: "doctorate" } }), true],
    ["the base pair is too short of a master's", him, false],
    ["one centimetre short", await person({ details: { height_cm: 169, education: "masters" } }), false],
    ["one centimetre over", await person({ details: { height_cm: 186, education: "masters" } }), false],
    ["another religion", await person({ details: { education: "masters", religion: "christianity" } }), false],
    ["no shared language", await person({ details: { education: "masters", languages: ["punjabi"] } }), false],
    ["another goal", await person({ details: { education: "masters", goal: "marriage" } }), false],
    ["blank connection points", await person({ details: null }), false],
  ]);
  must(await admin.from("profile_details").update({ must_haves: [], pref_height_min: null, pref_height_max: null, education: "bachelors" }).eq("user_id", her));
  await check("his must-haves count too", [
    ["he needs a doctorate", await person({ details: { education: "doctorate", must_haves: ["education"] } }), false],
    ["he needs a bachelor's", await person({ details: { must_haves: ["education"] } }), true],
  ]);
  must(await admin.from("profile_details").update({ religion: "unsaid", must_haves: ["religion"] }).eq("user_id", her));
  await check("'prefer not to say' can't be a shared religion", [["he also said nothing", await person({ details: { religion: "unsaid" } }), false]]);
  must(await admin.from("profile_details").update({ religion: "islam", must_haves: [] }).eq("user_id", her));

  const judge = await person({ profile: { gender: "female", seeking: "male", is_judge: true, badge_photo_verified: false } });
  const demoMan = await person({ profile: { is_demo: true, badge_photo_verified: false } });
  const demoWoman = await person({ profile: { gender: "female", seeking: "male", is_demo: true } });
  const t = Date.now();
  const forJudge = await found(judge);
  const demos = new Set(must(await admin.from("profiles").select("id").eq("is_demo", true)).map((p) => p.id));
  assert.ok(forJudge.includes(demoMan) && forJudge.every((id) => demos.has(id)), "a judge gets only demo profiles");
  assert.ok(!(await found(demoWoman)).includes(demoMan), "a demo never meets a demo");
  assert.ok((await found(demoWoman)).includes(him), "a demo can meet a real person");
  assert.ok(!(await found(him)).includes(judge), "a real person never gets a judge");
  console.log(`ok  judges and demo profiles (${((Date.now() - t) / 1000).toFixed(1)}s)`);

  // create_match re-checks the gate while both people are locked.
  const t2 = Date.now();
  const id = must(await admin.rpc("create_match", { p_user: her, p_other: him, p_score: 0.7, p_trigger: "manual", p_algo: "test", p_breakdown: { test: true } }));
  const statusOf = async (u) => must(await admin.from("profiles").select("status").eq("id", u).single()).status;
  assert.equal(await statusOf(her), "matched");
  assert.equal(await statusOf(him), "matched");
  assert.ok(must(await admin.from("match_breakdowns").select("match_id").eq("match_id", id).single()));
  const rival = await person({ profile: { gender: "female", seeking: "male" } });
  const late = await admin.rpc("create_match", { p_user: rival, p_other: him, p_score: 0.7, p_trigger: "manual", p_algo: "test", p_breakdown: {} });
  assert.ok(late.error, "someone matched a second ago can't be matched again");
  assert.equal(late.error.message, "no longer available");
  console.log(`ok  creating a match re-checks the gate (${((Date.now() - t2) / 1000).toFixed(1)}s)`);
  console.log("ALL PASSED");
} finally {
  for (const id of created) await admin.auth.admin.deleteUser(id);
  console.log(`cleaned up ${created.length} test accounts`);
}
