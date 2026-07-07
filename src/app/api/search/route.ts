import { source } from "@/lib/source";
import { createFromSource } from "fumadocs-core/search/server";
import { NextResponse } from "next/server";
import { checkRateLimit, getClientIp, LIMITS } from "@/lib/rate-limit";

const search = createFromSource(source);

export async function GET(request: Request) {
  const ip = getClientIp(request);
  const rl = await checkRateLimit("search", ip, LIMITS.search.limit, LIMITS.search.windowSec);

  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many searches. Please try again later." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } },
    );
  }

  return search.GET(request);
}
