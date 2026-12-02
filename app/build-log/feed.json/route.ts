import { jsonFeed, loadBuildLog } from "@/lib/build-log";

export const dynamic = "force-static";

export function GET() {
  return new Response(JSON.stringify(jsonFeed(loadBuildLog()), null, 2), { headers: { "Content-Type": "application/feed+json; charset=utf-8", "Cache-Control": "public, max-age=0, s-maxage=3600" } });
}
