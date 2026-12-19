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
  await step("answers save", async () => {
    const { data } = await db.from("question_bank").select("id");
    assert.equal(data.length, 2);
    const row = { user_id: uid, question_id: "first_date_topic", value: { text: "Chai" } };
    assert.ifError((await db.from("answers").upsert(row)).error);
    assert.ifError((await db.from("answers").upsert({ ...row, value: { text: "Coffee" } })).error);
  });
  await step("vibe profile", async () => {
    const saved = async () => (await admin.from("personalities").select("*").eq("user_id", uid).maybeSingle()).data;
    const answer = (question_id, value) => db.from("answers").upsert({ user_id: uid, question_id, value }).then((r) => assert.ifError(r.error));
    const complete = () => call("/api/answers/complete", null, "POST");
    assert.equal((await complete()).status, 400, "missing answer");
    await answer("briefcase", ["umbrella", "novel", "map", "plant", "not-an-option"]);
    assert.equal((await complete()).status, 400, "made-up option");
    assert.equal(await saved(), null);
    await answer("briefcase", ["umbrella", "novel", "map", "plant", "camera"]);
    const r = await complete();
    assert.equal(r.status, 200, JSON.stringify(r.json));
    console.log("   ", JSON.stringify(r.json));
    const first = await saved();
    assert.notEqual(first.llm_model, "template", "Gemma answered");
    assert.equal(r.json.ready, true);
    assert.doesNotMatch(r.json.traits.talking_points.join(" "), /\bpack|for an hour/i, "talking points don't repeat the questions");
    assert.equal(JSON.parse(first.embedding).length, 768);
    await answer("briefcase", ["camera", "plant", "map", "novel", "umbrella"]);
    assert.equal((await complete()).status, 200);
    assert.equal((await saved()).updated_at, first.updated_at, "same answers reuse the saved profile");
    const own = await db.from("personalities").select("summary").eq("user_id", uid).single();
    assert.equal(own.data.summary, first.summary);
    await db.from("personalities").update({ summary: "hacked" }).eq("user_id", uid);
    assert.equal((await saved()).summary, first.summary, "browser can't edit it");
  });

  await step("everything locks once sign-up is finished", async () => {
    const me = (await call("/api/me")).json;
    assert.equal(me.signup_open, false);
    assert.equal((await call("/api/basics", { ...basics, display_name: "Too Late" }, "PUT")).status, 409);
    assert.equal((await call(`/api/photos/${me.photos[0].id}`, null, "DELETE")).status, 409);
    assert.equal((await call("/api/photos/register", await upload("photo1.jpg"))).status, 409);
    assert.equal((await state()).badge_photo_verified, true);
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
    assert.equal(me.next, "/onboarding/questions");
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
