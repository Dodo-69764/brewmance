// End-to-end check of sign-up, photos, verification, questions and the judge pass.
// Uses the real database and ML service, and deletes the accounts it creates.
// Needs the app on :3000 and images from services/ml/tests/make_samples.py.
// Usage (from apps/web): node --env-file=.env.local ../../scripts/e2e_web.mjs
import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";

const require = createRequire(join(process.cwd(), "package.json"));
const { createServerClient } = require("@supabase/ssr");
const { createClient } = require("@supabase/supabase-js");

const APP = process.env.APP_URL ?? "http://localhost:3000";
const URL_ = process.env.NEXT_PUBLIC_SUPABASE_URL;
const ANON = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const admin = createClient(URL_, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const img = (n) => readFileSync(join(process.cwd(), "../../services/ml/models/samples", n));
const created = [];
const judgePass = (await admin.from("judge_passes").select("*").limit(1).single()).data;

function session() {
  const jar = new Map();
  const cookies = {
    getAll: () => [...jar].map(([name, value]) => ({ name, value })),
    setAll: (l) => l.forEach((c) => (c.value ? jar.set(c.name, c.value) : jar.delete(c.name))),
  };
  const call = async (path, body, method = body ? "POST" : "GET") => {
    const res = await fetch(APP + path, {
      method, redirect: "manual", body: body && JSON.stringify(body),
      headers: { "Content-Type": "application/json", cookie: [...jar].map(([k, v]) => `${k}=${v}`).join("; ") },
    });
    for (const c of res.headers.getSetCookie()) {
      const [pair] = c.split(";");
      const i = pair.indexOf("=");
      cookies.setAll([{ name: pair.slice(0, i), value: pair.slice(i + 1) }]);
    }
    const text = await res.text();
    let json = null;
    try { json = JSON.parse(text); } catch {}
    return { status: res.status, location: res.headers.get("location"), json };
  };
  return { call, db: createServerClient(URL_, ANON, { cookies }) };
}
const step = async (name, fn) => {
  const t = Date.now();
  await fn();
  console.log(`ok  ${name} (${((Date.now() - t) / 1000).toFixed(1)}s)`);
};
const years = (n) => `${new Date().getUTCFullYear() - n}-01-01`;
const basics = { display_name: "E2E Test", claimed_dob: years(47), gender: "female", seeking: "male", pref_age_min: 25, pref_age_max: 60, city_id: 1 };
/** A full hand of cards for a question, like lib/deal.ts deals but always the first ones. */
const handOf = (q) => {
  const ids = (l, n) => l.slice(0, n).map((x) => x.id);
  if (q.kind === "briefcase") return [q.options.asks[0], ...ids(q.options.items, 20), ...ids(q.options.scenes, 4)];
  if (q.kind === "tabs") return q.options.map((t) => t.asks[0]);
  if (q.kind === "pick_one") return [q.options.asks[0]];
  if (q.kind === "flags") return Object.values(Object.groupBy(q.options, (f) => f.trait)).slice(0, 6).map(([f]) => f.id);
  if (q.kind === "phone") return ["E", "S", "T", "J"].flatMap((axis) => ids(q.options.filter((n) => n.axis === axis), 2));
  if (q.kind === "coins") return Object.values(Object.groupBy(q.options, (j) => j.kind)).map(([j]) => j.id);
  return [];
};
const details = { height_cm: 165, education: "masters", occupation: "Teacher", religion: "islam", languages: ["english", "urdu"], goal: "marriage", must_haves: ["languages", "religion"] };

try {
  const { call, db } = session();
  let uid;
  const upload = async (name) => {
    const id = randomUUID();
    const paths = { path_display: `${uid}/${id}_1080.jpg`, path_thumb: `${uid}/${id}_320.jpg` };
    for (const p of Object.values(paths)) {
      const { error } = await db.storage.from("photos").upload(p, img(name), { contentType: "image/jpeg" });
      assert.ifError(error);
    }
    return paths;
  };

  await step("signed-out visitors are kept out", async () => {
    assert.equal((await call("/api/me")).status, 401);
    const r = await call("/match");
    assert.equal(r.status, 307);
    assert.match(r.location, /\/auth\?next=%2Fmatch$/);
    assert.equal((await call("/")).status, 200);
  });
  await step("sign up", async () => {
    const { data, error } = await db.auth.signUp({ email: `e2e-${randomUUID()}@example.com`, password: randomBytes(16).toString("hex") });
    assert.ifError(error);
    uid = data.user.id;
    created.push(uid);
    assert.equal((await call("/api/me")).json.next, "/onboarding/basics");
  });
  await step("browser can't cheat the profile", async () => {
    const t = db.from("profiles");
    assert.ok((await t.insert({ ...basics, id: uid, claimed_dob: years(10) })).error, "under 18");
    assert.ok((await t.insert({ ...basics, id: uid, badge_photo_verified: true })).error, "badge on insert");
    assert.ifError((await t.insert({ ...basics, id: uid })).error);
    assert.ok((await t.update({ status: "waiting" }).eq("id", uid)).error, "status update");
    assert.ok((await t.select("claimed_dob")).error, "date of birth hidden");
    assert.ok((await db.from("photos").select("face_embedding")).error, "embedding hidden");
    assert.ok((await db.rpc("redeem_judge_pass", { p_code: judgePass.code })).error, "judge rpc");
    assert.ok((await db.rpc("ensure_cafe_slots")).error, "slots rpc");
    assert.equal((await call("/api/me")).json.next, "/onboarding/details");
  });
  await step("connection points are checked, private and saved", async () => {
    assert.equal((await call("/api/details")).json, null);
    for (const bad of [{ height_cm: 20 }, { goal: "x" }, { languages: [] }, { languages: ["klingon"] }, { occupation: " " }, { must_haves: ["money"] }, { must_haves: ["height"], pref_height_min: 190, pref_height_max: 150 }])
      assert.equal((await call("/api/details", { ...details, ...bad }, "PUT")).status, 400, JSON.stringify(bad));
    assert.equal((await call("/api/details", { ...details, religion: "unsaid", must_haves: ["religion"] }, "PUT")).status, 200);
    assert.deepEqual((await call("/api/details")).json.must_haves, [], "can't require a religion you didn't give");
    assert.equal((await call("/api/details", details, "PUT")).status, 200);
    assert.deepEqual((await call("/api/details")).json, { ...details, pref_height_min: null, pref_height_max: null });
    assert.ok((await db.from("profile_details").select("*")).error, "browsers can't read it");
    assert.ok((await db.from("profile_details").insert({ ...details, user_id: uid })).error, "or write it");
    assert.ok((await db.rpc("meets_must_haves", { p_me: uid, p_other: uid })).error, "rpc");
    assert.equal((await call("/api/me")).json.next, "/onboarding/photos");
  });
  await step("bad photos are refused and cleaned up", async () => {
    const group = await upload("group.jpg");
    const r = await call("/api/photos/register", group);
    assert.equal(r.status, 422, JSON.stringify(r.json));
    const { data } = await admin.storage.from("photos").list(uid);
    assert.equal(data.length, 0);
    const other = randomUUID();
    assert.equal((await call("/api/photos/register", { path_display: `${other}/${other}_1080.jpg`, path_thumb: `${other}/${other}_320.jpg` })).status, 400);
  });
  await step("two good photos", async () => {
    for (const n of ["photo1.jpg", "photo2.jpg"]) {
      const paths = await upload(n);
      const r = await call("/api/photos/register", paths);
      assert.equal(r.status, 200, JSON.stringify(r.json));
      assert.equal((await call("/api/photos/register", paths)).status, 409);
      assert.equal((await fetch(r.json.url)).status, 200);
    }
    const me = (await call("/api/me")).json;
    assert.equal(me.next, "/onboarding/selfie");
    assert.equal(me.photos.length, 2);
  });
  await step("selfie verification", async () => {
    const none = await call("/api/verify", { selfie: img("blank.jpg").toString("base64"), detected_city: null });
    assert.equal(none.status, 422);
    const r = await call("/api/verify", { selfie: img("selfie.jpg").toString("base64"), detected_city: "Karachi Division" });
    assert.equal(r.status, 200, JSON.stringify(r.json));
    console.log("   ", JSON.stringify(r.json));
    assert.equal(r.json.photo_badge, true);
    const { data } = await admin.from("verifications").select("*").eq("user_id", uid);
    assert.equal(data.length, 1);
    assert.equal((await call("/api/me")).json.next, "/onboarding/questions");
  });
  const state = async () => (await admin.from("profiles").select("*").eq("id", uid).single()).data;
  const reverify = async () => {
    assert.equal((await state()).badge_photo_verified, false, "badge removed");
    assert.equal((await state()).status, "onboarding");
    const r = await call("/api/verify", { selfie: img("selfie.jpg").toString("base64"), detected_city: "Karachi" });
    assert.equal(r.json.photo_badge, true, JSON.stringify(r.json));
  };
  await step("basics can be corrected, and the selfie is redone when it matters", async () => {
    assert.equal((await call("/api/basics")).json.claimed_dob, basics.claimed_dob);
    assert.equal((await call("/api/basics", { ...basics, display_name: "Fixed Typo" }, "PUT")).status, 200);
    assert.equal((await state()).display_name, "Fixed Typo");
    assert.equal((await state()).badge_photo_verified, true, "a name change keeps the badge");
    assert.equal((await call("/api/basics", { ...basics, claimed_dob: years(10) }, "PUT")).status, 400, "under 18");
    assert.equal((await call("/api/basics", { ...basics, status: "waiting", is_judge: true }, "PUT")).status, 200);
    assert.deepEqual([(await state()).status, (await state()).is_judge], ["questions", false], "extra fields ignored");
    assert.equal((await call("/api/basics", { ...basics, claimed_dob: years(40) }, "PUT")).status, 200);
    await reverify();
    assert.equal((await call("/api/basics", basics, "PUT")).status, 200);
    await reverify();
  });
  await step("changing a photo after verification needs a new selfie", async () => {
    assert.equal((await call("/api/photos/register", await upload("group.jpg"))).status, 422);
    assert.equal((await state()).badge_photo_verified, true, "a refused photo changes nothing");
    assert.equal((await call(`/api/photos/${randomUUID()}`, null, "DELETE")).status, 404);
    assert.equal((await state()).badge_photo_verified, true);
    const added = await call("/api/photos/register", await upload("photo1.jpg"));
    assert.equal(added.status, 200, JSON.stringify(added.json));
    await reverify();
    assert.equal((await call(`/api/photos/${added.json.id}`, null, "DELETE")).status, 200);
    await reverify();
    const me = (await call("/api/me")).json;
    assert.equal(me.signup_open, true);
    const own = (await admin.from("photos").select("path_display").eq("user_id", uid)).data[0].path_display;
    await db.storage.from("photos").remove([own]);
    assert.equal((await fetch(me.photos[0].url, { cache: "no-store" })).status, 200, "file survives a direct delete");
  });
  await step("topics are checked, and kept out of the vibe profile", async () => {
    const { cleanAnswer, MAX_TOPIC } = await import("../apps/web/lib/answers.ts");
    const { data: q } = await db.from("question_bank").select("*").eq("id", "topics").single();
    const deal = handOf(q);
    assert.equal(cleanAnswer(q, { political: "x" }), null, "an answer needs the cards it was given for");
    assert.equal(cleanAnswer(q, { deal: [...deal.slice(1), "What's your bank PIN?"], political: "x" }), null, "made-up question");
    assert.equal(cleanAnswer(q, { deal }), null, "at least one");
    assert.equal(cleanAnswer(q, { deal, movies: "x".repeat(MAX_TOPIC + 1) }), null, "too long");
    const all = cleanAnswer(q, { deal, movies: "Before Sunrise", political: "Public transport", hot_topic: "Chai" });
    assert.equal(all.value.length, 3, "all three is fine");
    assert.deepEqual(all.labels, [], "nothing for the vibe profile");
  });

  await step("the profile's label agrees with the type", async () => {
    const { socialLabel } = await import("../apps/web/lib/social.ts");
    const small = { capacity: 20, drain: 5, recharge_hours: 168 };
    const big = { capacity: 90, drain: 1, recharge_hours: 3 };
    const middle = { capacity: 50, drain: 3, recharge_hours: 8 };
    assert.equal(socialLabel("ENTP", middle, "thinking_introvert")[0], "Extrovert", "an introvert kind never sits next to an E");
    assert.equal(socialLabel("ENTP", middle, "ideas_extrovert")[0], "Ideas extrovert");
    assert.equal(socialLabel("ENTP", small, "ideas_extrovert")[0], "Social, but recharges alone");
    assert.equal(socialLabel("INFP", big, null)[0], "Quiet, but goes the distance");
    assert.equal(socialLabel("INFP", small, "thinking_introvert")[0], "Thinking introvert");
    assert.equal(socialLabel(null, big, null)[0], "Extrovert", "no type: the battery decides");
    assert.equal(socialLabel(null, null, null)[0], "A bit of both");
  });

  await step("the phone game adds up to a type", async () => {
    const { cleanAnswer, guessType } = await import("../apps/web/lib/answers.ts");
    const { data: q } = await db.from("question_bank").select("*").eq("id", "phone").single();
    const deal = handOf(q);
    const mine = deal.map((id) => q.options.find((n) => n.id === id));
    const [a, b] = mine; // two about company
    const all = (did) => Object.fromEntries(mine.map((n) => [n.id, { did, quick: false }]));
    assert.equal(guessType(q, all("open"))[0], "E");
    assert.equal(guessType(q, all("dismiss"))[0], "I");
    assert.equal(guessType(q, { [a.id]: { did: "open", quick: true }, [b.id]: { did: "dismiss", quick: false } })[0], "E", "a quick action counts for more");
    assert.equal(guessType(q, { [a.id]: { did: "open", quick: false }, [b.id]: { did: "dismiss", quick: false } })[0], "I", "in a tie the later one decides");
    const check = (more) => cleanAnswer(q, { deal, actions: all("open"), type: "INFP", ...more });
    assert.equal(check({ actions: all("nonsense") }), null, "not an action");
    assert.equal(check({ type: "ABCD" }), null, "made-up type");
    assert.equal(check({ type: null }), null, "unfinished");
    assert.equal(check({ deal: q.options.filter((n) => n.axis === "E").slice(0, 8).map((n) => n.id) }), null, "eight cards about one thing");
    assert.equal(check({}).value.type, "INFP");
  });

  await step("answers save", async () => {
    const { data } = await db.from("question_bank").select("id");
    assert.equal(data.length, 8);
    const row = { user_id: uid, question_id: "topics", value: { hot_topic: "Chai" } };
    assert.ifError((await db.from("answers").upsert(row)).error);
    assert.ifError((await db.from("answers").upsert({ ...row, value: { hot_topic: "Chai beats coffee", political: "Public transport in Karachi" } })).error);
  });
  await step("vibe profile", async () => {
    const saved = async () => (await admin.from("personalities").select("*").eq("user_id", uid).maybeSingle()).data;
    const answer = (question_id, value) => db.from("answers").upsert({ user_id: uid, question_id, value }).then((r) => assert.ifError(r.error));
    const complete = () => call("/api/answers/complete", null, "POST");
    assert.equal((await complete()).status, 400, "missing answer");
    const bank = Object.fromEntries((await db.from("question_bank").select("*")).data.map((q) => [q.id, q]));
    const hand = Object.fromEntries(Object.values(bank).map((q) => [q.id, handOf(q)]));
    await answer("topics", { deal: hand.topics, hot_topic: "Chai beats coffee", political: "Public transport in Karachi" });
    await answer("second_date", { deal: hand.second_date, picked: ["stars"] });
    await answer("social_battery", { capacity: 20, drain: 5, recharge_hours: 168 });
    await answer("flags", { deal: hand.flags, [hand.flags[0]]: "red" });
    await answer("phone", { deal: hand.phone, actions: Object.fromEntries(hand.phone.map((id) => [id, { did: "dismiss", quick: false }])), type: "INFP" });
    const jar = Object.fromEntries(bank.coins.options.map((j) => [j.kind, hand.coins.find((id) => id === j.id) ?? null]).filter(([, id]) => id));
    const spend = (coins, deal = hand.coins) => answer("coins", { deal, coins });
    const items = ["umbrella", "novel", "map", "plant", "camera"];
    const [s1, s2, s3] = hand.briefcase.slice(21);
    const scenes = { [s1]: "novel", [s2]: "umbrella" };
    for (const [why, bad] of Object.entries({
      "made-up item": { items: [...items.slice(1), "not-an-option"], scenes: { [s1]: "novel", [s2]: "map" } },
      "too few items": { items: items.slice(1), scenes: { [s1]: "novel", [s2]: "map" } },
      "missing scene": { items, scenes: { [s1]: "novel" } },
      "item that isn't packed": { items, scenes: { [s1]: "novel", [s2]: "laptop" } },
      "seven items need a third scene": { items: [...items, "laptop", "cards"], scenes },
      "an item that wasn't offered": { items: [...items.slice(1), "pillow"], scenes },
      "no cards": { deal: [], items, scenes },
    })) {
      await answer("briefcase", { deal: hand.briefcase, ...bad });
      assert.equal((await complete()).status, 400, why);
    }
    assert.equal(await saved(), null);
    await answer("briefcase", { deal: hand.briefcase, items, scenes });
    for (const [why, bad] of Object.entries({ "battery needs all three parts": { capacity: 20, drain: 5 }, "only the four recharge times": { capacity: 20, drain: 5, recharge_hours: 5 } })) {
      await answer("social_battery", bad);
      assert.equal((await complete()).status, 400, why);
    }
    await answer("social_battery", { capacity: 20, drain: 5, recharge_hours: 168 });
    const sameTrait = bank.flags.options.filter((f) => f.trait === bank.flags.options[0].trait).slice(0, 6).map((f) => f.id);
    await answer("flags", { deal: sameTrait, ...Object.fromEntries(sameTrait.map((id) => [id, "green"])) });
    assert.equal((await complete()).status, 400, "six cards from one trait isn't a real hand");
    assert.equal((await complete()).status, 400, "every flag card needs an answer");
    await answer("flags", { deal: hand.flags, ...Object.fromEntries(hand.flags.map((id, i) => [id, i % 2 ? "red" : "green"])) });
    for (const [why, coins] of Object.entries({
      "coins left over": { [jar.time]: 60, [jar.words]: 30 },
      "too many coins": { [jar.time]: 60, [jar.words]: 50 },
      "a negative jar": { [jar.time]: 110, [jar.words]: -10 },
      "not in tens": { [jar.time]: 55, [jar.words]: 45 },
    })) {
      await spend(coins);
      assert.equal((await complete()).status, 400, why);
    }
    const spent = { [jar.time]: 60, [jar.space]: 40 };
    const sameKind = bank.coins.options.filter((j) => j.kind === "time").slice(0, 10).map((j) => j.id);
    await spend({ [sameKind[0]]: 100 }, sameKind);
    assert.equal((await complete()).status, 400, "ten jars of one kind isn't a real hand");
    await spend(spent);
    for (const growth of [null, 101, 2.5, "50"]) {
      await answer("plant", { growth });
      assert.equal((await complete()).status, 400, `plant: ${growth}`);
    }
    await answer("plant", { growth: 75, brewing: true }); // an old answer with "Still brewing?" still works
    let r = await complete();
    for (let i = 0; i < 2 && r.json.ready === false; i++) r = await complete(); // the AI was busy: the "Try again" button
    assert.equal(r.status, 200, JSON.stringify(r.json));
    console.log("   ", JSON.stringify(r.json));
    const first = await saved();
    assert.notEqual(first.llm_model, "template", "the AI answered");
    assert.equal(r.json.ready, true);
    assert.ok(r.json.traits.social_energy < 50, "a small battery that drains at once is introverted");
    assert.ok([null, "social_introvert", "thinking_introvert", "restrained_introvert", "balanced"].includes(r.json.traits.social_type), r.json.traits.social_type);
    assert.deepEqual(r.json.traits.personality_type, { chosen: "INFP", guess: first.traits.personality_type.guess });
    assert.match(first.traits.personality_type.guess, /^I[SN][TF]P$/, "dismissed everything");
    assert.deepEqual(r.json.traits.battery, { capacity: 20, drain: 5, recharge_hours: 168 }, "all three battery answers together");
    const notes = r.json.traits.intro?.notes ?? [];
    assert.deepEqual(notes.map((n) => n.topic).sort(), ["hot_topic", "political"], "a note for their match for each topic they filled");
    assert.ok(notes.every((n) => n.text.length > 10 && n.text !== "Chai beats coffee"), "retold, not pasted");
    assert.doesNotMatch(r.json.summary, /chai beats|public transport/i, "the vibe profile doesn't use the topics");
    const { love } = r.json.traits;
    assert.deepEqual([love.quality_time, love.independence, love.low_maintenance, love.gifts], [60, 40, 40, 0], "coins by tag, empty jars included");
    assert.equal(Object.keys(love).length, 15);
    assert.doesNotMatch(r.json.summary, /\bcoins?\b|\bjars?\b|love language|\bex\b|relationship/i, "no coins, and no guesses about their past");
    assert.ok(r.json.traits.title && r.json.traits.order, "a nickname and a coffee order");
    assert.doesNotMatch(r.json.summary, /\b[EI][SN][TF][JP]\b/, "no letters in the text");
    assert.doesNotMatch(r.json.traits.talking_points.join(" "), /\bpack|for an hour/i, "talking points don't repeat the questions");
    assert.equal(JSON.parse(first.embedding).length, 768);
    await answer("briefcase", { deal: hand.briefcase, spots: { map: [20, 30] }, items: [...items].reverse(), scenes: { ...scenes, [s3]: "camera" } });
    assert.equal((await complete()).status, 200);
    await answer("plant", { growth: 80 });
    assert.equal((await complete()).status, 200);
    assert.equal((await saved()).updated_at, first.updated_at, "same answers reuse the saved profile, and a nudge within the same plant stage changes nothing");
    await answer("topics", { deal: hand.topics, hot_topic: "Biryani is better cold the next morning" });
    assert.equal((await complete()).status, 200);
    const retold = await saved();
    assert.equal(retold.summary, first.summary, "editing topics doesn't rebuild the vibe profile");
    assert.equal(retold.answers_hash, first.answers_hash);
    assert.deepEqual(retold.traits.intro.notes.map((n) => n.topic), ["hot_topic"], "but the notes are retold");
    assert.equal(retold.traits.title, first.traits.title);
    const own = await db.from("personalities").select("summary").eq("user_id", uid).single();
    assert.equal(own.data.summary, first.summary);
    await db.from("personalities").update({ summary: "hacked" }).eq("user_id", uid);
    assert.equal((await saved()).summary, first.summary, "browser can't edit it");
  });

  await step("everything locks once matching starts", async () => {
    assert.equal((await call("/api/me")).json.signup_open, true, "still open after the vibe profile");
    assert.equal((await call("/api/basics", basics, "PUT")).status, 200);
    await admin.from("profiles").update({ status: "waiting" }).eq("id", uid);
    const me = (await call("/api/me")).json;
    assert.equal((await call("/api/details", details, "PUT")).status, 409);
    assert.equal(me.signup_open, false);
    assert.equal((await call("/api/basics", { ...basics, display_name: "Too Late" }, "PUT")).status, 409);
    assert.equal((await call(`/api/photos/${me.photos[0].id}`, null, "DELETE")).status, 409);
    assert.equal((await call("/api/photos/register", await upload("photo1.jpg"))).status, 409);
    assert.equal((await state()).badge_photo_verified, true);
  });

  await step("must-haves limit who can be matched", async () => {
    const person = async (profile, points) => {
      const { data } = await admin.auth.admin.createUser({ email: `e2e-${randomUUID()}@example.com`, password: randomBytes(16).toString("hex"), email_confirm: true });
      created.push(data.user.id);
      const id = data.user.id;
      assert.ifError((await admin.from("profiles").insert({ ...basics, ...profile, id, status: "waiting", badge_photo_verified: true })).error);
      if (points) assert.ifError((await admin.from("profile_details").insert({ ...details, must_haves: [], ...points, user_id: id })).error);
      assert.ifError((await admin.from("personalities").insert({ user_id: id, summary: "test", answers_hash: "x", prompt_version: "x", llm_model: "x", embed_model: "x", embedding: JSON.stringify(Array(768).fill(0.1)) })).error);
      return id;
    };
    const her = await person({}, {});
    const [him, unknown] = await Promise.all([person({ gender: "male", seeking: "female" }, { height_cm: 180, education: "bachelors" }), person({ gender: "male", seeking: "female" })]);
    const found = async (me, other) => {
      const { data, error } = await admin.rpc("find_candidates", { p_user: me, p_limit: 1000 });
      assert.ifError(error);
      return data.some((c) => c.candidate_id === other);
    };
    const need = async (id, must_haves, more = {}) => assert.ifError((await admin.from("profile_details").update({ must_haves, ...more }).eq("user_id", id)).error);
    assert.equal(await found(her, him), true);
    assert.equal(await found(her, unknown), true, "no must-haves, so missing points are fine");
    await need(her, ["religion", "languages", "goal"]);
    assert.equal(await found(her, him), true);
    assert.equal(await found(her, unknown), false, "missing points can't meet a must-have");
    await need(her, ["education"]);
    assert.equal(await found(her, him), false, "a bachelor's isn't a master's");
    assert.equal(await found(him, her), false, "her must-haves count when he's searching too");
    await need(her, ["height"], { pref_height_min: 170, pref_height_max: 185 });
    assert.equal(await found(her, him), true);
    await need(her, ["height"], { pref_height_min: 181, pref_height_max: 185 });
    assert.equal(await found(her, him), false);
    await need(her, ["religion"], { religion: "hinduism" });
    assert.equal(await found(her, him), false);
  });

  await step("the selfie can be skipped, done later, and profiles can be deleted", async () => {
    const { data } = await admin.auth.admin.createUser({ email: `e2e-${randomUUID()}@example.com`, password: "skip-" + uid, email_confirm: true });
    const id = data.user.id;
    created.push(id);
    const s = session();
    const { data: signedIn } = await s.db.auth.signInWithPassword({ email: data.user.email, password: "skip-" + uid });
    assert.equal(signedIn.user.id, id);
    assert.equal((await session().call("/api/me", null, "DELETE")).status, 401, "signed out");
    assert.ifError((await s.db.from("profiles").insert({ ...basics, id })).error);
    assert.equal((await s.call("/api/details", details, "PUT")).status, 200);
    assert.equal((await s.call("/api/verify/skip", null, "POST")).status, 409, "photos first");
    for (const n of ["photo1.jpg", "photo2.jpg"]) {
      const photo = randomUUID();
      const paths = { path_display: `${id}/${photo}_1080.jpg`, path_thumb: `${id}/${photo}_320.jpg` };
      for (const p of Object.values(paths)) assert.ifError((await s.db.storage.from("photos").upload(p, img(n), { contentType: "image/jpeg" })).error);
      assert.equal((await s.call("/api/photos/register", paths)).status, 200);
    }
    const row = async () => (await admin.from("profiles").select("*").eq("id", id).maybeSingle()).data;
    assert.equal((await s.call("/api/verify/skip", null, "POST")).status, 200);
    assert.deepEqual([(await row()).status, (await row()).badge_photo_verified], ["questions", false], "no badge");
    assert.equal((await s.call("/api/verify/skip", null, "POST")).status, 409, "only once");
    assert.equal((await s.call("/api/me")).json.next, "/onboarding/questions");
    const late = await s.call("/api/verify", { selfie: img("selfie.jpg").toString("base64"), detected_city: null });
    assert.equal(late.json.photo_badge, true, JSON.stringify(late.json));
    assert.equal((await row()).badge_photo_verified, true, "and the badge can still be earned");
    assert.equal((await s.call("/api/verify", { selfie: img("selfie.jpg").toString("base64"), detected_city: null })).status, 409, "once verified it's done");
    assert.equal((await s.call("/api/me", null, "DELETE")).status, 200);
    assert.equal(await row(), null);
    assert.equal((await admin.storage.from("photos").list(id)).data.length, 0, "photo files are gone");
    assert.ok((await admin.auth.admin.getUserById(id)).error, "and so is the account");
    assert.ok(await state(), "nobody else is touched");
  });

  const judge = session();
  await step("judge pass", async () => {
    assert.equal((await judge.call("/api/judge/redeem", { code: "NOPE", terms: true, basics })).status, 403);
    assert.equal((await judge.call("/api/judge/redeem", { code: judgePass.code, basics })).status, 400, "terms needed");
    const before = (await admin.from("judge_passes").select("uses_left").eq("code", judgePass.code).single()).data; // another test may use the pass too
    const r = await judge.call("/api/judge/redeem", { code: judgePass.code.toLowerCase(), terms: true, basics });
    assert.equal(r.status, 200, JSON.stringify(r.json));
    const me = (await judge.call("/api/me")).json;
    created.push(me.profile.id);
    assert.equal(me.profile.is_judge, true);
    assert.equal(me.next, "/onboarding/details");
    const after = (await admin.from("judge_passes").select("uses_left").eq("code", judgePass.code).single()).data;
    assert.equal(after.uses_left, before.uses_left - 1);
  });
  console.log("ALL PASSED");
} finally {
  for (const id of created) {
    const { data } = await admin.storage.from("photos").list(id);
    if (data?.length) await admin.storage.from("photos").remove(data.map((f) => `${id}/${f.name}`));
    await admin.auth.admin.deleteUser(id);
  }
  await admin.from("judge_passes").update({ uses_left: judgePass.uses_left }).eq("code", judgePass.code);
  console.log(`cleaned up ${created.length} test accounts`);
}
