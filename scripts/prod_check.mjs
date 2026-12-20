// Production check: pages, routing, error handling, security and leaked secrets, against any address.
// Safe to run against the live site: it never calls an AI model, creates one test account and deletes it.
// Usage (from apps/web):
//   node --env-file=.env.local ../../scripts/prod_check.mjs                                  localhost:3000
//   APP_URL=https://brewmanceapp.vercel.app node --env-file=.env.local ../../scripts/prod_check.mjs
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { createRequire } from "node:module";
import { join } from "node:path";

const require = createRequire(join(process.cwd(), "package.json"));
const { createServerClient } = require("@supabase/ssr");
const { createClient } = require("@supabase/supabase-js");

const APP = (process.env.APP_URL ?? "http://localhost:3000").replace(/\/$/, "");
const URL_ = process.env.NEXT_PUBLIC_SUPABASE_URL;
const ANON = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const admin = createClient(URL_, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const live = APP.startsWith("https://");
let failed = 0;
const created = [];

async function step(name, fn) {
  const t = Date.now();
  try {
    const note = await fn();
    console.log(`ok    ${name} (${((Date.now() - t) / 1000).toFixed(1)}s)${note ? `: ${note}` : ""}`);
  } catch (e) {
    failed++;
    console.log(`FAIL  ${name}: ${e.message.split("\n")[0]}`);
  }
}
const get = (path, init = {}) => fetch(APP + path, { redirect: "manual", ...init });

/** A signed-in session for the app's API, like a browser's cookies. */
async function signedIn(email, password) {
  const jar = new Map();
  const db = createServerClient(URL_, ANON, {
    cookies: { getAll: () => [...jar].map(([name, value]) => ({ name, value })), setAll: (l) => l.forEach((c) => (c.value ? jar.set(c.name, c.value) : jar.delete(c.name))) },
  });
  const { error } = await db.auth.signInWithPassword({ email, password });
  if (error) throw error;
  const cookie = () => [...jar].map(([k, v]) => `${k}=${v}`).join("; ");
  const call = (path, { method = "GET", body, raw } = {}) =>
    get(path, { method, headers: { cookie: cookie(), ...(body !== undefined ? { "content-type": "application/json" } : {}) }, body: raw ?? (body !== undefined ? JSON.stringify(body) : undefined) });
  return { db, call };
}

console.log(`Checking ${APP}\n`);
try {
  // ---------- Pages ----------
  await step("public pages load", async () => {
    const slow = [];
    for (const path of ["/", "/auth", "/auth/forgot", "/judge", "/privacy", "/terms"]) {
      const t = Date.now();
      const res = await get(path);
      assert.equal(res.status, 200, `${path} gave ${res.status}`);
      const html = await res.text();
      assert.match(html, /<title>[^<]*Brewmance/i, `${path} has no Brewmance title`);
      slow.push(`${path} ${Date.now() - t}ms`);
    }
    return slow.join(", ");
  });

  await step("signed-out visitors are sent to sign-in from every private page", async () => {
    for (const path of ["/start", "/onboarding/basics", "/onboarding/questions", "/match", "/match/brain", "/chat", "/me", "/booking", "/date/feedback"]) {
      const res = await get(path);
      assert.ok([302, 303, 307, 308].includes(res.status), `${path} gave ${res.status}`);
      assert.match(res.headers.get("location") ?? "", /\/auth/, `${path} redirected to ${res.headers.get("location")}`);
    }
  });

  await step("unknown page is a real 404", async () => {
    assert.equal((await get("/this-page-does-not-exist")).status, 404);
  });

  // ---------- API without a session ----------
  await step("every private API refuses a signed-out caller (401, never 500)", async () => {
    const calls = [
      ["GET", "/api/me"], ["DELETE", "/api/me"], ["GET", "/api/basics"], ["PUT", "/api/basics"], ["GET", "/api/details"], ["PUT", "/api/details"],
      ["POST", "/api/answers/complete"], ["GET", "/api/match"], ["POST", "/api/match/start"], ["POST", "/api/match/pick"], ["POST", "/api/match/reveal"],
      ["POST", "/api/match/respond"], ["GET", "/api/match/brain"], ["GET", "/api/chat"], ["POST", "/api/chat/send"], ["POST", "/api/chat/unmatch"], ["POST", "/api/chat/block"], ["POST", "/api/chat/report"], ["GET", "/api/booking"], ["POST", "/api/booking/propose"], ["POST", "/api/booking/respond"], ["POST", "/api/booking/cancel"], ["POST", "/api/ml/wake"], ["POST", "/api/photos/register"], ["POST", "/api/verify"], ["POST", "/api/verify/skip"],
    ];
    const wrong = [];
    for (const [method, path] of calls) {
      const res = await get(path, { method, headers: { "content-type": "application/json" }, body: method === "GET" ? undefined : "{}" });
      if (![401, 404, 405].includes(res.status)) wrong.push(`${method} ${path} → ${res.status}`);
    }
    assert.deepEqual(wrong, []);
  });

  await step("the keep-awake cron needs its secret", async () => {
    assert.equal((await get("/api/cron/keep-awake")).status, 401);
    assert.equal((await get("/api/cron/keep-awake", { headers: { authorization: "Bearer guess" } })).status, 401);
  });

  await step("cities are public and small", async () => {
    const res = await get("/api/cities");
    assert.equal(res.status, 200);
    const list = await res.json();
    assert.ok(Array.isArray(list) && list.length > 0 && list.every((c) => c.id && c.name && Object.keys(c).length === 2));
    return list.map((c) => c.name).join(", ");
  });

  await step("a wrong judge pass is refused", async () => {
    const res = await get("/api/judge/redeem", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ terms: true, code: "not-a-real-pass", basics: { display_name: "Prod Check", claimed_dob: "1990-01-01", gender: "male", seeking: "female", pref_age_min: 20, pref_age_max: 40, city_id: 1 } }) });
    assert.equal(res.status, 403);
  });

  // ---------- Leaked secrets ----------
  await step("no server secret reaches the browser", async () => {
    const secrets = ["SUPABASE_SERVICE_ROLE_KEY", "GROQ_API_KEY", "GROQ_API_KEY_2", "GEMINI_API_KEY", "GEMINI_API_KEY_2", "ML_SERVICE_KEY", "CRON_SECRET"].map((k) => [k, process.env[k]]).filter(([, v]) => v && v.length > 8);
    const pages = await Promise.all(["/", "/auth", "/judge"].map(async (p) => (await get(p)).text()));
    const scripts = new Set(pages.flatMap((h) => [...h.matchAll(/\/_next\/static\/[^"'\s)]+\.js/g)].map((m) => m[0])));
    const bodies = [...pages, ...(await Promise.all([...scripts].map(async (s) => (await get(s)).text())))];
    for (const [name, value] of secrets) assert.ok(!bodies.some((b) => b.includes(value)), `${name} is in the page or its scripts`);
    assert.ok(!bodies.some((b) => /sb_secret_[A-Za-z0-9_-]{20}|gsk_[A-Za-z0-9]{20}|"role":"service_role"/.test(b)), "a secret-looking string is in the scripts");
    return `${scripts.size} scripts and 3 pages scanned for ${secrets.length} secrets`;
  });

  await step("security headers", async () => {
    const res = await get("/");
    const notes = [];
    if (live) assert.match(res.headers.get("strict-transport-security") ?? "", /max-age/, "no HSTS on the live site");
    if (res.headers.get("x-powered-by")) notes.push(`x-powered-by: ${res.headers.get("x-powered-by")} (harmless, could be hidden)`);
    const js = [...(await res.text()).matchAll(/\/_next\/static\/[^"'\s)]+\.js/g)][0]?.[0];
    if (js) assert.match((await get(js)).headers.get("cache-control") ?? "", /immutable/, "scripts aren't cached");
    return notes.join("; ") || "HSTS (live only) and long-lived script caching";
  });

  // ---------- Signed in ----------
  const email = `prod-check-${randomBytes(5).toString("hex")}@example.com`;
  const password = randomBytes(18).toString("hex");
  const { user } = (await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { terms_accepted_at: new Date().toISOString() } })).data;
  created.push(user.id);
  const me = await signedIn(email, password);
  const other = (await admin.from("profiles").select("id").eq("is_demo", true).limit(1).single()).data.id;

  await step("bad input is a 400 with a message, never a 500", async () => {
    const cases = [
      ["PUT", "/api/basics", "not json"],
      ["PUT", "/api/basics", JSON.stringify({ display_name: "" })],
      ["PUT", "/api/basics", JSON.stringify({ display_name: "A".repeat(5000), claimed_dob: "1990-01-01", gender: "male", seeking: "female", pref_age_min: 20, pref_age_max: 40, city_id: 1 })],
      ["PUT", "/api/basics", JSON.stringify({ display_name: "Kid", claimed_dob: `${new Date().getFullYear() - 15}-01-01`, gender: "male", seeking: "female", pref_age_min: 18, pref_age_max: 40, city_id: 1 })],
      ["PUT", "/api/basics", JSON.stringify({ display_name: "X", claimed_dob: "1990-01-01", gender: "male", seeking: "female", pref_age_min: 20, pref_age_max: 40, city_id: 99999 })],
      ["POST", "/api/match/pick", JSON.stringify({ run_id: "not-a-uuid" })],
      ["POST", "/api/match/pick", JSON.stringify({ run_id: "00000000-0000-0000-0000-000000000000" })],
      ["POST", "/api/match/respond", JSON.stringify({ answer: "maybe" })],
    ];
    const wrong = [];
    for (const [method, path, raw] of cases) {
      const res = await me.call(path, { method, raw });
      const body = await res.json().catch(() => null);
      if (res.status >= 500 || res.status < 400 || !body?.error) wrong.push(`${method} ${path} ${raw.slice(0, 40)} → ${res.status} ${JSON.stringify(body)?.slice(0, 80)}`);
    }
    assert.deepEqual(wrong, []);
  });

  await step("a person with no profile is routed to sign-up, not shown an error", async () => {
    const res = await me.call("/api/me");
    assert.ok([200, 404].includes(res.status), `GET /api/me gave ${res.status}`);
    const page = await me.call("/start");
    assert.ok([200, 307, 308].includes(page.status), `/start gave ${page.status}`);
  });

  await step("the judges' brain view is a 404 for everyone else", async () => {
    assert.equal((await me.call("/match/brain")).status, 404);
    assert.equal((await me.call("/api/match/brain?run_id=00000000-0000-0000-0000-000000000000")).status, 404);
  });

  // Give the test person a profile so the database rules have something to protect.
  await admin.from("profiles").insert({ id: user.id, display_name: "Prod check", claimed_dob: "1995-01-01", gender: "male", seeking: "female", pref_age_min: 20, pref_age_max: 40, city_id: 1, status: "questions" });

  await step("the browser can't award itself badges, status or matches (trust writes are server-only)", async () => {
    const db = me.db;
    for (const change of [{ badge_photo_verified: true }, { status: "waiting" }, { is_judge: true }, { is_demo: true }]) {
      await db.from("profiles").update(change).eq("id", user.id);
      const after = (await admin.from("profiles").select("*").eq("id", user.id).single()).data;
      const [key, value] = Object.entries(change)[0];
      assert.notEqual(after[key], value, `the browser set ${key}`);
    }
    const match = await db.from("matches").insert({ user_a: user.id, user_b: other, score: 1, trigger: "manual" });
    assert.ok(match.error, "the browser created a match");
    const p = await db.from("personalities").upsert({ user_id: user.id, summary: "x", traits: {}, answers_hash: "x", prompt_version: "x", llm_model: "x", embed_model: "x" });
    assert.ok(p.error, "the browser wrote its own vibe profile");
  });

  await step("the browser can't read other people's private data", async () => {
    const db = me.db;
    const leaks = [];
    for (const table of ["profiles", "profile_details", "answers", "personalities", "matches", "match_breakdowns", "match_runs", "judge_passes", "verifications", "messages", "blocks", "reports"]) {
      const { data } = await db.from(table).select("*").limit(50);
      const theirs = (data ?? []).filter((r) => ![r.id, r.user_id, r.user_a, r.user_b, r.sender_id, r.blocker_id, r.reporter_id].includes(user.id));
      if (theirs.length) leaks.push(`${table}: ${theirs.length} rows`);
    }
    const photos = await db.storage.from("photos").list(other);
    if (photos.data?.length) leaks.push(`photos/${other}: ${photos.data.length} files`);
    const dob = await db.from("profiles").select("claimed_dob").eq("id", user.id);
    if (dob.data?.[0]?.claimed_dob) leaks.push("profiles.claimed_dob is readable from the browser");
    assert.deepEqual(leaks, []);
  });

  await step("someone else's photo can't be deleted through the API", async () => {
    const photo = (await admin.from("photos").select("id").eq("user_id", other).limit(1).maybeSingle()).data;
    if (!photo) return "no demo photo to try";
    const res = await me.call(`/api/photos/${photo.id}`, { method: "DELETE" });
    assert.ok(res.status >= 400 && res.status < 500, `gave ${res.status}`);
    assert.ok((await admin.from("photos").select("id").eq("id", photo.id).maybeSingle()).data, "the photo is gone");
  });
} finally {
  for (const id of created) await admin.auth.admin.deleteUser(id);
  console.log(`\ncleaned up ${created.length} test account(s)`);
  console.log(failed ? `${failed} FAILED` : "ALL PASSED");
  process.exitCode = failed ? 1 : 0;
}
