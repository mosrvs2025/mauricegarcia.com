# Build log

A public, dated ledger of what is being built, at [`/build-log`](https://www.mauricegarcia.com/build-log). Data lives in `content/build-log.json` (newest first). Feeds: `/build-log/feed.xml` (RSS) and `/build-log/feed.json` (JSON Feed 1.1; each item carries its links in `_links`).

## Entry shape

`id` (stable lowercase slug, also the `#anchor`), `date` (`YYYY-MM-DD`), `project`, `title`, `summary` (300 characters or fewer), `status` (`shipped`, `in-progress`, `prototype`, `preview`, `experiment`), `links` (`{ label, url, kind }`, kind is `live`, `preview`, `repo`, `release`, `screenshot` or `pr`), `tags` (slugs), and optionally `image` (under `public/build-log/`) with `imageAlt`.

Rules, enforced by `npm run content:validate` and `tests/build-log.test.ts`:

- Unique ids, newest first. Every link is `https:` with no embedded credentials; the schema refuses `javascript:`, `data:` and `http:` outright, so they cannot load or render.
- No Discord invite links: `discord.gg`, `discord.new`, and `/invite` or `/invites` on `discord.com` or `discordapp.com`, including their subdomains.
- A link into a `mosrvs2025/<repo>` repository, on `github.com`, `gist.github.com`, `raw.githubusercontent.com`, `codeload.github.com` or `api.github.com/repos/…`, must be a repository that `content/sources.json` lists as public (or this site's own repository). Private source stays out. Hosts and paths are normalised before the check (trailing dots, percent-encoding, repeated slashes, `.git`), so those spellings do not get around it. A gist under the owner's account is refused too, because a gist is not a listed repository.
- State only what is verified and published. Say plainly when something is unfinished (use `preview`, `prototype` or `experiment`). No invented counts, users, revenue or screenshots.

## Adding an entry

```bash
npm run buildlog:add -- --project "Ultimate Android" --title "Ultimate 2.48.0: Example" \
  --summary "One or two factual sentences." --status shipped \
  --link release="Release v2.48.0=https://github.com/mosrvs2025/ultimate-android/releases/tag/v2.48.0" \
  --tag android --tag release
```

`--link kind=label=url` and `--tag` repeat. `--date` defaults to today, `--id` to a slug of the title; `--image /build-log/file.png --image-alt "…"` is optional. The script validates the whole log and refuses private repositories, non-https URLs and invite links; it writes nothing if validation fails. `CONTENT_DIR` (when set) is both read and written, so the script can be pointed at a scratch directory. Review the diff, run `npm run verify`, and open a PR.

## Analytics

- GA4 (`G-J4KMZHQTSP`, `components/Analytics.tsx`) is the only GA property. Skipped for Do Not Track and Global Privacy Control.
- Vercel Web Analytics and Speed Insights are mounted in `app/layout.tsx` (cookieless, aggregate).
- Every outbound link on `/build-log` carries `data-track="outbound_click"` plus `data-track-project`, `-entry`, `-kind`, `-host`, and `data-vercel-event="build_log_click"`. `ActionTracker` sends the GA4 event and, when `data-vercel-event` is set, the same string parameters as a Vercel custom event (`trackVercel` in `lib/analytics.ts`, also gated by Do Not Track and GPC). Build the attributes with `trackAttrs()` in `lib/build-log.ts`; do not hand-write them.
- Feed links send `feed_click` with a `feed` parameter. No names, emails or message text are ever sent.
