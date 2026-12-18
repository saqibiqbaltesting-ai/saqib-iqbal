// Passcode gate — the single entry point for the portfolio.
// Stateless: nothing is stored, the passcode lives in SITE_PASSCODE (fallback "saqib786").

const PASSCODE = (process.env.SITE_PASSCODE || "saqib786").trim();

export const description = "Passcode gate — verifies the site entry passcode";

const attempts: Record<string, number[]> = {};
const MAX_TRIES = 12;
const WINDOW_MS = 60_000;

function ipOf(req: Request): string {
  const fwd = req.headers.get("x-forwarded-for") || "";
  const first = fwd.split(",")[0].trim();
  return first || req.headers.get("x-real-ip") || "local";
}

function tooMany(ip: string): boolean {
  const now = Date.now();
  const list = (attempts[ip] || []).filter((t) => now - t < WINDOW_MS);
  attempts[ip] = list;
  return list.length >= MAX_TRIES;
}

function noteFail(ip: string): void {
  const now = Date.now();
  const list = (attempts[ip] || []).filter((t) => now - t < WINDOW_MS);
  list.push(now);
  attempts[ip] = list;
}

export async function POST(req: Request): Promise<Response> {
  const ip = ipOf(req);

  if (tooMany(ip)) {
    return Response.json(
      { ok: false, error: "rate-limited" },
      { status: 429, headers: { "Cache-Control": "no-store" } }
    );
  }

  let passcode = "";
  try {
    const body = (await req.json()) as { passcode?: unknown };
    passcode = typeof body?.passcode === "string" ? body.passcode.trim() : "";
  } catch {
    return Response.json(
      { ok: false, error: "bad-request" },
      { status: 400, headers: { "Cache-Control": "no-store" } }
    );
  }

  if (!passcode) {
    return Response.json(
      { ok: false, error: "empty" },
      { status: 400, headers: { "Cache-Control": "no-store" } }
    );
  }

  if (passcode.toLowerCase() === PASSCODE.toLowerCase()) {
    return Response.json(
      { ok: true },
      { headers: { "Cache-Control": "no-store" } }
    );
  }

  noteFail(ip);
  return Response.json(
    { ok: false, error: "wrong" },
    { status: 401, headers: { "Cache-Control": "no-store" } }
  );
}

export async function GET(): Promise<Response> {
  return Response.json(
    { ok: true, configured: Boolean(PASSCODE) },
    { headers: { "Cache-Control": "no-store" } }
  );
}
