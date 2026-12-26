import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { allowSubmission } from "../contact";
import { sameOrigin } from "../studio/auth";
import { ALFIE_LIMITS } from "./types";

const fail = (error: string, status: number) => ({ ok: false as const, res: NextResponse.json({ error }, { status, headers: { "Cache-Control": "no-store" } }) });

/** The checks every public Alfie POST shares: same origin, a size cap, a per-client rate limit, and a JSON object. */
export async function readPost(req: Request, route: string, limit: number, tooMany: string, maxBytes: number = ALFIE_LIMITS.bodyBytes) {
  if (!sameOrigin(req)) return fail("Invalid origin", 403);
  if (Number(req.headers.get("content-length") ?? 0) > maxBytes) return fail("Request too large", 413);
  const raw = await req.text();
  if (Buffer.byteLength(raw) > maxBytes) return fail("Request too large", 413);
  const client = req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "unknown";
  if (!allowSubmission(`alfie-${route}:${client}`, Date.now(), limit)) return fail(tooMany, 429);
  try {
    const body: unknown = JSON.parse(raw);
    if (body && typeof body === "object" && !Array.isArray(body)) return { ok: true as const, body: body as Record<string, unknown> };
  } catch { /* falls through */ }
  return fail("Invalid request", 400);
}

/** A random per-tab id made by the widget. Anything else is dropped, so it can never carry someone's details. */
export const cleanSession = (v: unknown) => (typeof v === "string" && /^[a-z0-9-]{8,40}$/i.test(v) ? v : "anonymous");
/** A pathname only: no query string, no fragment. */
export const cleanPage = (v: unknown) => (typeof v === "string" && /^\/[A-Za-z0-9/_-]{0,120}$/.test(v) ? v : "/");
export const cleanTopic = (v: unknown) => (typeof v === "string" && /^[a-z0-9:/_-]{1,80}$/i.test(v) ? v : "none");

/** Do Not Track and Global Privacy Control: Alfie still answers, but nothing about the visit is recorded. */
export const doNotRecord = (req: Request) => req.headers.get("dnt") === "1" || req.headers.get("sec-gpc") === "1";

const sha = (s: string) => crypto.createHash("sha256").update(s).digest();
export const ADMIN_TOKEN_MIN = 16;
/** True only for `Authorization: Bearer <ALFIE_ADMIN_TOKEN>`, compared in constant time. An unset or short token never matches. */
export function bearerIsAdmin(header: string | null, token = process.env.ALFIE_ADMIN_TOKEN): boolean {
  const expected = token?.trim() ?? "";
  const given = header?.match(/^Bearer\s+(\S+)$/i)?.[1] ?? "";
  const same = crypto.timingSafeEqual(sha(given), sha(expected));
  return same && expected.length >= ADMIN_TOKEN_MIN;
}
