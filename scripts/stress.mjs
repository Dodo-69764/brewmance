// Stress test: how the app holds up under many people at once, and whether matching stays correct
// when they race. Never calls an AI model. Creates test accounts and deletes them; restores the demo
// profiles' status afterwards.
// Usage (from apps/web):
//   node --env-file=.env.local ../../scripts/stress.mjs [load|race|all]        against localhost:3000
//   APP_URL=https://brewmanceapp.vercel.app node --env-file=.env.local ../../scripts/stress.mjs all
// STRESS_LEVELS=10,25,50,100 and STRESS_SECONDS=10 change the load steps.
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
const LEVELS = (process.env.STRESS_LEVELS ?? "10,25,50,100").split(",").map(Number);
const SECONDS = Number(process.env.STRESS_SECONDS ?? 10);
const mode = process.argv[2] ?? "all";
const created = [];
let problems = 0;

const must = ({ data, error }, what) => {
  if (error) throw new Error(`${what}: ${error.message}`);
  return data;
};

/** A test person who can sign in. Copies a demo's answers and vibe profile, so no AI is needed. */
async function tester(from, extra = {}) {
  const email = `stress-${randomBytes(5).toString("hex")}@example.com`;
  const password = randomBytes(18).toString("hex");
  const { user } = must(await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { terms_accepted_at: new Date().toISOString() } }), "create");
  created.push(user.id);
  if (from) {
    const { id, created_at, updated_at, waiting_since, ...profile } = must(await admin.from("profiles").select("*").eq("id", from).single(), "profile");
    must(await admin.from("profiles").insert({ ...profile, id: user.id, display_name: "Stress test", is_demo: false, is_judge: false, status: "waiting", ...extra }), "profile");
    const { user_id: _d, ...details } = must(await admin.from("profile_details").select("*").eq("user_id", from).single(), "details");
    must(await admin.from("profile_details").insert({ ...details, user_id: user.id }), "details");
    const { user_id: _p, ...vibe } = must(await admin.from("personalities").select("*").eq("user_id", from).single(), "vibe");
    must(await admin.from("personalities").insert({ ...vibe, user_id: user.id }), "vibe");
  }
  const jar = new Map();
  const db = createServerClient(URL_, ANON, { cookies: { getAll: () => [...jar].map(([name, value]) => ({ name, value })), setAll: (l) => l.forEach((c) => (c.value ? jar.set(c.name, c.value) : jar.delete(c.name))) } });
  must(await db.auth.signInWithPassword({ email, password }), "sign in");
  const cookie = [...jar].map(([k, v]) => `${k}=${v}`).join("; ");
  return { id: user.id, cookie };
}

const pct = (sorted, p) => sorted[Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))] ?? 0;

/** Keeps `level` requests in flight for SECONDS and reports throughput, latency and errors. */
async function load(name, makeRequest) {
  console.log(`\n${name}`);
  for (const level of LEVELS) {
    const times = [];
    const codes = {};
    const end = Date.now() + SECONDS * 1000;
    const worker = async () => {
      while (Date.now() < end) {
        const t = performance.now();
        let code;
        try {
          const res = await makeRequest();
          await res.arrayBuffer();
          code = res.status;
        } catch (e) {
          code = e.name === "TimeoutError" ? "timeout" : "network";
        }
        times.push(performance.now() - t);
        codes[code] = (codes[code] ?? 0) + 1;
      }
    };
    await Promise.all(Array.from({ length: level }, worker));
    times.sort((a, b) => a - b);
    const bad = Object.entries(codes).filter(([c]) => !/^[23]/.test(c)).reduce((n, [, v]) => n + v, 0);
    const rate = (bad / times.length) * 100;
    if (rate > 1) problems++;
    console.log(
      `  ${String(level).padStart(3)} at once: ${String(Math.round(times.length / SECONDS)).padStart(4)} req/s · p50 ${Math.round(pct(times, 50))} ms · p95 ${Math.round(pct(times, 95))} ms · p99 ${Math.round(pct(times, 99))} ms · errors ${rate.toFixed(1)}% ${bad ? JSON.stringify(codes) : ""}`,
    );
  }
}
const timeout = () => AbortSignal.timeout(30_000);

console.log(`Stress testing ${APP} (${LEVELS.join(", ")} at once, ${SECONDS}s each)`);
const demos = must(await admin.from("profiles").select("id, display_name, status, gender, seeking, city_id, is_demo").eq("is_demo", true), "demos");
const before = Object.fromEntries(demos.map((d) => [d.id, d.status]));
try {
  if (mode === "load" || mode === "all") {
    const people = await Promise.all(Array.from({ length: 5 }, () => tester(null)));
    const anyone = () => people[Math.floor(Math.random() * people.length)];
    const landing = await (await fetch(APP + "/")).text();
    const script = landing.match(/\/_next\/static\/[^"'\s)]+\.js/)?.[0];

    await load("Landing page (server-rendered HTML)", () => fetch(APP + "/", { signal: timeout() }));
    if (script) await load("A script file (cached at the edge on Vercel)", () => fetch(APP + script, { signal: timeout() }));
    await load("Cities API (one database read)", () => fetch(APP + "/api/cities", { signal: timeout() }));
    await load("Signed in: GET /api/me (session check + database)", () => fetch(APP + "/api/me", { headers: { cookie: anyone().cookie }, signal: timeout() }));
    await load("Signed in: the /me page (proxy, session and server rendering)", () => fetch(APP + "/me", { headers: { cookie: anyone().cookie }, redirect: "manual", signal: timeout() }));
  }

  if (mode === "race" || mode === "all") {
    console.log("\nRace tests (matching must stay correct when people act at the same moment)");
    // Islamabad men seeking women, copied from the demo Hamza. Their only free candidates must be demo profiles.
    const hamza = demos.find((d) => d.display_name === "Hamza");
    const racers = await Promise.all(Array.from({ length: 8 }, () => tester(hamza.id)));

    const pool = must(await admin.rpc("gate_candidates", { p_user: racers[0].id }), "gate").map((r) => r.candidate_id);
    const real = pool.filter((id) => !demos.some((d) => d.id === id));
    if (!pool.length) console.log("  skipped: nobody free for them to race for");
    else if (real.length) console.log(`  skipped: ${real.length} real people are in the pool, and tests never match real people`);
    else {
      const names = pool.map((id) => demos.find((d) => d.id === id).display_name);
      const call = (r, path, body) => fetch(APP + path, { method: "POST", headers: { cookie: r.cookie, "content-type": "application/json" }, body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(90_000) }).then(async (res) => ({ status: res.status, json: await res.json().catch(() => null) }));

      // 1. One person clicks "Find my match" ten times at once, then the page's pick step fires ten times at once.
      const clicks = await Promise.all(Array.from({ length: 10 }, () => call(racers[0], "/api/match/start")));
      const runs = must(await admin.from("match_runs").select("id").eq("user_id", racers[0].id), "runs");
      const sameRun = new Set(clicks.map((c) => c.json?.run_id)).size === 1;
      const picks = await Promise.all(Array.from({ length: 10 }, () => call(racers[0], "/api/match/pick", { run_id: clicks[0].json?.run_id })));
      const mine = must(await admin.from("matches").select("id").or(`user_a.eq.${racers[0].id},user_b.eq.${racers[0].id}`), "matches");
      const finalRun = must(await admin.from("match_runs").select("step").eq("user_id", racers[0].id), "runs");
      const crashed = [...clicks, ...picks].filter((c) => c.status >= 500).length;
      const pickSteps = [...new Set(picks.map((p) => p.json?.step))];
      const ok1 = crashed === 0 && runs.length === 1 && sameRun && mine.length === 1 && finalRun.length === 1 && finalRun[0].step === "picked" && pickSteps.length === 1 && pickSteps[0] === "picked";
      if (!ok1) problems++;
      console.log(`  ${ok1 ? "ok  " : "FAIL"} ten clicks make one run (${runs.length} runs, same run for all: ${sameRun}); ten picks make one match (${mine.length} matches, every click saw "${pickSteps.join("/")}", run ends "${finalRun.map((r) => r.step).join("/")}"), server errors: ${crashed}`);
      // Free the profile again for the next race.
      await admin.auth.admin.deleteUser(racers[0].id);
      for (const id of pool) await admin.from("profiles").update({ status: before[id] }).eq("id", id);
      racers.shift();

      // 2. Seven people race for the same free profile(s).
      const t = Date.now();
      const results = await Promise.all(
        racers.map(async (r) => {
          const start = await call(r, "/api/match/start");
          if (start.status !== 200) return { stage: "start", ...start };
          if (start.json.step !== "scored") return { stage: "start", ...start };
          const pick = await call(r, "/api/match/pick", { run_id: start.json.run_id });
          return { stage: "pick", ...pick };
        }),
      );
      const ids = racers.map((r) => r.id);
      const matches = must(await admin.from("matches").select("user_a, user_b, status").or(ids.map((i) => `user_a.eq.${i},user_b.eq.${i}`).join(",")), "matches");
      const active = matches.filter((m) => ["proposed", "accepted", "booked"].includes(m.status));
      const partners = active.map((m) => (ids.includes(m.user_a) ? m.user_b : m.user_a));
      const doubled = partners.length !== new Set(partners).size;
      const errors = results.filter((r) => r.status >= 500);
      const ok2 = !doubled && errors.length === 0 && active.length <= pool.length && active.length >= 1;
      if (!ok2) problems++;
      console.log(`  ${ok2 ? "ok  " : "FAIL"} ${racers.length} people raced for ${pool.length} free profile(s) (${names.join(", ")}): ${active.length} matched, nobody matched twice: ${!doubled}, server errors: ${errors.length}, ${((Date.now() - t) / 1000).toFixed(1)}s`);
      for (const r of results.filter((x) => x.status >= 400)) console.log(`       ${r.stage} → ${r.status} ${JSON.stringify(r.json).slice(0, 120)}`);
      const steps = results.map((r) => r.json?.step ?? r.status).reduce((a, s) => ({ ...a, [s]: (a[s] ?? 0) + 1 }), {});
      console.log(`       outcomes: ${JSON.stringify(steps)}`);
    }
  }
} finally {
  for (const id of created) await admin.auth.admin.deleteUser(id);
  for (const [id, status] of Object.entries(before)) await admin.from("profiles").update({ status }).eq("id", id);
  console.log(`\ncleaned up ${created.length} test accounts; demo profiles restored`);
  console.log(problems ? `${problems} PROBLEM(S)` : "NO PROBLEMS");
  process.exitCode = problems ? 1 : 0;
}
