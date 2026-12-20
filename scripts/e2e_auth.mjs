// Browser test of sign-in, routing, password reset and cache clearing.
// Uses the real Supabase project and deletes the accounts it creates.
// Needs the app on :3000, Chrome, and playwright-core (npm i --no-save playwright-core).
// Usage (from apps/web): node --env-file=.env.local ../../scripts/e2e_auth.mjs [screenshot-folder]
import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { createRequire } from "node:module";
import { join } from "node:path";

const require = createRequire(join(process.cwd(), "package.json"));
const { createClient } = require("@supabase/supabase-js");
const { chromium } = createRequire(join(process.env.PLAYWRIGHT_FROM ?? process.cwd(), "package.json"))("playwright-core");

const APP = process.env.APP_URL ?? "http://localhost:3000";
const shots = process.argv[2];
const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const pass = () => randomBytes(12).toString("hex");
const created = new Set();
const judgePass = (await admin.from("judge_passes").select("*").limit(1).single()).data;
const basics = { display_name: "E2E Auth", claimed_dob: "1990-01-01", gender: "female", seeking: "male", pref_age_min: 25, pref_age_max: 60, city_id: 1 };
const details = { height_cm: 165, education: "masters", occupation: "Teacher", religion: "islam", languages: ["urdu"], goal: "marriage", must_haves: [] };

async function account(profile, meta = { terms_accepted_at: "test" }) {
  const creds = { email: `e2e-${randomUUID()}@example.com`, password: pass() };
  const { data, error } = await admin.auth.admin.createUser({ ...creds, email_confirm: true, user_metadata: meta });
  assert.ifError(error);
  created.add(data.user.id);
  if (profile) {
    assert.ifError((await admin.from("profiles").insert({ ...basics, ...profile, id: data.user.id })).error);
    assert.ifError((await admin.from("profile_details").insert({ ...details, user_id: data.user.id })).error);
  }
  return { ...creds, id: data.user.id };
}

const browser = await chromium.launch({ channel: "chrome", args: ["--host-resolver-rules=MAP laptop.test 127.0.0.1"] });
const problems = [];
let shot = 0;
async function open() {
  const context = await browser.newContext({ viewport: { width: 1366, height: 768 }, baseURL: APP });
  const page = await context.newPage();
  page.setDefaultTimeout(15000);
  page.on("pageerror", (e) => problems.push(e.message.slice(0, 200)));
  return { context, page };
}
const snap = async (page, name) => shots && page.screenshot({ path: join(shots, `${++shot}-${name}.png`), fullPage: true });
const at = (page, path) => page.waitForURL((u) => u.pathname === path);
async function signIn(page, { email, password }, from = "/auth") {
  await page.goto(from);
  await page.getByRole("button", { name: "Sign in", exact: true }).first().click();
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.locator("form button[type=submit]").click();
}
// STEPS="judge|reset" runs only matching steps, so slow runs can be split and run side by side.
const only = process.env.STEPS && new RegExp(process.env.STEPS);
const skip = process.env.SKIP && new RegExp(process.env.SKIP);
async function step(name, fn) {
  if ((only && !only.test(name)) || skip?.test(name)) return;
  const t = Date.now();
  const { context, page } = await open();
  try {
    await fn(page, context);
    console.log(`ok  ${name} (${((Date.now() - t) / 1000).toFixed(1)}s)`);
  } catch (e) {
    await snap(page, "failure");
    throw new Error(`${name}: ${e.message}`);
  } finally {
    await context.close();
  }
}

try {
  await step("signed-out visitors go to /auth with the page they wanted", async (page) => {
    for (const p of ["/onboarding/basics", "/match", "/booking", "/me", "/date/feedback", "/blocked"]) {
      await page.goto(p);
      const u = new URL(page.url());
      assert.equal(u.pathname + u.search, `/auth?next=${encodeURIComponent(p)}`);
    }
    for (const p of ["/", "/terms", "/privacy", "/judge", "/auth/forgot"]) {
      await page.goto(p);
      assert.equal(new URL(page.url()).pathname, p);
      await page.locator("h1:visible").waitFor();
      await snap(page, p.replace(/\W+/g, "-"));
    }
  });

  await step("landing page buttons work at every width", async (page) => {
    for (const width of [360, 390, 768, 1024, 1280, 1568, 1920]) {
      await page.setViewportSize({ width, height: 800 });
      for (const [name, path] of [["Get started", "/auth"], ["I have a judge pass", "/judge"], ["Sign in", "/auth"], ["Find my match", "/auth"], ["Brewmance", "/"]]) {
        await page.goto("/");
        await page.getByRole("link", { name }).click({ timeout: 3000 });
        await at(page, path);
        if (name === "Sign in") await page.getByRole("heading", { name: "Welcome back" }).waitFor();
      }
    }
  });

  await step("the trains meet when you scroll down", async (page) => {
    await page.goto("/");
    const gap = () => page.evaluate(() => {
      const [a, b] = ["left", "right"].map((s) => document.querySelector(`[data-train=${s}]`).getBoundingClientRect());
      return b.left - a.right;
    });
    const before = await gap();
    await page.locator(".guard-hot:visible").first().waitFor();
    await page.evaluate(() => { const s = document.querySelector("section"); window.scrollTo(0, s.offsetHeight - window.innerHeight); });
    await page.locator(".platform-guard svg.guard-match").waitFor();
    assert.ok((await gap()) < before / 3, "trains are together");
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.locator(".platform-guard svg.guard-match").waitFor({ state: "detached" });

    // The sign on the platform leads through all three tickets.
    const opacity = (title) => page.getByRole("heading", { name: title }).evaluate((h) => Number(getComputedStyle(h.closest(".ticket")).opacity));
    for (const [sign, title] of [["Scroll to start the trains", "Answer a few odd questions"], ["Next stop: One match", "Get one match at a time"], ["Next stop: Coffee", "Meet for coffee"]]) {
      await page.getByRole("button", { name: sign }).click();
      await page.waitForFunction((t) => {
        const ticket = [...document.querySelectorAll(".ticket")].find((e) => e.textContent.includes(t));
        return Math.abs(Number(ticket.style.getPropertyValue("--y"))) < 0.01;
      }, title);
      assert.equal(await opacity(title), 1);
    }
    assert.equal(await opacity("Answer a few odd questions"), 0, "earlier tickets have left");

    // A ticket arrives whole, then tears into a left and a right half.
    const halfGap = (y) => page.locator(".ticket").last().evaluate((t, y) => {
      t.style.setProperty("--y", y);
      t.querySelectorAll(".ticket-half").forEach((half) => half.style.setProperty("--apart", Math.max(0, -y)));
      const [main, stub] = [".ticket-main", ".ticket-stub"].map((c) => t.querySelector(c).getBoundingClientRect());
      return Math.round(stub.left - main.right);
    }, y);
    assert.ok((await halfGap(0.6)) <= 0, "arrives whole");
    assert.equal(await halfGap(0), 0, "rests whole");
    assert.ok((await halfGap(-0.6)) > 100, "tears apart");
    await page.getByRole("button", { name: "Next stop: Your first date" }).click();
    await page.locator(".platform-guard svg.guard-match").waitFor();

    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.reload();
    for (const title of ["Answer a few odd questions", "Get one match at a time", "Meet for coffee"]) assert.equal(await opacity(title), 1, "all shown without animations");
  });

  const email = `e2e-${randomUUID()}@example.com`;
  await step("email sign-up needs the checkbox, then starts at basics", async (page) => {
    await page.goto("/auth");
    await page.getByLabel("Email").fill(email);
    const box = page.getByLabel("Password", { exact: true });
    await box.fill("short");
    await page.getByRole("button", { name: "Show password" }).click();
    assert.equal(await box.getAttribute("type"), "text");
    await page.getByRole("button", { name: "Create account" }).click();
    assert.equal(await box.evaluate((i) => i.validity.valid), false, "8 characters");
    await box.evaluate((i) => (i.value = ""));
    await box.fill(pass());
    await page.getByRole("button", { name: "Create account" }).click();
    assert.equal(await page.locator("[name=terms]").evaluate((i) => i.validity.valid), false, "checkbox required");
    await snap(page, "sign-up");
    await page.locator("[name=terms]:visible").check();
    await page.getByRole("button", { name: "Create account" }).click();
    await at(page, "/onboarding/basics");
    const { data } = await admin.auth.admin.listUsers({ perPage: 200 });
    const user = data.users.find((u) => u.email === email);
    created.add(user.id);
    assert.ok(user.user_metadata.terms_accepted_at);
    await page.getByLabel("First name").waitFor();
    assert.deepEqual(await page.locator("input[name=password]").evaluateAll((l) => l.map((i) => i.value).filter(Boolean)), [], "password cleared");
    assert.equal(await page.locator("[name=terms]:visible").count(), 0, "not asked twice");
  });

  await step("sign-up steps can be reopened and corrected", async (page) => {
    const back = () => page.locator("header:visible").getByText("Back").click();
    const name = page.getByLabel("First name");
    const next = () => page.getByRole("button", { name: "Continue" }).click();
    const user = await account(null);
    await signIn(page, user);
    await at(page, "/onboarding/basics");
    await name.fill("Sanaa");
    await page.getByLabel("Date of birth").fill("1995-05-05");
    await page.getByLabel("I am a").selectOption("female");
    await page.getByLabel("Looking for").selectOption("male");
    await page.getByLabel("City").selectOption("1");
    await next();
    await at(page, "/onboarding/details");
    await page.getByLabel("Faith or religion").waitFor();
    await next();
    await page.getByText("Please check the answers marked in red").waitFor();
    await page.getByLabel("What are you looking for?").selectOption("marriage");
    await page.getByLabel("Faith or religion").selectOption("unsaid");
    assert.equal(await page.getByLabel("Must-have: the same religion").isDisabled(), true);
    await page.getByLabel("Faith or religion").selectOption("hinduism");
    await page.getByLabel("Must-have: the same religion").check();
    await page.getByLabel("Education").selectOption("masters");
    await page.getByLabel("Your height").selectOption("165");
    await page.getByLabel("What do you do?").fill("Pilot");
    await page.getByLabel("Sindhi").check();
    await next();
    await at(page, "/onboarding/photos");
    await snap(page, "photos-back");
    await back();
    await at(page, "/onboarding/details");
    await page.waitForFunction(() => [...document.querySelectorAll("[name=occupation]")].some((i) => i.value === "Pilot" && i.checkVisibility()));
    assert.equal(await page.getByLabel("Must-have: the same religion").isChecked(), true);
    assert.equal(await page.getByLabel("Sindhi").isChecked(), true);
    await page.waitForTimeout(1500);
    assert.doesNotMatch(await page.evaluate(() => JSON.stringify(localStorage)), /hinduism/, "religion isn't saved on the device");
    await back();
    await at(page, "/onboarding/basics");
    await page.waitForFunction(() => [...document.querySelectorAll("[name=display_name]")].some((i) => i.value === "Sanaa" && i.checkVisibility()));
    assert.equal(await page.getByLabel("Date of birth").inputValue(), "1995-05-05");
    assert.equal(await page.getByLabel("City").inputValue(), "1");
    await page.waitForTimeout(1500);
    assert.doesNotMatch(await page.evaluate(() => JSON.stringify(localStorage)), /1995-05-05/, "date of birth isn't saved on the device");
    await name.fill("Sana");
    await next();
    await at(page, "/onboarding/photos");
    const profile = async () => (await admin.from("profiles").select("*").eq("id", user.id).single()).data;
    assert.equal((await profile()).display_name, "Sana");
    await page.goBack();
    await at(page, "/onboarding/basics");
    await name.waitFor();
    assert.equal(await name.inputValue(), "Sana", "the device's back button works too");

    await admin.from("profiles").update({ status: "questions", badge_photo_verified: true, badge_age_verified: true }).eq("id", user.id);
    await page.evaluate(() => localStorage.clear());
    await page.goto("/onboarding/questions");
    await back();
    await page.getByRole("heading", { name: "You're already verified" }).waitFor();
    await back();
    await page.getByText("You're verified with these photos").waitFor();
    await back();
    await at(page, "/onboarding/details");
    await page.locator("[name=occupation]:visible").waitFor();
    await back();
    await page.getByText("If you change your date of birth").waitFor();
    await snap(page, "basics-edit");
    await page.getByLabel("Date of birth").fill("1996-06-06");
    await next();
    await at(page, "/onboarding/photos");
    assert.deepEqual([(await profile()).status, (await profile()).badge_photo_verified], ["onboarding", false]);

    await admin.from("profiles").update({ status: "questions" }).eq("id", user.id);
    await admin.from("personalities").insert({ user_id: user.id, summary: "x".repeat(30), traits: {}, answers_hash: "x", prompt_version: "x", llm_model: "x", embed_model: "x" });
    await page.evaluate(() => localStorage.clear());
    await page.goto("/onboarding/questions");
    await back(); // a finished vibe profile doesn't close the earlier steps
    await at(page, "/onboarding/selfie");
    await page.goto("/me");
    await page.getByRole("link", { name: "Edit my sign-up" }).click();
    await at(page, "/onboarding/basics");

    await admin.from("profiles").update({ status: "waiting" }).eq("id", user.id);
    await page.evaluate(() => localStorage.clear());
    await page.goto("/onboarding/basics");
    await at(page, "/match"); // matching has started, so they're closed
  });

  await step("the briefcase, its scenes and the other questions", async (page) => {
    const user = await account({ status: "questions", badge_photo_verified: true });
    await signIn(page, user);
    await at(page, "/onboarding/questions");
    const pick = (name) => page.getByRole("button", { name, exact: true }).click();
    const nextButton = page.getByRole("button", { name: "Next", exact: true });
    const back = () => page.locator("header:visible").getByText("Back").click();
    const title = () => page.locator("h1:visible").innerText();
    const items = page.locator("button.item:visible"); // the cards are random, so go by place
    await items.first().waitFor();
    assert.equal(await items.count(), 20);
    const trip = await title();
    const names = (await items.allInnerTexts()).map((n) => n.trim());
    const bed = page.getByRole("group", { name: "In your briefcase" });
    for (const i of [0, 1, 2, 3]) await items.nth(i).click();
    assert.equal(await nextButton.isDisabled(), true, "four items aren't enough");
    await items.nth(4).click();
    await page.getByText("You'll play 2 scenes").waitFor();
    await page.getByRole("button", { name: `Take out ${names[4]}` }).click();
    await page.getByText("4 packed").waitFor();

    // Dragged in, it lies exactly where it was dropped. It can be moved, and dragged out again.
    const centre = async (locator) => { const r = await locator.boundingBox(); return [r.x + r.width / 2, r.y + r.height / 2]; };
    const drag = async (from, [x, y]) => { await page.mouse.move(...(await centre(from))); await page.mouse.down(); await page.mouse.move(x, y, { steps: 6 }); await page.mouse.up(); await page.waitForTimeout(500); };
    const inCase = page.getByRole("button", { name: `Take out ${names[4]}` });
    await items.nth(4).scrollIntoViewIfNeeded();
    const box = await bed.boundingBox();
    for (const [fx, fy, from] of [[0.3, 0.45, items.nth(4)], [0.75, 0.6, inCase]]) {
      const to = [box.x + box.width * fx, box.y + box.height * fy];
      await drag(from, to);
      const [x, y] = await centre(inCase);
      assert.ok(Math.hypot(x - to[0], y - to[1]) < 6, `dropped at ${to}, lies at ${[x, y]}`);
    }
    await drag(inCase, [box.x + box.width / 2, box.y + box.height + 200]);
    await page.getByText("4 packed").waitFor();
    for (const i of [4, 5, 6, 7, 8, 9]) await items.nth(i).click();
    await page.getByText("10 of 10 packed. You'll play 4 scenes").waitFor();
    assert.equal(await items.nth(10).isDisabled(), true, "ten is the limit");
    await nextButton.click();
    await page.getByText("Scene 1 of 4").waitFor();
    await page.reload(); // saved answers keep their cards
    await items.first().waitFor();
    assert.equal(await title(), trip, "the same question after a reload");
    await page.getByText("10 of 10 packed").waitFor();
    await nextButton.click();
    const asked = new Set();
    for (let i = 1; i <= 4; i++) {
      await page.getByText(`Scene ${i} of 4`).waitFor();
      asked.add(await title());
      assert.equal(await nextButton.isDisabled(), true);
      await pick(names[3]);
      await nextButton.click();
    }
    assert.equal(asked.size, 4, "four different scenes");
    await page.locator("li.topic").first().waitFor();
    for (let i = 4; i >= 1; i--) { await back(); await page.getByText(`Scene ${i} of 4`).waitFor(); }
    await back();
    await page.getByRole("button", { name: `Take out ${names[3]}` }).click(); // used in every scene, so unpacking it reopens them
    await nextButton.click();
    await page.getByText("Scene 1 of 4").waitFor();
    assert.equal(await nextButton.isDisabled(), true, "an unpacked item can't stay in a scene");
    for (let i = 1; i <= 4; i++) { await page.getByText(`Scene ${i} of 4`).waitFor(); await pick(names[2]); await nextButton.click(); }
    assert.equal(await nextButton.isDisabled(), true, "one topic is needed");
    // Topics: one open at a time, one is enough, all three are allowed, and each has a limit.
    const topics = page.locator("li.topic:visible");
    assert.equal(await topics.count(), 3);
    await page.getByText("this one's for your match").waitFor();
    const topic = (name) => topics.filter({ has: page.locator("button[aria-expanded] span.text-lg", { hasText: name }) });
    const hot = topic("Hot topic");
    await hot.locator("button[aria-expanded]").click();
    assert.equal(await page.getByRole("textbox").count(), 1, "one open at a time");
    const first = await hot.locator("label > span").innerText();
    await hot.getByRole("button", { name: "Ask me something else" }).click();
    assert.notEqual(await hot.locator("label > span").innerText(), first, "a new question");
    await hot.getByRole("textbox").fill("Chai beats coffee");
    await page.getByText("1 of 3 filled").waitFor();
    for (const name of ["Movies", "Political topic"]) {
      await topic(name).locator("button[aria-expanded]").click();
      await topic(name).getByRole("textbox").fill("x".repeat(400));
    }
    assert.equal((await topic("Political topic").getByRole("textbox").inputValue()).length, 280, "character limit");
    await page.getByText("3 of 3 filled").waitFor();
    await topic("Political topic").getByRole("button", { name: "Clear" }).click();
    await page.getByText("2 of 3 filled").waitFor();
    await topic("Movies").locator("button[aria-expanded]").click();
    await topic("Movies").getByRole("button", { name: "Clear" }).click();
    await page.getByText("1 of 3 filled").waitFor();
    await nextButton.click();
    await page.getByRole("button", { name: "Stargazing" }).waitFor();
    await pick("Stargazing");
    await nextButton.click();

    // Love coins: one dragged, the rest tapped, one taken back, then an empty-jars reset.
    const jars = page.locator("[data-jar]:visible");
    await jars.first().waitFor();
    assert.equal(await jars.count(), 10);
    const addTo = (n) => jars.nth(n).getByRole("button", { name: /Add 10$/ });
    const left = (n) => page.locator(".coin-tray:visible [role=status]", { hasText: new RegExp(`^${n}left$`) }).waitFor();
    await left(100);
    assert.equal(await nextButton.isDisabled(), true);
    await page.locator(".coin-tray:visible").scrollIntoViewIfNeeded();
    await page.mouse.move(...(await centre(page.locator(".coin-stack:visible svg").first())));
    await page.mouse.down();
    await page.mouse.move(...(await centre(jars.nth(0))), { steps: 6 });
    await page.mouse.up();
    await left(90);
    await jars.nth(0).getByRole("button", { name: /: 10 coins/ }).waitFor();
    for (let i = 0; i < 8; i++) await addTo(1).click();
    await left(10);
    assert.equal(await nextButton.isDisabled(), true, "every coin has to be spent");
    await addTo(2).click();
    await left(0);
    assert.equal(await addTo(3).isDisabled(), true, "nothing left to spend");
    assert.equal(await nextButton.isEnabled(), true);
    await jars.nth(1).getByRole("button", { name: /^Take 10 back/ }).click();
    await left(10);
    await addTo(3).click();
    await page.waitForTimeout(500);
    const hand = await jars.allInnerTexts();
    await nextButton.click();
    await page.locator(".station-sign:visible").waitFor();
    await page.getByRole("button", { name: "Back" }).click();
    await left(0);
    assert.deepEqual(await jars.allInnerTexts(), hand, "going back keeps the same jars and coins");
    await nextButton.click();

    // Red flag, green flag: one arm lifted, one clicked, the rest with buttons, then one flipped.
    const sign = page.locator(".station-sign:visible");
    const arm = (n) => page.locator("svg.conductor:visible .conductor-arm").nth(n).locator("circle");
    await sign.waitFor();
    const card = (await sign.innerText()).trim();
    const [hx, hy] = await centre(arm(0));
    await page.mouse.move(hx, hy);
    await page.mouse.down();
    await page.mouse.move(hx, hy - 25, { steps: 4 });
    await page.mouse.up();
    await page.waitForTimeout(800);
    await page.getByText("Card 1 of 6").waitFor(); // not high enough, so it drops again
    await page.mouse.move(...(await centre(arm(0))));
    await page.mouse.down();
    await page.mouse.move(hx + 20, hy - 130, { steps: 6 });
    await page.mouse.up();
    await page.getByText("Card 2 of 6").waitFor();
    await page.mouse.click(...(await centre(arm(1))));
    for (let i = 3; i <= 6; i++) {
      await page.getByText(`Card ${i} of 6`).waitFor();
      assert.equal(await nextButton.isDisabled(), true);
      await pick(i % 2 ? "Red flag" : "Green flag");
    }
    await page.getByText("All signals given").waitFor();
    const rows = await page.locator("main li:visible button").allInnerTexts();
    assert.match(rows[0], /Red flag/);
    assert.match(rows[1], /Green flag/);
    await page.getByRole("button", { name: `${card} Red flag` }).click();
    await page.getByRole("button", { name: `${card} Green flag` }).waitFor();
    await nextButton.click();

    // The phone: the label shows while sliding, opening everything and snoozing everything give opposite types.
    const note = page.locator(".note-in:visible");
    const play = async (way) => {
      for (let i = 1; i <= 8; i++) {
        await page.getByText(`Notification ${i} of 8`).waitFor();
        assert.equal(await nextButton.isDisabled(), true);
        if (i > 1) { await pick(way); continue; }
        await page.waitForTimeout(500);
        const r = await note.boundingBox();
        const [x, y, to] = [r.x + r.width / 2, r.y + 25, way === "Open" ? 60 : -60];
        await page.mouse.move(x, y);
        await page.mouse.down();
        await page.mouse.move(x + to, y, { steps: 5 });
        assert.equal(await note.locator("span", { hasText: new RegExp(`^${way}$`) }).first().evaluate((e) => getComputedStyle(e).opacity), "1", `${way} shows while sliding`);
        await page.mouse.move(x + to * 2, y, { steps: 5 });
        await page.mouse.up();
      }
      await page.getByText("Your type looks like").waitFor();
      return page.locator("main p[role=status]:visible").innerText();
    };
    const opened = await play("Open");
    assert.match(opened, /^E[SN][TF]J$/);
    await pick("Play again with new messages");
    const snoozed = await play("Snooze");
    assert.match(snoozed, /^I[SN][TF]P$/);
    await pick("Extrovert");
    await page.getByText(`E${snoozed.slice(1)}`, { exact: true }).waitFor();
    await nextButton.click();

    // The coffee plant: pours while it grows, then settles. A bean is a real answer, but only once they say so.
    const bean = page.getByRole("slider");
    await page.getByText("Slide the bean to water it").waitFor();
    assert.equal(await nextButton.isDisabled(), true);
    await pick("Unroasted bean");
    await page.getByText("haven't planted one yet").waitFor();
    assert.equal(await nextButton.isEnabled(), true);
    const track = await bean.boundingBox();
    await page.mouse.move(track.x + 22, track.y + track.height / 2);
    await page.mouse.down();
    await page.mouse.move(track.x + track.width - 5, track.y + track.height / 2, { steps: 6 });
    await page.mouse.up();
    assert.equal(await bean.inputValue(), "100");
    await page.getByText("years and years").waitFor();
    assert.equal(await page.locator(".plant-mug.is-pouring").count(), 1, "pours while it grows");
    await page.locator(".plant-settled .plant-cherry").nth(20).waitFor({ state: "attached" });
    assert.equal(await page.locator(".plant-mug.is-pouring").count(), 0, "stops when it has caught up");
    await page.getByRole("switch", { name: /Still brewing/ }).click();
    assert.equal(await page.locator(".plant-mug .steam, .plant-mug [class*=steam]").count() > 0, true, "steam");
    await pick("Young plant");
    assert.equal(await bean.inputValue(), "50");
    await nextButton.click();

    // The battery fills only while it's held.
    const battery = page.getByRole("slider");
    const level = async () => Number(await battery.getAttribute("aria-valuenow"));
    const finish = page.getByRole("button", { name: "Finish" });
    await pick("Quickly");
    assert.equal(await finish.isDisabled(), true, "it has to be charged first");
    await battery.scrollIntoViewIfNeeded();
    await page.mouse.move(...(await centre(battery)));
    await page.mouse.down();
    await page.waitForTimeout(1200);
    await page.mouse.up();
    const held = await level();
    assert.ok(held > 15 && held < 70, `filled to ${held}`);
    await page.waitForTimeout(400);
    assert.equal(await level(), held, "stops when let go");
    assert.equal(await finish.isDisabled(), true, "the recharge question too");
    await pick("A good night's sleep");
    assert.equal(await page.getByRole("button", { name: "A good night's sleep" }).getAttribute("aria-pressed"), "true");
    assert.equal(await finish.isEnabled(), true);
    await pick("Steadily");
    assert.equal(await finish.isEnabled(), true, "changing the drain keeps the recharge answer");
    await pick("Empty it");
    assert.equal(await level(), 0);
    await battery.press("ArrowUp");
    assert.equal(await level(), 5, "the keyboard works too");
  });

  await step("someone else on the same browser gets different cards", async (page) => {
    const seen = { title: new Set(), fact: new Set(), items: new Set() };
    for (let i = 0; i < 3; i++) {
      await signIn(page, await account({ status: "questions" }), "/auth?mode=signin");
      await at(page, "/onboarding/questions");
      await page.locator("button.item:visible").first().waitFor();
      seen.title.add(await page.locator("h1:visible").innerText());
      seen.fact.add(await page.locator("aside:visible").innerText());
      seen.items.add((await page.locator("button.item:visible").allInnerTexts()).join());
      await page.getByRole("button", { name: "Sign out" }).click();
      await at(page, "/");
    }
    assert.deepEqual([seen.title.size, seen.fact.size, seen.items.size], [3, 3, 3]);
  });

  await step("the selfie can be skipped, and a profile can be deleted", async (page) => {
    const user = await account({ status: "onboarding" });
    const photo = (position) => ({ user_id: user.id, position, path_display: "x", path_thumb: "x", signed_url: `${APP}/icon.svg`, signed_url_expires_at: "2099-01-01" });
    assert.ifError((await admin.from("photos").insert([photo(1), photo(2)])).error);
    await signIn(page, user);
    await at(page, "/onboarding/selfie");
    await snap(page, "selfie-skip");
    await page.getByRole("button", { name: "Skip for now" }).click();
    await at(page, "/onboarding/questions");
    await page.goto("/me");
    await page.getByRole("link", { name: "Get photo verified" }).click();
    await page.getByRole("heading", { name: "Take a live selfie" }).waitFor();
    await page.getByRole("button", { name: "Skip for now" }).click();
    await at(page, "/onboarding/questions");
    await page.goto("/me");
    await page.getByRole("button", { name: "Delete my profile" }).click();
    await page.getByRole("button", { name: "Keep my profile" }).click();
    assert.ok((await admin.from("profiles").select("id").eq("id", user.id).single()).data);
    await page.getByRole("button", { name: "Delete my profile" }).click();
    await page.getByRole("button", { name: "Yes, delete everything" }).click();
    await at(page, "/");
    assert.equal((await admin.from("profiles").select("id").eq("id", user.id)).data.length, 0);
    await page.goto("/me");
    await at(page, "/auth");
  });

  // A phone or laptop opening http://<this computer's address>:3000. Browsers switch off some features without https.
  await step("photos upload over plain http from another device", async (page) => {
    const home = APP.replace("localhost", "laptop.test");
    const user = await account({ status: "onboarding" });
    await signIn(page, user, `${home}/auth`);
    await at(page, "/onboarding/photos");
    assert.equal(await page.evaluate(() => isSecureContext || "randomUUID" in crypto), false, "same limits as a real second device");
    const sample = (n) => join(process.cwd(), "../../services/ml/models/samples", n);
    await page.locator("input[type=file]").setInputFiles([sample("photo1.jpg"), sample("photo2.jpg")]);
    await page.getByRole("button", { name: "Continue" }).click({ timeout: 45000 });
    await at(page, "/onboarding/selfie");
    assert.equal((await admin.from("photos").select("id").eq("user_id", user.id)).data.length, 2);
    await page.getByRole("button", { name: "Turn on camera" }).click();
    await page.getByText(/only allow the camera on a secure/).waitFor();
    await page.getByRole("button", { name: "Skip for now" }).click();
    await at(page, "/onboarding/questions");
    await page.goto(`${home}/me`);
    await page.getByRole("button", { name: "Delete my profile" }).click(); // takes the photo files with it
    await page.getByRole("button", { name: "Yes, delete everything" }).click();
    await at(page, "/");
  });

  await step("an old saved copy of someone's progress doesn't send them back", async (page) => {
    const user = await account({ status: "questions" });
    await signIn(page, user);
    await at(page, "/onboarding/questions");
    await page.waitForTimeout(1500); // the browser saves its copy about a second later
    await page.evaluate(() => {
      const saved = JSON.parse(localStorage.getItem("brewmance-cache"));
      saved.clientState.queries.find((q) => q.queryKey[0] === "me").state.data.next = "/onboarding/details";
      localStorage.setItem("brewmance-cache", JSON.stringify(saved));
    });
    await page.reload();
    await page.locator("button.item:visible").first().waitFor();
    assert.equal(new URL(page.url()).pathname, "/onboarding/questions");
  });

  await step("friendly errors", async (page) => {
    await page.goto("/auth");
    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Password", { exact: true }).fill(pass());
    await page.locator("[name=terms]:visible").check();
    await page.getByRole("button", { name: "Create account" }).click();
    await page.getByText("You already have an account").waitFor();
    await signIn(page, { email, password: "wrong-password" });
    await page.getByText("That email and password don't match").waitFor();
    await snap(page, "wrong-password");
    await page.route("**/auth/v1/token**", (r) => r.fulfill({ status: 429, json: { code: "over_request_rate_limit", message: "x" } }));
    await page.locator("form button[type=submit]").click();
    await page.getByText("Too many tries").waitFor();
    await page.goto("/auth/callback?error=access_denied");
    await page.getByText("Google sign-in was cancelled").waitFor();
    await page.goto("/auth/callback?code=bad");
    await page.getByText("We couldn't sign you in").waitFor();
    await page.goto("/auth/callback?code=bad&next=/auth/reset");
    await page.getByText("That reset link has expired").waitFor();
  });

  const steps = { onboarding: "/onboarding/photos", blocked_age: "/blocked", questions: "/onboarding/questions", waiting: "/match", matched: "/match", on_cooldown: "/match", dating: "/me" };
  for (const [status, path] of Object.entries(steps))
    await step(`${status} resumes at ${path}`, async (page) => {
      const user = await account({ status });
      await signIn(page, user);
      await at(page, path);
      await page.locator("h1:visible").waitFor();
      await page.waitForTimeout(700);
      assert.equal(new URL(page.url()).pathname, path, "stays there");
      if (status === "onboarding") {
        const photo = (position) => ({ user_id: user.id, position, path_display: "x", path_thumb: "x", signed_url: "http://localhost/x", signed_url_expires_at: "2099-01-01" });
        assert.ifError((await admin.from("photos").insert([photo(1), photo(2)])).error);
        await page.goto("/auth/callback?code=none"); // unrelated error must not sign them out
        await page.goto("/start");
        await at(page, "/onboarding/selfie");
      }
    });

  await step("?next= is honoured only for our own pages and finished sign-ups", async (page, context) => {
    const done = await account({ status: "waiting" });
    await signIn(page, done, "/auth?next=/me");
    await at(page, "/me");
    for (const bad of ["https://example.com", "//example.com", "/\\example.com", "/api/me"]) {
      await context.clearCookies();
      await signIn(page, done, `/auth?next=${encodeURIComponent(bad)}`);
      await at(page, "/match");
      assert.equal(new URL(page.url()).origin, APP);
    }
    await context.clearCookies();
    await signIn(page, await account({ status: "questions" }), "/auth?next=/match");
    await at(page, "/onboarding/questions");
  });

  await step("sign-out clears this device, and so does switching user", async (page, context) => {
    const a = await account({ status: "waiting", display_name: "Firstperson" });
    const b = await account({ status: "waiting", display_name: "Secondperson" });
    const saved = () => page.evaluate(() => JSON.stringify({ ...localStorage }));
    await signIn(page, a, "/auth?next=/me");
    await page.getByText("Firstperson").waitFor();
    await page.waitForTimeout(1500);
    assert.match(await saved(), /Firstperson/, "cache is saved");
    await page.getByRole("button", { name: "Sign out" }).click();
    await at(page, "/");
    assert.doesNotMatch(await saved(), /Firstperson/, "cleared at once");
    await page.waitForTimeout(1500);
    assert.doesNotMatch(await saved(), /Firstperson/, "and stays cleared");
    assert.doesNotMatch(await page.content(), /Firstperson/, "gone from the page too");
    await page.goto("/me");
    await at(page, "/auth");
    await signIn(page, a, "/auth?next=/me");
    await page.getByText("Firstperson").waitFor();
    await page.waitForTimeout(1500);
    await context.clearCookies(); // session ended without signing out
    await signIn(page, b, "/auth?next=/me");
    await page.getByText("Secondperson").waitFor();
    await page.waitForTimeout(1500);
    assert.doesNotMatch(await saved(), /Firstperson/);
  });

  await step("reset password", async (page, context) => {
    const user = await account({ status: "waiting" });
    await page.goto("/auth/reset");
    await page.getByText("This link has expired").waitFor();
    const { data, error } = await admin.auth.admin.generateLink({ type: "recovery", email: user.email });
    assert.ifError(error);
    await page.goto(`/auth/callback?token_hash=${data.properties.hashed_token}&next=/auth/reset`);
    await at(page, "/auth/reset");
    await page.getByLabel("New password").waitFor();
    await snap(page, "reset");
    const password = pass();
    await page.getByLabel("New password").fill(password);
    await page.getByRole("button", { name: "Save password" }).click();
    await at(page, "/match");
    await context.clearCookies();
    await signIn(page, user);
    await page.getByText("don't match").waitFor();
    await signIn(page, { ...user, password });
    await at(page, "/match");
  });

  await step("someone new from Google must accept the Terms", async (page) => {
    await signIn(page, await account(null, {}));
    await at(page, "/onboarding/basics");
    await page.getByLabel("First name").fill("Googler");
    await page.getByLabel("Date of birth").fill("1990-01-01");
    await page.getByLabel("I am a").selectOption("male");
    await page.getByLabel("Looking for").selectOption("female");
    await page.getByLabel("City").selectOption({ label: "Lahore" });
    await page.getByRole("button", { name: "Continue" }).click();
    await page.getByText("Please confirm that you're 18").waitFor();
    await snap(page, "basics-terms");
    await page.locator("[name=terms]:visible").check();
    await page.getByRole("button", { name: "Continue" }).click();
    await at(page, "/onboarding/details");
  });

  await step("judge pass, then /auth explains it", async (page) => {
    await page.goto("/judge");
    await page.getByLabel("Pass code").fill(judgePass.code);
    await page.getByLabel("First name").fill("Judge");
    await page.getByLabel("Date of birth").fill("1985-01-01");
    await page.getByLabel("I am a").selectOption("female");
    await page.getByLabel("Looking for").selectOption("male");
    await page.getByLabel("City").selectOption({ label: "Karachi" });
    await page.locator("[name=terms]:visible").check();
    await page.getByRole("button", { name: "Start tasting" }).click();
    await at(page, "/onboarding/details");
    created.add(await page.evaluate(() => fetch("/api/me").then((r) => r.json()).then((m) => m.profile.id)));
    await page.locator("header:visible").getByText("Back").click(); // judges skip photos and the selfie
    await at(page, "/onboarding/basics");
    await page.locator("[name=display_name]:visible").fill("Judge Two");
    await page.getByRole("button", { name: "Continue" }).click();
    await at(page, "/onboarding/details");
    assert.equal(await page.evaluate(() => fetch("/api/me").then((r) => r.json()).then((m) => m.profile.display_name + m.profile.badge_photo_verified)), "Judge Twotrue");
    // "Get started" must never carry on quietly with the judge's profile.
    await page.goto("/");
    await page.getByRole("button", { name: "Leave judge pass" }).waitFor();
    await page.getByRole("link", { name: "Get started" }).click();
    await page.getByText("You're using a judge pass").waitFor();
    await snap(page, "judge-notice");
    await page.goto("/auth/reset");
    await page.getByText("This link has expired").waitFor();
    await page.goto("/auth");
    await page.getByRole("button", { name: "Leave and create an account" }).click();
    await page.getByRole("heading", { name: "Create your account" }).waitFor();
    assert.equal(await page.evaluate(() => fetch("/api/me").then((r) => r.status)), 401, "signed out of the judge pass");
    const user = await account({ status: "waiting" });
    await signIn(page, user);
    await at(page, "/match");
    await page.goto("/auth"); // already signed in, so straight on to their own step
    await at(page, "/match");
  });
  assert.deepEqual(problems, [], "no page errors");
  console.log("ALL PASSED");
} finally {
  await browser.close();
  for (const id of created) await admin.auth.admin.deleteUser(id);
  await admin.from("judge_passes").update({ uses_left: judgePass.uses_left }).eq("code", judgePass.code);
  console.log(`cleaned up ${created.size} test accounts`);
}
