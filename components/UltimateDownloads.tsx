import { ultimateApkAttrs, ultimateReleaseAttrs } from "@/lib/analytics";
import { SqueezeCompare } from "@/components/SqueezeCompare";
import { ReleaseBadge } from "@/components/ReleaseBadge";
import { editionAsset, formatBytes, ULTIMATE_EDITIONS, type LiveRelease, type UltimateEditionId } from "@/lib/github-releases";

const FEATURED: UltimateEditionId[] = ["squeeze", "ultimate", "ultimatePlus"];
const REST: UltimateEditionId[] = ["studio", "pluck", "traffic", "audio", "watch"];

function DownloadButton({ release, id, primary }: { release: LiveRelease; id: UltimateEditionId; primary?: boolean }) {
  const asset = editionAsset(release, id);
  const edition = ULTIMATE_EDITIONS.find((e) => e.id === id)!;
  if (!asset) return <p className="j-muted">This release has no {edition.label} file.</p>;
  return (
    <a
      className={primary ? "btn btn-fill j-shine" : "btn btn-ghost"}
      href={asset.url}
      rel="noopener noreferrer"
      {...ultimateApkAttrs(id, asset.url)}
    >
      <span>Download {edition.label}</span>
      {asset.size ? <span className="dl-size">{formatBytes(asset.size)}</span> : null}
    </a>
  );
}

export function UltimateDownloads({ release }: { release: LiveRelease }) {
  const checksums = editionAsset(release, "checksums");
  return (
    <section className="udl" aria-labelledby="udl-h" data-float-clear>
      <div className="udl-head">
        <p className="eyebrow">Download</p>
        <h2 className="display" id="udl-h">Get the Android apps</h2>
        <ReleaseBadge release={release} trackUltimate />
        {release.highlights.length > 0 && (
          <ul className="udl-notes">
            {release.highlights.slice(0, 4).map((h) => <li key={h}>{h}</li>)}
          </ul>
        )}
      </div>

      <div className="udl-featured">
        {FEATURED.map((id) => {
          const edition = ULTIMATE_EDITIONS.find((e) => e.id === id)!;
          return (
            <article key={id} className={`udl-card${id === "squeeze" ? " udl-squeeze" : ""}`}>
              <p className="eyebrow">{id === "squeeze" ? "Standalone compressor" : id === "ultimate" ? "Offline suite" : "Full suite"}</p>
              <h3 className="display">{edition.label}</h3>
              <p>{edition.blurb}</p>
              {id === "squeeze" && (
                <>
                  <ul className="udl-pills">
                    <li>Hardware HEVC / H.264</li>
                    <li>Discord (10 MB)</li>
                    <li>Email (25 MB)</li>
                  </ul>
                  <SqueezeCompare />
                </>
              )}
              <DownloadButton release={release} id={id} primary={id === "squeeze" || id === "ultimatePlus"} />
            </article>
          );
        })}
      </div>

      <div className="udl-rest">
        <h3 className="display">More editions from the same release</h3>
        <ul>
          {REST.map((id) => {
            const edition = ULTIMATE_EDITIONS.find((e) => e.id === id)!;
            const asset = editionAsset(release, id);
            return (
              <li key={id}>
                <div>
                  <strong>{edition.label}</strong>
                  <p>{edition.blurb}</p>
                </div>
                {asset ? (
                  <a className="btn btn-ghost" href={asset.url} rel="noopener noreferrer" {...ultimateApkAttrs(id, asset.url)}>
                    Download{asset.size ? ` · ${formatBytes(asset.size)}` : ""}
                  </a>
                ) : <span className="j-muted">Not in this release</span>}
              </li>
            );
          })}
        </ul>
      </div>

      <div className="udl-install">
        <h3 className="display">Install on Android 10+</h3>
        <ol>
          <li>On the phone, download the APK you want.</li>
          <li>Open the file and allow installing from your browser when Android asks.</li>
          <li>Updating over an older build keeps your data when both were signed by this project&apos;s key.</li>
        </ol>
        <p>
          {checksums ? <a className="j-link" href={checksums.url} rel="noopener noreferrer" {...ultimateReleaseAttrs("checksums", checksums.url)}>SHA-256 checksums</a> : "SHA-256 checksums"}
          {" "}list each file. The signing certificate SHA-256 is <code>d2143ab20357ef4678fe3e4f87197860b3e6121fc1342591993bf7b8086bfd7d</code>.
        </p>
        <p className="j-muted">Sideload from GitHub Releases. Listing every installed app needs a permission Google Play restricts. This site has not independently built or run the APKs.</p>
      </div>
    </section>
  );
}
