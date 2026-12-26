import type { AlfieAction } from "@/lib/alfie/types";

let fallback = "";
/** A random id for this tab only: it groups one conversation and says nothing about who is having it. */
export function sessionId(): string {
  const make = () => (typeof crypto.randomUUID === "function" ? crypto.randomUUID() : `s-${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`);
  try {
    const saved = sessionStorage.getItem("mg-alfie");
    if (saved) return saved;
    const id = make(); sessionStorage.setItem("mg-alfie", id); return id;
  } catch { return (fallback ||= make()); }
}

export const postAlfie = (route: "chat" | "leads" | "log", body: Record<string, unknown>, init: RequestInit = {}) =>
  fetch(`/api/alfie/${route}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...body, sessionId: sessionId(), page: location.pathname }), ...init });

/** Fire and forget: losing one of these must never be noticeable. */
export function logAlfie(action: AlfieAction, topic: string) {
  postAlfie("log", { action, topic }, { keepalive: true }).catch(() => undefined);
}
