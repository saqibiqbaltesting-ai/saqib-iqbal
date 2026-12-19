import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { loadJSON, saveJSON } from "./blob-store.js";

const DATA_DIR = join(process.env.SAQIB_DATA_DIR || "/tmp/saqib-portfolio-data", "data");

export const description = "Self-healing endpoint — classifies client errors and repairs broken data files";

// The browser half (public/theme-v2.js) posts every uncaught error here. The
// answer tells it what to do: repair storage, drop the cache, or reload once.
// Separately, every POST also runs a data integrity pass, so a corrupt JSON
// file is rebuilt from its seed shape instead of taking the site down.

const LOG_FILE = "self-heal.json";
const MAX_LOG = 100;

type Heal = {
  kind: string;
  message: string;
  where: string;
  page: string;
  action: string;
  ts: number;
};

type Shape = "object" | "array" | "users" | "qa" | "guestbook" | "count" | "msgs" | "scores" | "shers" | "ratings" | "map" | "quiz";

// every data file the site owns, with the shape it must keep
const DATA_SHAPES: Record<string, Shape> = {
  "contact-msgs.json": "msgs",
  "gallery-lock.json": "object",
  "guestbook.json": "guestbook",
  "hearts.json": "count",
  "photo-reactions.json": "map",
  "portfolio-users.json": "users",
  "qa.json": "qa",
  "quiz-scores.json": "scores",
  "quiz.json": "object",
  "ratings.json": "ratings",
  "site-settings.json": "object",
  "user-shers.json": "shers",
  "visitors.json": "count",
  "visitor-geo.json": "object",
  "sher-likes.json": "map",
};

const DEFAULTS: Record<string, unknown> = {
  "contact-msgs.json": { msgs: [] },
  "gallery-lock.json": { pass: "saqib786" },
  "guestbook.json": [],
  "hearts.json": { count: 0 },
  "photo-reactions.json": {},
  "portfolio-users.json": { users: [] },
  "qa.json": { qa: [] },
  "quiz-scores.json": { scores: [] },
  "ratings.json": { ratings: {} },
  "site-settings.json": { heroSub: "", social: {}, accent: "", updatedAt: 0 },
  "user-shers.json": [],
  "visitors.json": { count: 0 },
  "visitor-geo.json": {},
  "sher-likes.json": {},
};

const cut = (v: unknown, n: number) => String(v ?? "").replace(/[\r\n\t]/g, " ").slice(0, n);

function valid(shape: Shape, data: unknown): boolean {
  if (data === null || data === undefined) return false;
  const isObj = typeof data === "object";
  switch (shape) {
    case "array": return Array.isArray(data);
    case "guestbook":
    case "shers": return Array.isArray(data);
    case "msgs": return isObj && Array.isArray((data as any).msgs);
    case "qa": return isObj && Array.isArray((data as any).qa);
    case "scores": return isObj && Array.isArray((data as any).scores);
    case "users": return isObj && Array.isArray((data as any).users);
    case "count": return isObj && typeof (data as any).count === "number";
    case "ratings": return isObj && typeof (data as any).ratings === "object";
    case "map": return isObj && !Array.isArray(data);
    case "object": return isObj && !Array.isArray(data);
    default: return isObj;
  }
}

async function repairData(): Promise<string[]> {
  const fixed: string[] = [];
  for (const [name, shape] of Object.entries(DATA_SHAPES)) {
    const file = join(DATA_DIR, name);
    if (!existsSync(file)) continue; // nothing on disk yet — not our business
    let broken = false;
    let data: unknown = null;
    try {
      data = JSON.parse(readFileSync(file, "utf-8"));
      broken = !valid(shape, data);
    } catch {
      broken = true;
    }
    if (!broken) continue;
    const seed = DEFAULTS[name];
    if (seed === undefined) continue;
    try {
      mkdirSync(DATA_DIR, { recursive: true });
      writeFileSync(file, JSON.stringify(seed));
      await saveJSON(name, seed);
      fixed.push(name);
    } catch {}
  }
  return fixed;
}

function decide(message: string, kind: string): { action: string; why: string } {
  const m = message.toLowerCase();
  if (/chunkloaderror|loading chunk|importing a module script failed/.test(m))
    return { action: "cache-reload", why: "stale bundle after a deploy" };
  if (/quotaexceeded|localstorage|sessionstorage|json\.parse|unexpected token/.test(m))
    return { action: "storage", why: "corrupt browser storage" };
  if (/failed to fetch|networkerror|load failed|network request failed/.test(m))
    return { action: "cache", why: "network hiccup" };
  if (/cannot read|undefined is not|is not a function|null is not an object/.test(m))
    return { action: "reload", why: "stale DOM state" };
  if (kind === "resource") return { action: "none", why: "media asset missing" };
  return { action: "none", why: "logged" };
}

export async function POST(req: Request): Promise<Response> {
  let body: Record<string, unknown> = {};
  try { body = (await req.json()) as Record<string, unknown>; } catch { return Response.json({ ok: false }, { status: 400 }); }

  const message = cut(body.message, 300);
  if (!message) return Response.json({ ok: false, error: "empty" }, { status: 400 });
  const kind = cut(body.kind, 24) || "error";
  const { action, why } = decide(message, kind);

  const rec: Heal = {
    kind,
    message,
    where: cut(body.where, 200),
    page: cut(body.page, 120),
    action,
    ts: Number(body.ts) || Date.now(),
  };

  // never let the log or the repair step break the answer
  let fixed: string[] = [];
  try {
    const prev = (await loadJSON(LOG_FILE)) as { events?: Heal[] } | null;
    const list = prev && Array.isArray(prev.events) ? prev.events : [];
    list.push(rec);
    await saveJSON(LOG_FILE, { events: list.slice(-MAX_LOG) });
    fixed = await repairData();
  } catch {}

  return Response.json({ ok: true, action, why, fixed }, { status: 200, headers: { "Cache-Control": "no-store" } });
}

// GET is a health probe: verifies every data file and repairs what is broken.
export async function GET(): Promise<Response> {
  const fixed = await repairData().catch(() => [] as string[]);
  let logged = 0;
  try {
    const j = (await loadJSON(LOG_FILE)) as { events?: Heal[] } | null;
    logged = j && Array.isArray(j.events) ? j.events.length : 0;
  } catch {}
  return Response.json(
    { ok: true, checked: Object.keys(DATA_SHAPES).length, fixed, logged },
    { headers: { "Cache-Control": "no-store" } }
  );
}
