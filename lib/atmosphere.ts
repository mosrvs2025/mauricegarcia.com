/** Pure helpers for the live time and weather strip (components/LiveAtmosphere.tsx). No keys, no server. */
export type Sky = "clear" | "partly" | "cloud" | "fog" | "rain" | "snow" | "storm";
export type Place = { lat: number; lon: number; label: string; country?: string };
export type Weather = { temp: number; unit: "F" | "C"; condition: string; sky: Sky; day: boolean; label: string };

/** WMO weather interpretation codes, as Open-Meteo documents them. */
export function describeWeather(code: number): { condition: string; sky: Sky } | null {
  if (code === 0) return { condition: "Clear", sky: "clear" };
  if (code === 1) return { condition: "Mostly clear", sky: "partly" };
  if (code === 2) return { condition: "Partly cloudy", sky: "partly" };
  if (code === 3) return { condition: "Overcast", sky: "cloud" };
  if (code === 45 || code === 48) return { condition: "Fog", sky: "fog" };
  if (code >= 51 && code <= 57) return { condition: "Drizzle", sky: "rain" };
  if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) return { condition: code >= 80 ? "Showers" : "Rain", sky: "rain" };
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return { condition: "Snow", sky: "snow" };
  if (code >= 95 && code <= 99) return { condition: "Thunderstorm", sky: "storm" };
  return null;
}

const FAHRENHEIT = new Set(["US", "BS", "BZ", "KY", "PW", "FM", "MH", "LR"]);
export const unitFor = (country?: string): "F" | "C" => (FAHRENHEIT.has((country ?? "").toUpperCase()) ? "F" : "C");

/** Two decimals is about a kilometre: plenty for weather, and no more precise than it needs to be. */
const round = (n: number) => Math.round(n * 100) / 100;
export const forecastUrl = (p: Place) =>
  `https://api.open-meteo.com/v1/forecast?latitude=${round(p.lat)}&longitude=${round(p.lon)}&current=temperature_2m,weather_code,is_day&temperature_unit=${unitFor(p.country) === "F" ? "fahrenheit" : "celsius"}`;

const text = (v: unknown) => (typeof v === "string" ? v.trim().slice(0, 60) : "");
export function parseGeo(data: unknown): Place | null {
  const d = (data ?? {}) as Record<string, unknown>;
  const lat = Number(d.latitude ?? NaN), lon = Number(d.longitude ?? NaN);
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) return null;
  return { lat, lon, label: text(d.city) || text(d.region) || text(d.country), country: text(d.country_code) || undefined };
}
export function parseForecast(data: unknown, place: Place): Weather | null {
  const c = ((data ?? {}) as { current?: Record<string, unknown> }).current;
  const temp = c?.temperature_2m, sky = typeof c?.weather_code === "number" ? describeWeather(c.weather_code) : null;
  if (typeof temp !== "number" || !Number.isFinite(temp) || !sky) return null;
  return { temp: Math.round(temp), unit: unitFor(place.country), ...sky, day: c?.is_day !== 0, label: place.label };
}
/** "America/Los_Angeles" → "Los Angeles": the honest label when there is a clock but no location. */
export const zoneCity = (zone: string) => (zone.includes("/") ? zone.split("/").pop()!.replace(/_/g, " ") : "");
