/**
 * Server only. The source repository is named by ECHOTIDE_SOURCE_REPO ("owner/name") and must never reach the browser
 * or be written into this repository; pass the returned plain data to components instead.
 */
import "server-only";
import { FALLBACK, type Release } from "./release";
import { loadRelease } from "./release-source";

/** So a brief GitHub failure on a warm server does not step the page back to the committed snapshot. */
let lastGood: Release | undefined;

export async function echotideRelease(): Promise<Release> {
  const release = await loadRelease(process.env.ECHOTIDE_SOURCE_REPO?.trim());
  if (release) lastGood = release;
  return release ?? lastGood ?? FALLBACK;
}
