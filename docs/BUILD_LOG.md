# Build log

A public, dated ledger of what is being built, at [`/build-log`](https://www.mauricegarcia.com/build-log). Data lives in `content/build-log.json` (newest first). Feeds: `/build-log/feed.xml` (RSS 2.0) and `/build-log/feed.json` (JSON Feed 1.1). Both carry each entry's links; see [Feeds](#feeds).

## Entry shape

`id` (stable lowercase slug, also the `#anchor`), `date` (`YYYY-MM-DD`), `project`, `title`, `summary` (300 characters or fewer), `status` (`shipped`, `in-progress`, `prototype`, `preview`, `experiment`), `links` (`{ label, url, kind }`, kind is `live`, `preview`, `repo`, `release`, `screenshot` or `pr`), `tags` (slugs), and optionally `image` (under `public/build-log/`) with `imageAlt`.

Rules, enforced by `npm run content:validate` and `tests/build-log.test.ts`:

- Unique ids, newest first. Every link is `https:` with no embedded credentials; the schema refuses `javascript:`, `data:` and `http:` outright, so they cannot load or render.
- No Discord invite links: `discord.gg`, `discord.new`, and `/invite` or `/invites` on `discord.com` or `discordapp.com`, including their subdomains.
- A link into a `mosrvs2025/<repo>` repository, on `github.com`, `gist.github.com`, `raw.githubusercontent.com`, `codeload.github.com` or `api.github.com/repos/…`, must be a repository that `content/sources.json` lists as public (or this site's own repository). Private source stays out. Hosts and paths are normalised before the check (trailing dots, percent-encoding, repeated slashes, `.git`), so those spellings do not get around it. A gist under the owner's account is refused too, because a gist is not a listed repository.
- State only what is verified and published. Say plainly when something is unfinished (use `preview`, `prototype` or `experiment`). No invented counts, users, revenue or screenshots.

## Feeds

Both are generated from `content/build-log.json` by `lib/build-log.ts` (`feedItems`, `jsonFeed`). An item's `id` and `url` are the entry's permalink, `https://www.mauricegarcia.com/build-log#<entry-id>`, and never change for an entry.

**RSS** (`/build-log/feed.xml`): `<description>` is the summary, then a blank line, then one plain-text line per link.

**JSON Feed 1.1** (`/build-log/feed.json`), per item:

| Field | Value |
| --- | --- |
| `id`, `url` | `https://www.mauricegarcia.com/build-log#<entry-id>` |
| `external_url` | URL of the entry's first `live`, `preview` or `release` link, in entry order. Omitted when there is none (for example an entry with only `repo` or `pr` links). |
| `title` | `<project>: <title>` |
| `content_text` | The summary; when the entry has links, then an empty line and one line per link, in entry order. |
| `date_published` | `<date>T12:00:00Z` |
| `tags` | `[<project>, ...tags]` |
| `image` | Absolute URL, only when the entry has an image. |
| `_build_log` | The custom extension object below. |

Link line format (RSS and `content_text`): `<Kind label>: <label> - <url>`, where the kind label is `Live`, `Preview`, `Source` (kind `repo`), `Release`, `Screenshot` or `Pull request`.

`_build_log` is an object (JSON Feed extensions must be objects) and is always present:

```json
{
  "project": "Ultimate Android",
  "status": "shipped",
  "links": [{ "label": "Release v2.48.0", "url": "https://github.com/…", "kind": "release" }]
}
```

- `project`: string, the entry's project name (not a slug).
- `status`: one of `shipped`, `in-progress`, `prototype`, `preview`, `experiment`.
- `links`: array, possibly empty, in entry order. Each element is exactly `{ "label": string, "url": string, "kind": string }`; `url` is always `https:` and `kind` is one of `live`, `preview`, `repo`, `release`, `screenshot`, `pr`.

The Ultron Discord bot reads `_build_log`. Adding a field is backwards compatible; renaming or removing one is not, so change this table, `jsonFeed()` and `tests/build-log.test.ts` together. The earlier array-valued `_links` field no longer exists.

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

## When work ships (keep the log, and Discord, current)

The Ultron bot in Mo's Lab polls `/build-log/feed.json` every ~15 minutes and posts each new entry to `#build-log` (oldest first, at most 5 per run). **Nothing posts unless an entry is merged here**, so the log going stale is what makes Discord go quiet. (Dec 1 to Dec 9, 2026 nothing was added, and on top of that the Ultron database move on Dec 5 dropped the channel setting, see below.)

Whenever public work ships (a release, a live site or game, a feature of a public product), add an entry in the same session:

```bash
npm run buildlog:ship -- --project "…" --title "…" --summary "…" --status shipped --link live="Open it=https://…" --tag …
```

`buildlog:ship` takes the same arguments as `buildlog:add`, validates, runs the tests, opens a PR and turns on auto-merge. Use `buildlog:add` instead if you want to review the diff or batch several entries. Do not log private repos, private dashboards, personal matters or anything about people who have not agreed to be named; the validator already refuses private repo links, non-https URLs and Discord invites.

`npm run buildlog:gaps` lists public releases from the last 7 days (`--days N`, `--strict` to fail) that have no entry. Run it after a release. It cannot see apps, sites or games without GitHub releases, so those need an entry by hand.

If the feed is current but `#build-log` is silent, check Ultron: `ultron.guild_settings.build_log_channel_id` must be set for the server (re-run `/buildlog setup` after any database move or restore) and `ultron.bot_state` key `build_log_poll` should show a recent `ok: true`.
