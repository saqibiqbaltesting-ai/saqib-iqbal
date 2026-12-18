import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
export const description = "Site rating — 5 stars, one per user, average public";

const DIR = join(process.env.SAQIB_DATA_DIR || "/tmp/saqib-portfolio-data", "data");
const FILE = join(DIR, "ratings.json");

const load = (): Record<string, number> => {
  try {
    const d = JSON.parse(readFileSync(FILE, "utf-8"));
    return d.ratings && typeof d.ratings === "object" ? d.ratings : {};
  } catch {
    return {};
  }
};

const save = (ratings: Record<string, number>) => {
  mkdirSync(DIR, { recursive: true });
  writeFileSync(FILE, JSON.stringify({ ratings }));
};

// Accounts were decommissioned, so a rating is keyed by an anonymous per-browser
// client id (localStorage "sq-cid") instead of an account email. Still one vote
// per id, still server-side validated.
const keyOf = (cid: unknown): string | null => {
  const k = String(cid ?? "").trim().toLowerCase();
  return k.length >= 8 && k.length <= 64 ? k : null;
};

export async function GET(req: Request): Promise<Response> {
  const ratings = load();
  const vals = Object.values(ratings);
  const avg = vals.length ? Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 10) / 10 : 0;
  const url = new URL(req.url);
  const me = keyOf(url.searchParams.get("cid"));
  return Response.json({ ok: true, avg, count: vals.length, mine: me ? ratings[me] ?? null : null });
}

export async function POST(req: Request): Promise<Response> {
  const body = await req.json().catch(() => ({}));
  const stars = Number(body.stars ?? 0);
  if (!(stars >= 1 && stars <= 5)) return Response.json({ ok: false, error: "bad stars" }, { status: 400 });
  const key = keyOf(body.cid);
  if (!key) return Response.json({ ok: false, error: "bad client id" }, { status: 400 });
  const ratings = load();
  ratings[key] = stars;
  save(ratings);
  const vals = Object.values(ratings);
  const avg = Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 10) / 10;
  return Response.json({ ok: true, avg, count: vals.length, mine: stars }, { status: 201 });
}
