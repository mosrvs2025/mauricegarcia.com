"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { forecastUrl, parseForecast, parseGeo, zoneCity, type Place, type Sky, type Weather } from "@/lib/atmosphere";

const CACHE = "mg-atmosphere";
const FRESH_MS = 15 * 60_000;
type Cached = { at: number; place: Place; weather: Weather };

const SUN = "M12 7.5a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9z M12 2.5v2 M12 19.5v2 M2.5 12h2 M19.5 12h2 M5.3 5.3l1.4 1.4 M17.3 17.3l1.4 1.4 M5.3 18.7l1.4-1.4 M17.3 6.7l1.4-1.4";
const MOON = "M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10z";
const CLOUD = "M7 17.5h10a3.8 3.8 0 0 0 .4-7.6 5.6 5.6 0 0 0-10.8 1.2A3.3 3.3 0 0 0 7 17.5z";
const HIGH = "M7 14h10a3.6 3.6 0 0 0 .3-7.2A5.3 5.3 0 0 0 7.1 8 3 3 0 0 0 7 14z";
const ICONS: Record<Sky, string> = {
  clear: SUN, partly: `${CLOUD} M9 5.5A3.8 3.8 0 0 0 5 9`, cloud: CLOUD, fog: `${HIGH} M5 17.5h14 M7.5 20.5h9`,
  rain: `${HIGH} M8.5 17l-1 3 M12.5 17l-1 3 M16.5 17l-1 3`, snow: `${HIGH} M8 18.5h.01 M12 20.5h.01 M16 18.5h.01`, storm: `${HIGH} M12.5 14.5l-2 3.2h3l-2 3.3`,
};

const get = (url: string) => fetch(url, { signal: AbortSignal.timeout(6000), credentials: "omit", referrerPolicy: "no-referrer" }).then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))));
const optedOut = () => { const n = navigator as Navigator & { globalPrivacyControl?: boolean }; return n.doNotTrack === "1" || !!n.globalPrivacyControl; };

/**
 * The visitor's own time, and the weather where they are. The clock needs nothing. The weather asks GeoJS for an
 * approximate place from the connection, then Open-Meteo for the forecast; both are keyless and called from the browser.
 * With Do Not Track or Global Privacy Control on, no location is looked up unless the visitor taps the pin. Anything
 * that fails simply leaves the clock.
 */
export function LiveAtmosphere() {
  const [now, setNow] = useState<Date | null>(null);
  const [zone, setZone] = useState("");
  const [weather, setWeather] = useState<Weather | null>(null);
  const [locating, setLocating] = useState<"idle" | "busy" | "denied">("idle");
  const place = useRef<Place | null>(null);
  const last = useRef(0);

  const load = useCallback(async (p: Place) => {
    const w = parseForecast(await get(forecastUrl(p)), p);
    if (!w) return;
    place.current = p; last.current = Date.now(); setWeather(w);
    try { sessionStorage.setItem(CACHE, JSON.stringify({ at: last.current, place: p, weather: w } satisfies Cached)); } catch { /* only a cache */ }
  }, []);

  useEffect(() => {
    setNow(new Date()); setZone(Intl.DateTimeFormat().resolvedOptions().timeZone ?? "");
    const refresh = () => {
      if (document.hidden) return;
      setNow(new Date());
      if (place.current && Date.now() - last.current > FRESH_MS) { last.current = Date.now(); load(place.current).catch(() => undefined); }
    };
    const tick = setInterval(refresh, 1000);
    document.addEventListener("visibilitychange", refresh);
    let cached: Cached | null = null;
    try { cached = JSON.parse(sessionStorage.getItem(CACHE) ?? "null") as Cached | null; } catch { /* ignore */ }
    if (cached?.weather && cached.place && Date.now() - cached.at < FRESH_MS) { place.current = cached.place; last.current = cached.at; setWeather(cached.weather); }
    else if (!optedOut()) get("https://get.geojs.io/v1/ip/geo.json").then((d) => { const p = parseGeo(d); return p && !place.current ? load(p) : undefined; }).catch(() => undefined);
    return () => { clearInterval(tick); document.removeEventListener("visibilitychange", refresh); };
  }, [load]);

  const locate = () => {
    if (!("geolocation" in navigator)) return setLocating("denied");
    setLocating("busy");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => { load({ lat: coords.latitude, lon: coords.longitude, label: "Your location", country: place.current?.country ?? navigator.language.split("-")[1] }).then(() => setLocating("idle"), () => setLocating("idle")); },
      () => setLocating("denied"), { maximumAge: 600_000, timeout: 10_000 },
    );
  };

  const parts = now ? new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit", second: "2-digit" }).formatToParts(now) : null;
  const label = weather?.label || zoneCity(zone);
  return (
    <div className="atmo" role="group" aria-label="Your local time and weather">
      <time className="atmo-time" dateTime={now?.toISOString()}>
        {parts ? parts.map((p, i) => (p.type === "second" || (p.type === "literal" && parts[i + 1]?.type === "second") ? <span key={i} className="atmo-sec">{p.value}</span> : <span key={i}>{p.value}</span>)) : <span className="atmo-wait">--:--</span>}
      </time>
      {label && <span className="atmo-place">{label}</span>}
      {weather && (
        <span className="atmo-sky">
          <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d={weather.sky === "clear" && !weather.day ? MOON : ICONS[weather.sky]} fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" /></svg>
          <b>{weather.temp}°{weather.unit}</b><span className="atmo-cond">{weather.condition}</span>
        </span>
      )}
      {now && (
        <button type="button" className="atmo-pin" onClick={locate} disabled={locating === "busy"} data-state={locating} aria-label="Use my exact location for the weather" title={locating === "denied" ? "Location is off for this site" : "Use my exact location for the weather"}>
          <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 4.5a7.5 7.5 0 1 0 0 15 7.5 7.5 0 0 0 0-15z M12 2v5 M12 17v5 M2 12h5 M17 12h5" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" /></svg>
        </button>
      )}
      <span className="cx-status" role="status">{locating === "denied" ? "Location is off for this site." : ""}</span>
    </div>
  );
}
