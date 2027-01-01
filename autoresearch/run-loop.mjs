#!/usr/bin/env node
/**
 * Autonomous Karpathy-style autoresearch loop driver for mauricegarcia.com.
 * Calls Codex CLI (gpt-6.3-astra, low reasoning effort) for each experiment,
 * runs benchmark.mjs, confirms improvements beyond noise, and commits or reverts.
 *
 * Hard caps: MAX_EXPERIMENTS (20) or MAX_WALL_MIN (35 min), whichever comes first.
 */

import { execSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "..");
const TSV_PATH = path.join(__dirname, "results.tsv");
const JSON_PATH = path.join(__dirname, "results.json");

const MAX_EXPERIMENTS = Number(process.env.MAX_EXPERIMENTS || 20);
const MAX_WALL_MS = Number(process.env.MAX_WALL_MIN || 35) * 60 * 1000;
const MIN_LCP_IMPROVEMENT_MS = Number(process.env.MIN_LCP_IMPROVEMENT_MS || 15);
const MODEL = "gpt-6.3-astra";
const REASONING = "low";

function run(cmd, opts = {}) {
  return execSync(cmd, { cwd: REPO_ROOT, encoding: "utf8", stdio: "pipe", ...opts }).trim();
}

function parseBenchmarkJson(output) {
  const line = output.split("\n").reverse().find((l) => l.startsWith("BENCHMARK_JSON: "));
  if (!line) return null;
  try {
    return JSON.parse(line.slice("BENCHMARK_JSON: ".length));
  } catch {
    return null;
  }
}

function runBenchmark(skipBuild = false) {
  const args = ["autoresearch/benchmark.mjs"];
  if (skipBuild) args.push("--skip-build");
  const res = spawnSync("node", args, {
    cwd: REPO_ROOT,
    encoding: "utf8",
    timeout: 240000,
  });
  const combined = (res.stdout || "") + "\n" + (res.stderr || "");
  if (res.status !== 0) {
    const errLine = combined
      .split("\n")
      .filter((l) => l.includes("FAIL:") || l.includes("ERROR:") || l.includes("Visual diff"))
      .slice(-2)
      .join(" | ");
    return { ok: false, error: errLine || `exit code ${res.status}`, raw: combined.slice(-1000) };
  }
  const parsed = parseBenchmarkJson(res.stdout || "");
  if (!parsed) return { ok: false, error: "Missing BENCHMARK_JSON output", raw: combined.slice(-1000) };
  return { ok: true, data: parsed };
}

function revertWorkingTree() {
  run("git reset --hard HEAD");
  run("git clean -fd --exclude=autoresearch");
}

function loadState() {
  return JSON.parse(fs.readFileSync(JSON_PATH, "utf8"));
}

function saveState(state) {
  state.updated_at = new Date().toISOString();
  fs.writeFileSync(JSON_PATH, JSON.stringify(state, null, 2) + "\n", "utf8");

  const header = "id\ttimestamp\thypothesis\tlcp_ms\tdelta_ms\tjs_kb\ttbt_ms\tstatus\tcommit";
  const rows = state.experiments.map((e) =>
    [
      e.id,
      e.timestamp,
      String(e.hypothesis || "").replace(/[\t\r\n]+/g, " "),
      e.lcp_ms ?? "",
      e.delta_ms ?? "",
      e.js_kb ?? "",
      e.tbt_ms ?? "",
      e.status,
      e.commit || "",
    ].join("\t")
  );
  fs.writeFileSync(TSV_PATH, [header, ...rows].join("\n") + "\n", "utf8");
}

function runCodexExperiment(expId, state) {
  const recentSummary = state.experiments
    .slice(-12)
    .map((e) => `#${e.id} [${e.status}] LCP=${e.lcp_ms ?? "FAIL"}ms (delta ${e.delta_ms ?? "n/a"}) JS=${e.js_kb ?? "?"}KB TBT=${e.tbt_ms ?? "?"}ms: ${e.hypothesis}`)
    .join("\n");

  const prompt = `You are running experiment #${expId} of the mauricegarcia.com autoresearch speed loop.
Read autoresearch/program.md first, then inspect the relevant source files.

Current best: LCP=${state.best.lcp_ms}ms, JS=${state.best.js_kb}KB, TBT=${state.best.tbt_ms}ms (baseline LCP=${state.baseline.lcp_ms}ms).
Recent experiments:
${recentSummary}

Instructions:
1. Propose and implement ONE focused, non-duplicate optimization to lower median LCP (ms) on "/" (Living Galaxy default theme) while preserving exact visual appearance, all features, all alternate skins, and all tests.
2. Do NOT edit anything inside autoresearch/.
3. Do NOT run git commit, git reset, or autoresearch/benchmark.mjs (the harness runs those automatically after you finish).
4. Make clean, minimal edits. You may run npm run typecheck to verify your edit compiles.
5. End your final message with a single line:
HYPOTHESIS: <concise 1-sentence description of what you changed and why>`;

  const res = spawnSync(
    "codex",
    [
      "exec",
      "-m",
      MODEL,
      "-c",
      `model_reasoning_effort="${REASONING}"`,
      "--dangerously-bypass-approvals-and-sandbox",
      prompt,
    ],
    {
      cwd: REPO_ROOT,
      encoding: "utf8",
      timeout: 180000,
    }
  );

  const out = (res.stdout || "") + "\n" + (res.stderr || "");
  const hypMatch = out.match(/HYPOTHESIS:\s*(.+)/);
  const hypothesis = hypMatch ? hypMatch[1].trim().slice(0, 180) : `Experiment #${expId} optimization`;
  return { exitCode: res.status, hypothesis, out: out.slice(-1500) };
}

async function main() {
  const loopStart = Date.now();
  const state = loadState();
  let consecutiveNoImprove = 0;

  console.log(`[loop] Starting autoresearch loop: cap=${MAX_EXPERIMENTS} experiments or ${Math.round(MAX_WALL_MS / 60000)} min`);
  console.log(`[loop] Baseline: LCP=${state.baseline.lcp_ms}ms, JS=${state.baseline.js_kb}KB, TBT=${state.baseline.tbt_ms}ms`);

  const startId = state.experiments.length; // id 0 is baseline
  for (let i = startId; i <= MAX_EXPERIMENTS; i++) {
    const elapsedMs = Date.now() - loopStart;
    if (elapsedMs >= MAX_WALL_MS) {
      console.log(`[loop] Wall-time cap reached (${Math.round(elapsedMs / 60000)} min). Stopping.`);
      break;
    }

    console.log(`\n=== Experiment #${i}/${MAX_EXPERIMENTS} (elapsed ${Math.round(elapsedMs / 1000)}s) ===`);
    const expStart = Date.now();
    const codex = runCodexExperiment(i, state);
    console.log(`[loop] Codex finished (exit=${codex.exitCode}) in ${Math.round((Date.now() - expStart) / 1000)}s: ${codex.hypothesis}`);

    // Check if any tracked or untracked files outside autoresearch/ were modified
    const dirty = run("git status --porcelain -- ':!autoresearch'");
    if (!dirty) {
      console.log("[loop] No source changes made by Codex; logging as reverted.");
      state.experiments.push({
        id: i,
        timestamp: new Date().toISOString(),
        hypothesis: codex.hypothesis + " (no code changes produced)",
        lcp_ms: null,
        delta_ms: null,
        js_kb: null,
        tbt_ms: null,
        status: "reverted",
        commit: "",
      });
      saveState(state);
      consecutiveNoImprove++;
      if (consecutiveNoImprove >= 6) {
        console.log("[loop] 6 consecutive non-improving experiments; stopping early.");
        break;
      }
      continue;
    }

    // Run full benchmark
    console.log("[loop] Running benchmark.mjs...");
    const b1 = runBenchmark(false);
    if (!b1.ok) {
      console.log(`[loop] Benchmark FAILED (${b1.error}). Reverting.`);
      revertWorkingTree();
      state.experiments.push({
        id: i,
        timestamp: new Date().toISOString(),
        hypothesis: `${codex.hypothesis} [failed: ${b1.error.slice(0, 80)}]`,
        lcp_ms: null,
        delta_ms: null,
        js_kb: null,
        tbt_ms: null,
        status: "reverted",
        commit: "",
      });
      saveState(state);
      consecutiveNoImprove++;
      continue;
    }

    const m1 = b1.data;
    const prevBestLcp = state.best.lcp_ms;
    const delta1 = Math.round((m1.median_lcp_ms - prevBestLcp) * 10) / 10;
    console.log(`[loop] Run 1: LCP=${m1.median_lcp_ms}ms (delta ${delta1}ms vs best ${prevBestLcp}ms), JS=${m1.median_js_kb}KB, TBT=${m1.median_tbt_ms}ms`);

    if (m1.median_lcp_ms <= prevBestLcp - MIN_LCP_IMPROVEMENT_MS) {
      // Confirm with a second run (skip rebuild) to rule out noise
      console.log("[loop] Potential win! Re-running benchmark (--skip-build) to confirm...");
      const b2 = runBenchmark(true);
      if (b2.ok && b2.data.median_lcp_ms <= prevBestLcp - MIN_LCP_IMPROVEMENT_MS) {
        const m2 = b2.data;
        const confirmedLcp = Math.round(((m1.median_lcp_ms + m2.median_lcp_ms) / 2) * 10) / 10;
        const confirmedJs = m2.median_js_kb;
        const confirmedTbt = Math.round(((m1.median_tbt_ms + m2.median_tbt_ms) / 2) * 10) / 10;
        const confirmedDelta = Math.round((confirmedLcp - prevBestLcp) * 10) / 10;

        // Commit the kept source changes
        run("git add -A -- ':!autoresearch'");
        const commitMsg = `perf(autoresearch): #${i} ${codex.hypothesis.slice(0, 72)} (LCP ${prevBestLcp}ms -> ${confirmedLcp}ms)`;
        run(`git commit -m ${JSON.stringify(commitMsg)}`);
        const sha = run("git rev-parse --short HEAD");

        state.best = {
          lcp_ms: confirmedLcp,
          js_kb: confirmedJs,
          tbt_ms: confirmedTbt,
          fcp_ms: m2.median_fcp_ms,
          commit: sha,
          experiment_id: i,
        };
        state.experiments.push({
          id: i,
          timestamp: new Date().toISOString(),
          hypothesis: codex.hypothesis,
          lcp_ms: confirmedLcp,
          delta_ms: confirmedDelta,
          js_kb: confirmedJs,
          tbt_ms: confirmedTbt,
          visual_diff: m1.visual_diff,
          status: "kept",
          commit: sha,
        });
        saveState(state);
        consecutiveNoImprove = 0;
        console.log(`[loop] KEPT #${i} (${sha}): LCP ${prevBestLcp}ms -> ${confirmedLcp}ms (${confirmedDelta}ms), JS=${confirmedJs}KB, TBT=${confirmedTbt}ms`);
      } else {
        const lcp2 = b2.ok ? b2.data.median_lcp_ms : "ERR";
        console.log(`[loop] Confirmation failed (run2 LCP=${lcp2}ms). Reverting.`);
        revertWorkingTree();
        state.experiments.push({
          id: i,
          timestamp: new Date().toISOString(),
          hypothesis: `${codex.hypothesis} [unconfirmed rerun: ${lcp2}ms]`,
          lcp_ms: b2.ok ? b2.data.median_lcp_ms : m1.median_lcp_ms,
          delta_ms: b2.ok ? Math.round((b2.data.median_lcp_ms - prevBestLcp) * 10) / 10 : delta1,
          js_kb: m1.median_js_kb,
          tbt_ms: m1.median_tbt_ms,
          status: "reverted",
          commit: "",
        });
        saveState(state);
        consecutiveNoImprove++;
      }
    } else {
      console.log(`[loop] No sufficient improvement (delta ${delta1}ms; need <= -${MIN_LCP_IMPROVEMENT_MS}ms). Reverting.`);
      revertWorkingTree();
      state.experiments.push({
        id: i,
        timestamp: new Date().toISOString(),
        hypothesis: codex.hypothesis,
        lcp_ms: m1.median_lcp_ms,
        delta_ms: delta1,
        js_kb: m1.median_js_kb,
        tbt_ms: m1.median_tbt_ms,
        status: "reverted",
        commit: "",
      });
      saveState(state);
      consecutiveNoImprove++;
    }

    if (consecutiveNoImprove >= 7) {
      console.log("[loop] 7 consecutive non-improving experiments; stopping early.");
      break;
    }
  }

  state.finished_at = new Date().toISOString();
  state.duration_min = Math.round(((Date.now() - loopStart) / 60000) * 10) / 10;
  saveState(state);

  const kept = state.experiments.filter((e) => e.status === "kept").length;
  const reverted = state.experiments.filter((e) => e.status === "reverted").length;
  const pct = Math.round(((state.baseline.lcp_ms - state.best.lcp_ms) / state.baseline.lcp_ms) * 1000) / 10;
  console.log(`\n[loop] DONE! Ran ${kept + reverted} experiments (${kept} kept, ${reverted} reverted) in ${state.duration_min} min.`);
  console.log(`[loop] LCP: ${state.baseline.lcp_ms}ms -> ${state.best.lcp_ms}ms (${pct}% faster), JS: ${state.baseline.js_kb}KB -> ${state.best.js_kb}KB, TBT: ${state.baseline.tbt_ms}ms -> ${state.best.tbt_ms}ms`);
}

main().catch((err) => {
  console.error("[loop] FATAL:", err);
  process.exit(1);
});
