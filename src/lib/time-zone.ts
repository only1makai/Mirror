import "server-only";
import { cookies, headers } from "next/headers";
import { TIME_ZONE_COOKIE } from "@/lib/day";

// The server runs in UTC, where an evening in California is already tomorrow,
// so a check-in made after dinner used to land on the wrong day. The browser
// leaves its zone in a cookie; Vercel's guess from the IP address covers the
// first visit, before that cookie exists.
export async function userTimeZone(): Promise<string> {
  const candidates = [
    (await cookies()).get(TIME_ZONE_COOKIE)?.value,
    (await headers()).get("x-vercel-ip-timezone"),
  ];
  for (const zone of candidates) {
    if (!zone) continue;
    try {
      new Intl.DateTimeFormat("en-US", { timeZone: zone });
      return zone;
    } catch {
      // Not a zone this runtime knows. Try the next one.
    }
  }
  return "UTC";
}
