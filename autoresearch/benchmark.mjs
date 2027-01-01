#!/usr/bin/env node
/**
 * Autoresearch benchmark harness for mauricegarcia.com.
 *
 * Measures median LCP (ms) over 5 runs on "/" (Living Galaxy default theme)
 * with mobile throttling (390x844 DPR 2, Slow 4G, 4x CPU slowdown),
 * plus secondary metrics: total JS transferred (KB) and TBT (ms).
 *
 * Guardrails (any failure exits non-zero and forces a revert):
 *   1. npm run verify (typecheck, content validation, unit tests, secret/name guards)
 *   2. npm run build (production Next.js build)
 *   3. Smoke routes all return HTTP 200
 *   4. Visual diff of 390x844 and 1440x900 screenshots of "/" vs baseline <= threshold
 */

import { execSync, spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import net from "node:net";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "..");
const BASELINE_DIR = process.env.AUTORESEARCH_BASELINE_DIR || "/workspace/autoresearch/baseline";
const CHROME_PATH = process.env.CHROME_PATH || "/usr/bin/google-chrome";

const args = new Set(process.argv.slice(2));
const SAVE_BASELINE = args.has("--save-baseline");
const SKIP_BUILD = args.has("--skip-build");
const RUNS = Number(process.env.BENCH_RUNS || 5);
const VISUAL_DIFF_MAX = Number(process.env.VISUAL_DIFF_MAX || 0.035); // 3.5% max pixel diff

const SMOKE_ROUTES = [
  "/",
  "/projects",
  "/about",
  "/connect",
  "/build-log",
  "/now",
  "/lab",
  "/writing",
  "/robots.txt",
  "/sitemap.xml",
];

// Resolve puppeteer-core, pngjs, pixelmatch from repo or /workspace/autoresearch/tools
function loadTool(name) {
  const roots = [
    path.join(REPO_ROOT, "package.json"),
    "/workspace/autoresearch/tools/package.json",
  ];
  for (const r of roots) {
    if (fs.existsSync(r)) {
      try {
        return createRequire(r)(name);
      } catch {
        // try next
      }
    }
  }
  throw new Error(`Cannot resolve ${name}. Install it in /workspace/autoresearch/tools or repo.`);
}

const puppeteer = loadTool("puppeteer-core");
const { PNG } = loadTool("pngjs");
const pixelmatchModule = loadTool("pixelmatch");
const pixelmatch = pixelmatchModule.default || pixelmatchModule;

function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? (sorted[mid - 1] + sorted[mid]) / 2
    : sorted[mid];
}

function getFreePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.listen(0, "127.0.0.1", () => {
      const addr = srv.address();
      const port = typeof addr === "object" && addr ? addr.port : 3417;
      srv.close(() => resolve(port));
    });
    srv.on("error", reject);
  });
}

async function waitForServer(url, timeoutMs = 30000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.status === 200) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Server at ${url} did not become ready within ${timeoutMs}ms`);
}

async function runSingleMeasurement(browser, baseUrl) {
  const context = await browser.createBrowserContext();
  const page = await context.newPage();
  try {
    await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    await page.setCacheEnabled(false);

    const client = await page.createCDPSession();
    await client.send("Network.enable");
    await client.send("Network.setCacheDisabled", { cacheDisabled: true });
    // Mobile Slow 4G throttling (matches Lighthouse mobile profile)
    await client.send("Network.emulateNetworkConditions", {
      offline: false,
      latency: 150,
      downloadThroughput: (1.6 * 1024 * 1024) / 8,
      uploadThroughput: (750 * 1024) / 8,
      connectionType: "cellular4g",
    });
    // 4x CPU slowdown (matches Lighthouse mobile profile)
    await client.send("Emulation.setCPUThrottlingRate", { rate: 4 });

    const scriptRequests = new Map();
    let totalJsBytes = 0;

    client.on("Network.responseReceived", (e) => {
      if (e.type === "Script" || (e.response?.mimeType || "").includes("javascript")) {
        scriptRequests.set(e.requestId, true);
      }
    });
    client.on("Network.loadingFinished", (e) => {
      if (scriptRequests.has(e.requestId)) {
        totalJsBytes += e.encodedDataLength || 0;
      }
    });

    await page.evaluateOnNewDocument(() => {
      window.__bench = { lcp: 0, lcpElement: "", fcp: 0, longTasks: [] };
      try {
        new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) {
            window.__bench.lcp = entry.startTime;
            const el = entry.element;
            window.__bench.lcpElement = el
              ? `${el.tagName.toLowerCase()}${el.id ? "#" + el.id : ""}${el.className && typeof el.className === "string" ? "." + el.className.trim().split(/\s+/).slice(0, 2).join(".") : ""}`
              : "";
          }
        }).observe({ type: "largest-contentful-paint", buffered: true });
      } catch {}
      try {
        new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) {
            if (entry.name === "first-contentful-paint") {
              window.__bench.fcp = entry.startTime;
            }
          }
        }).observe({ type: "paint", buffered: true });
      } catch {}
      try {
        new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) {
            window.__bench.longTasks.push({ start: entry.startTime, duration: entry.duration });
          }
        }).observe({ type: "longtask", buffered: true });
      } catch {}
    });

    await page.goto(baseUrl + "/", { waitUntil: "load", timeout: 45000 });
    await page.evaluate(() => document.fonts ? document.fonts.ready : Promise.resolve());
    await new Promise((r) => setTimeout(r, 1200));

    // Finalize LCP observation with a harmless pointer event
    await page.mouse.click(1, 1).catch(() => {});
    await new Promise((r) => setTimeout(r, 150));

    const metrics = await page.evaluate(() => {
      const b = window.__bench || { lcp: 0, lcpElement: "", fcp: 0, longTasks: [] };
      const nav = performance.getEntriesByType("navigation")[0];
      const fcp = b.fcp || 0;
      let tbt = 0;
      for (const lt of b.longTasks) {
        if (lt.start + lt.duration >= fcp) {
          tbt += Math.max(0, lt.duration - 50);
        }
      }
      return {
        lcp_ms: Math.round(b.lcp * 10) / 10,
        lcp_element: b.lcpElement,
        fcp_ms: Math.round(fcp * 10) / 10,
        tbt_ms: Math.round(tbt * 10) / 10,
        dcl_ms: nav ? Math.round(nav.domContentLoadedEventEnd * 10) / 10 : 0,
      };
    });

    return {
      ...metrics,
      js_kb: Math.round((totalJsBytes / 1024) * 10) / 10,
    };
  } finally {
    await context.close();
  }
}

async function captureDeterministicScreenshot(browser, baseUrl, width, height, outPath) {
  const context = await browser.createBrowserContext();
  const page = await context.newPage();
  try {
    await page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
    await page.setViewport({ width, height, deviceScaleFactor: 1 });
    await page.goto(baseUrl + "/", { waitUntil: "networkidle2", timeout: 30000 });
    await page.evaluate(() => document.fonts ? document.fonts.ready : Promise.resolve());
    // Pause any CSS animations for deterministic visual comparison
    await page.addStyleTag({
      content: "*, *::before, *::after { animation-play-state: paused !important; transition: none !important; }",
    });
    await new Promise((r) => setTimeout(r, 400));
    await page.screenshot({ path: outPath, fullPage: false });
  } finally {
    await context.close();
  }
}

function comparePngs(baselinePath, currentPath) {
  const img1 = PNG.sync.read(fs.readFileSync(baselinePath));
  const img2 = PNG.sync.read(fs.readFileSync(currentPath));
  if (img1.width !== img2.width || img1.height !== img2.height) {
    return { diffRatio: 1, diffPixels: img1.width * img1.height, reason: "dimension_mismatch" };
  }
  const diff = new PNG({ width: img1.width, height: img1.height });
  const diffPixels = pixelmatch(img1.data, img2.data, diff.data, img1.width, img1.height, {
    threshold: 0.15,
    includeAA: false,
  });
  const total = img1.width * img1.height;
  return { diffRatio: diffPixels / total, diffPixels, total };
}

async function main() {
  const startedAt = Date.now();

  // 1. Guardrail: verify (typecheck, content validation, tests, secret & private-name guards)
  if (!SKIP_BUILD) {
    console.log("[benchmark] Running npm run verify...");
    try {
      execSync("npm run verify", { cwd: REPO_ROOT, stdio: "pipe", encoding: "utf8" });
    } catch (err) {
      console.error("[benchmark] FAIL: npm run verify failed");
      console.error((err.stdout || "") + "\n" + (err.stderr || ""));
      process.exit(1);
    }

    // 2. Guardrail: production build
    console.log("[benchmark] Running npm run build...");
    try {
      execSync("npm run build", { cwd: REPO_ROOT, stdio: "pipe", encoding: "utf8" });
    } catch (err) {
      console.error("[benchmark] FAIL: npm run build failed");
      console.error((err.stdout || "") + "\n" + (err.stderr || ""));
      process.exit(1);
    }
  }

  // 3. Start production server
  const port = await getFreePort();
  const baseUrl = `http://127.0.0.1:${port}`;
  console.log(`[benchmark] Starting next start on ${baseUrl}...`);
  const server = spawn("npx", ["next", "start", "-p", String(port), "-H", "127.0.0.1"], {
    cwd: REPO_ROOT,
    stdio: ["ignore", "pipe", "pipe"],
    env: { ...process.env, NODE_ENV: "production" },
    detached: true,
  });

  let serverErr = "";
  server.stderr.on("data", (d) => { serverErr += d.toString(); });

  let browser;
  try {
    await waitForServer(baseUrl + "/");

    // 4. Smoke routes guardrail
    console.log(`[benchmark] Checking ${SMOKE_ROUTES.length} smoke routes...`);
    for (const route of SMOKE_ROUTES) {
      const res = await fetch(baseUrl + route, { redirect: "manual" });
      if (res.status !== 200) {
        throw new Error(`Smoke route ${route} returned HTTP ${res.status} (expected 200)`);
      }
    }

    // 5. Launch headless Chrome
    browser = await puppeteer.launch({
      executablePath: CHROME_PATH,
      headless: "new",
      args: [
        "--no-sandbox",
        "--disable-setuid-sandbox",
        "--disable-dev-shm-usage",
        "--disable-gpu",
      ],
    });

    // Warmup request (not counted) to prime Next.js route compilation / caches
    await fetch(baseUrl + "/");

    // 6. Run 5 mobile-throttled measurements
    console.log(`[benchmark] Running ${RUNS} mobile-throttled runs on /...`);
    const runs = [];
    for (let i = 0; i < RUNS; i++) {
      const m = await runSingleMeasurement(browser, baseUrl);
      runs.push(m);
      console.log(`  run ${i + 1}/${RUNS}: LCP=${m.lcp_ms}ms (${m.lcp_element}), JS=${m.js_kb}KB, TBT=${m.tbt_ms}ms, FCP=${m.fcp_ms}ms`);
    }

    const medianLcp = Math.round(median(runs.map((r) => r.lcp_ms)) * 10) / 10;
    const medianJsKb = Math.round(median(runs.map((r) => r.js_kb)) * 10) / 10;
    const medianTbt = Math.round(median(runs.map((r) => r.tbt_ms)) * 10) / 10;
    const medianFcp = Math.round(median(runs.map((r) => r.fcp_ms)) * 10) / 10;

    if (!medianLcp || medianLcp <= 0) {
      throw new Error("Invalid LCP measurement (0ms)");
    }

    // 7. Visual diff guardrail
    fs.mkdirSync(BASELINE_DIR, { recursive: true });
    const baseMob = path.join(BASELINE_DIR, "baseline-mobile.png");
    const baseDesk = path.join(BASELINE_DIR, "baseline-desktop.png");
    const curMob = path.join(BASELINE_DIR, "current-mobile.png");
    const curDesk = path.join(BASELINE_DIR, "current-desktop.png");

    await captureDeterministicScreenshot(browser, baseUrl, 390, 844, SAVE_BASELINE ? baseMob : curMob);
    await captureDeterministicScreenshot(browser, baseUrl, 1440, 900, SAVE_BASELINE ? baseDesk : curDesk);

    let visualDiff = { mobile: 0, desktop: 0 };
    if (!SAVE_BASELINE) {
      if (!fs.existsSync(baseMob) || !fs.existsSync(baseDesk)) {
        throw new Error(`Baseline screenshots missing in ${BASELINE_DIR}. Run with --save-baseline first.`);
      }
      const mobDiff = comparePngs(baseMob, curMob);
      const deskDiff = comparePngs(baseDesk, curDesk);
      visualDiff = {
        mobile: Math.round(mobDiff.diffRatio * 10000) / 10000,
        desktop: Math.round(deskDiff.diffRatio * 10000) / 10000,
      };
      console.log(`[benchmark] Visual diff: mobile=${(visualDiff.mobile * 100).toFixed(2)}%, desktop=${(visualDiff.desktop * 100).toFixed(2)}% (max=${(VISUAL_DIFF_MAX * 100).toFixed(1)}%)`);
      if (visualDiff.mobile > VISUAL_DIFF_MAX || visualDiff.desktop > VISUAL_DIFF_MAX) {
        throw new Error(`Visual diff exceeded threshold: mobile=${(visualDiff.mobile * 100).toFixed(2)}%, desktop=${(visualDiff.desktop * 100).toFixed(2)}% > ${(VISUAL_DIFF_MAX * 100).toFixed(1)}%`);
      }
    }

    const result = {
      ok: true,
      median_lcp_ms: medianLcp,
      median_js_kb: medianJsKb,
      median_tbt_ms: medianTbt,
      median_fcp_ms: medianFcp,
      lcp_element: runs[Math.floor(runs.length / 2)].lcp_element,
      runs,
      visual_diff: visualDiff,
      duration_s: Math.round((Date.now() - startedAt) / 100) / 10,
    };

    console.log("BENCHMARK_JSON: " + JSON.stringify(result));
  } finally {
    if (browser) await browser.close().catch(() => {});
    try { process.kill(-server.pid, "SIGKILL"); } catch { try { server.kill("SIGKILL"); } catch {} }
  }
  process.exit(0);
}

main().catch((err) => {
  console.error("[benchmark] ERROR:", err.message || err);
  process.exit(1);
});
