import { createServerClient } from "@supabase/ssr";
import { isAuthRetryableFetchError } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
// Relative, not "@/": this module is pulled into the middleware bundle, which
// is emitted without tsconfig path resolution.
import { contentSecurityPolicy } from "../csp";
import { cookieOptions } from "./cookie-options";
import { timeoutFetch } from "./timeout-fetch";

// Refreshes the auth session on every request and gates protected routes.
export async function updateSession(request: NextRequest) {
  // Next.js reads the nonce from the request's copy of this header and puts it
  // on its own scripts. The browser enforces the response's copy.
  const nonce = btoa(crypto.randomUUID());
  const csp = contentSecurityPolicy(
    nonce,
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NODE_ENV === "development",
  );
  // Built again after the cookies change, so the page sees the refreshed ones.
  function pass() {
    const headers = new Headers(request.headers);
    headers.set("x-nonce", nonce);
    headers.set("Content-Security-Policy", csp);
    const res = NextResponse.next({ request: { headers } });
    res.headers.set("Content-Security-Policy", csp);
    return res;
  }

  let response = pass();

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      // This getUser() call sits in front of every single navigation. With no
      // timeout, one stalled auth request blocks the whole app, not one page.
      global: { fetch: timeoutFetch },
      cookieOptions,
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(
          cookiesToSet: {
            name: string;
            value: string;
            options?: Record<string, unknown>;
          }[],
        ) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value),
          );
          response = pass();
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
        },
      },
    },
  );

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  const path = request.nextUrl.pathname;
  const isPublic =
    path === "/login" ||
    path.startsWith("/auth") ||
    path.startsWith("/_next") ||
    path === "/manifest.webmanifest" ||
    path === "/sw.js" ||
    path === "/offline.html" ||
    path.startsWith("/icons");

  // Supabase not answering says nothing about who this is. Sending the user to
  // sign in again would be wrong, and couldn't work anyway. Let the page load:
  // it shows the failure, and row level security still guards the data.
  if (isAuthRetryableFetchError(error)) return response;

  if (!user && !isPublic) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    return NextResponse.redirect(url);
  }

  if (user && path === "/login") {
    const url = request.nextUrl.clone();
    url.pathname = "/";
    return NextResponse.redirect(url);
  }

  return response;
}
