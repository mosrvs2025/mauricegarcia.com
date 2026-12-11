import { rss, rssResponse } from "@/lib/feeds";
import { FEED_PATH, feedItems, loadBuildLog } from "@/lib/build-log";
import { site } from "@/lib/site";

export const dynamic = "force-static";

export function GET() {
  return rssResponse(rss({ title: `${site.name}: build log`, description: "A dated log of what I'm building, with links to the live demos, previews, releases and source.", path: FEED_PATH, link: "/build-log", items: feedItems(loadBuildLog()) }));
}
