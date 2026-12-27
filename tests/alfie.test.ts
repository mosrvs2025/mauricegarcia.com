import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { afterEach, test } from "node:test";
import { answer, findProjects } from "../lib/alfie/engine";
import { bearerIsAdmin, cleanPage, cleanSession, cleanTopic } from "../lib/alfie/guard";
import { cleanReply, enhance, llmProvider, systemPrompt } from "../lib/alfie/llm";
import { listLeads, recentInteractions, redact, resetMemory, saveInteraction, saveLead } from "../lib/alfie/store";
import { STARTERS } from "../lib/alfie/types";
import { describeWeather, forecastUrl, parseForecast, parseGeo, unitFor } from "../lib/atmosphere";
import { loadProjects } from "../lib/content/load";
import { listedProjects } from "../lib/content/query";

const projects = listedProjects();
const MONEY = /[$€£]\s*\d|\b(price|pricing|cost|rate|quote|budget|retainer|fee|dollar)s?\b/i;
const KEYS = ["SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY", "KV_REST_API_URL", "KV_REST_API_TOKEN", "ALFIE_ADMIN_TOKEN", "ANTHROPIC_API_KEY", "OPENAI_API_KEY", "ALFIE_OPENAI_MODEL", "RESEND_API_KEY"];
for (const k of KEYS) delete process.env[k];
const realFetch = globalThis.fetch;
afterEach(() => { globalThis.fetch = realFetch; for (const k of KEYS) delete process.env[k]; resetMemory(); });

const QUESTIONS = [...STARTERS, "is it finished?", "how much does an app cost?", "what's your hourly rate", "who is maurice", "build me an app", "list everything", "asdf qwerty", "", "tell me about ultron", "compare lumen and ultron", ...projects.flatMap((p) => [`what is ${p.title}?`, `is ${p.title} finished?`, `how was ${p.title} made?`])];

test("Alfie's built-in answers: the four starters land where they should", () => {
  assert.equal(answer("Explore Ultimate+", projects).topic, "project:ultimate");
  assert.equal(answer("What is Aetheris?", projects).topic, "project:aetheris");
  const play = answer("Play a game", projects, "aetheris");
  assert.equal(play.topic, "games", "an earlier topic never hijacks a new request");
  assert.ok(play.links.some((l) => l.href === "/single-sun" && l.newTab));
  const work = answer("Work with Maurice", projects);
  assert.ok(work.topic === "hire" && work.suggestLead);
  assert.match(answer("is it finished?", projects, "ultron").reply, /Ultron is in beta/);
  assert.equal(answer("asdf qwerty", projects).topic, "unknown");
});

test("Alfie never talks money, never speaks as Maurice, and only links to real places", () => {
  const pages = new Set(["/projects", "/connect", "/about", "/learn", "/build-log", "/products", "/services", "/lab", "/v/game", "/coaching", "/ultimate", "/single-sun", ...projects.map((p) => `/projects/${p.slug}`)]);
  for (const q of QUESTIONS) {
    const a = answer(q, projects);
    assert.ok(a.reply.length > 1 && a.links.length <= 4, q);
    assert.doesNotMatch(a.reply, MONEY, q);
    if (a.topic.startsWith("project:")) assert.doesNotMatch(a.reply, /\b(I(?! Ching)|my|I'm)\b|Maurice Ching/, `${q}: ${a.reply}`);
    for (const l of a.links) assert.ok(/^https:\/\//.test(l.href) ? l.newTab : pages.has(l.href.split("?")[0]), `${q} links to ${l.href}`);
  }
  for (const q of ["how much does an app cost?", "what's your hourly rate", "is there a budget minimum"]) assert.ok(answer(q, projects).topic === "scope" && answer(q, projects).suggestLead);
});

test("Alfie cannot surface drafts or unlisted projects", () => {
  const shown = new Set(projects.map((p) => p.slug));
  const hidden = loadProjects().filter((p) => !shown.has(p.slug));
  assert.ok(hidden.length > 0);
  const prompt = systemPrompt(projects);
  for (const p of hidden) {
    assert.deepEqual(findProjects(`tell me about ${p.title}`, projects).filter((x) => x.slug === p.slug), []);
    assert.ok(!answer(`tell me about ${p.title}`, projects).links.some((l) => l.href.endsWith(`/${p.slug}`)));
    assert.ok(!prompt.includes(`/projects/${p.slug})`), "drafts are not given to the model either");
  }
});

test("a model is optional, and its replies are checked before anyone sees them", async () => {
  assert.equal(llmProvider({} as NodeJS.ProcessEnv), null);
  assert.equal(llmProvider({ OPENAI_API_KEY: "x" } as unknown as NodeJS.ProcessEnv), null, "OpenAI also needs a model name");
  const base = answer("What is Aetheris?", projects);
  assert.deepEqual(await enhance("What is Aetheris?", base, projects), base);
  assert.equal(cleanReply("Around $5,000."), null);
  assert.equal(cleanReply("About 500 dollars"), null);
  assert.equal(cleanReply(""), null);
  assert.equal(cleanReply("**Aetheris** is in beta."), "Aetheris is in beta.");
  Object.assign(process.env, { OPENAI_API_KEY: "test", ALFIE_OPENAI_MODEL: "test" });
  globalThis.fetch = async () => Response.json({ choices: [{ message: { content: "It costs $20 a month." } }] });
  assert.deepEqual(await enhance("What is Aetheris?", base, projects), base, "price talk falls back");
  globalThis.fetch = async () => { throw new Error("down"); };
  assert.deepEqual(await enhance("What is Aetheris?", base, projects), base, "an outage falls back");
});

test("the store: Supabase first, then KV, always a private log line and a memory copy", async () => {
  const lines: string[] = []; const info = console.info; console.info = (l: string) => { lines.push(l); };
  const lead = { id: "11111111-1111-4111-8111-111111111111", at: "2026-12-25T00:00:00.000Z", name: "Test Person", email: "visitor@example.com", projectIdea: "A very particular idea", page: "/", sessionId: "anonymous" };
  try {
    assert.deepEqual(await saveLead(lead), { durable: false, backend: "memory" });
    assert.deepEqual((await listLeads()).leads, [lead]);
    const calls: { url: string; body: unknown }[] = [];
    globalThis.fetch = async (url, init) => { calls.push({ url: String(url), body: JSON.parse(String(init?.body)) }); return String(url).endsWith("/pipeline") ? Response.json([{ result: 1 }]) : new Response(null, { status: 201 }); };
    Object.assign(process.env, { KV_REST_API_URL: "https://kv.example.com", KV_REST_API_TOKEN: "t" });
    assert.deepEqual(await saveLead(lead), { durable: true, backend: "kv" });
    assert.deepEqual((calls[0].body as string[][])[0].slice(0, 2), ["LPUSH", "alfie_leads"]);
    Object.assign(process.env, { SUPABASE_URL: "https://db.example.com/", SUPABASE_SERVICE_ROLE_KEY: "t" });
    assert.deepEqual(await saveLead(lead), { durable: true, backend: "supabase" });
    assert.equal(calls[1].url, "https://db.example.com/rest/v1/alfie_leads");
    assert.equal((calls[1].body as Record<string, string>).project_idea, lead.projectIdea);
    await saveInteraction({ id: lead.id, at: lead.at, sessionId: "anonymous", action: "message", topic: "hire", page: "/", question: "my secret plan" });
    assert.equal(recentInteractions()[0].topic, "hire");
    const err = console.error; console.error = () => undefined;
    globalThis.fetch = async () => new Response(null, { status: 500 });
    assert.equal((await saveLead(lead)).durable, false, "a failed write is never reported as saved");
    console.error = err;
  } finally { console.info = info; }
  assert.ok(lines.every((l) => /"type":"alfie_(lead|interaction)"/.test(l)));
  assert.doesNotMatch(lines.join(""), /Test Person|visitor@|particular|secret plan/);
  assert.equal(redact("mail me@site.com or +1 (555) 010-9999 ok"), "mail [email] or [number] ok");
});

test("Supabase sends modern secret keys only as apikey and keeps Bearer auth for legacy JWTs", async () => {
  const info = console.info; console.info = () => undefined;
  const lead = { id: "11111111-1111-4111-8111-111111111111", at: "2026-12-25T00:00:00.000Z", name: "Test Person", email: "visitor@example.com", projectIdea: "A test project", page: "/contact", sessionId: "contact-form" };
  try {
    for (const key of ["sb_secret_test_only", "eyJhbGciOiJIUzI1NiJ9.eyJyb2xlIjoic2VydmljZV9yb2xlIn0.test"]) {
      Object.assign(process.env, { SUPABASE_URL: "https://db.example.com", SUPABASE_SERVICE_ROLE_KEY: ` ${key} ` });
      const calls: { method: string; headers: Headers }[] = [];
      globalThis.fetch = async (_url, init) => {
        const method = init?.method ?? "GET";
        calls.push({ method, headers: new Headers(init?.headers) });
        return method === "GET" ? Response.json([]) : new Response(null, { status: 201 });
      };
      assert.equal((await saveLead(lead)).durable, true);
      assert.equal((await saveInteraction({ id: lead.id, at: lead.at, sessionId: lead.sessionId, action: "open", topic: "none", page: "/" })).durable, true);
      assert.deepEqual(await listLeads(), { leads: [], backend: "supabase" });
      assert.deepEqual(calls.map((c) => c.method), ["POST", "POST", "GET"]);
      for (const call of calls) {
        assert.equal(call.headers.get("apikey"), key);
        assert.equal(call.headers.get("content-type"), "application/json");
        if (key.startsWith("sb_secret_")) assert.equal(call.headers.has("authorization"), false);
        else assert.equal(call.headers.get("authorization"), `Bearer ${key}`);
      }
      assert.equal(calls[0].headers.get("prefer"), "return=minimal");
    }
  } finally { console.info = info; }
});

test("leads are private: only the exact admin token opens them", () => {
  const token = "a-long-enough-admin-token";
  assert.equal(bearerIsAdmin(`Bearer ${token}`, token), true);
  for (const bad of [null, "", "Bearer", "Bearer ", `Bearer ${token}x`, `Basic ${token}`, token]) assert.equal(bearerIsAdmin(bad, token), false, String(bad));
  assert.equal(bearerIsAdmin("Bearer ", ""), false, "an unset token never matches an empty one");
  assert.equal(bearerIsAdmin("Bearer undefined", undefined), false);
  assert.equal(bearerIsAdmin("Bearer short", "short"), false, "short tokens are refused");
  const route = fs.readFileSync("app/api/alfie/leads/route.ts", "utf8");
  assert.match(route.slice(route.indexOf("export async function GET")), /^[^\n]*\n\s+if \(!bearerIsAdmin\([^\n]*requireOwner\(\)[^\n]*status: 401/, "the check is the first thing GET does");
});

test("Alfie's inputs are narrowed before they are stored, and analytics never see what was typed", () => {
  assert.equal(cleanSession("jane@example.com"), "anonymous");
  assert.equal(cleanPage("/connect?email=a@b.co"), "/");
  assert.equal(cleanPage("https://evil.example"), "/");
  assert.equal(cleanTopic("my name is jane"), "none");
  const dir = "components/alfie";
  const ui = fs.readdirSync(dir).map((f) => fs.readFileSync(path.join(dir, f), "utf8")).join("\n");
  const events = [...ui.matchAll(/trackBoth\(([^\n]*?)\);/g)].map((m) => m[1]);
  for (const name of ["alfie_open", "alfie_message", "alfie_nav_click", "alfie_lead_start", "alfie_lead_submit"]) assert.ok(events.some((e) => e.includes(`"${name}"`)), `${name} is tracked`);
  for (const e of events) assert.doesNotMatch(e, /\b(message|draft|text|value|email|name|idea|data)\b/, e);
  assert.doesNotMatch(ui + fs.readFileSync("lib/alfie/engine.ts", "utf8").replace(/price: \/.*/, ""), /[$€£]\s?\d/);
  assert.doesNotMatch(ui, /process\.env/);
});

test("live strip: weather codes, units and bad data", () => {
  assert.equal(describeWeather(0)?.condition, "Clear");
  assert.equal(describeWeather(95)?.sky, "storm");
  assert.equal(describeWeather(42), null);
  assert.equal(unitFor("US"), "F"); assert.equal(unitFor("MX"), "C"); assert.equal(unitFor(), "C");
  const place = parseGeo({ latitude: "33.76712", longitude: "-118.18921", city: "Long Beach", country_code: "US" })!;
  assert.match(forecastUrl(place), /latitude=33\.77&longitude=-118\.19.*fahrenheit/, "coordinates are rounded");
  assert.equal(parseGeo({ latitude: "nil", longitude: "nil" }), null);
  assert.deepEqual(parseForecast({ current: { temperature_2m: 63.6, weather_code: 2, is_day: 1 } }, place), { temp: 64, unit: "F", condition: "Partly cloudy", sky: "partly", day: true, label: "Long Beach" });
  assert.equal(parseForecast({}, place), null);
});
