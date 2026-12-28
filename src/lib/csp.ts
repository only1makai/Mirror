// What a page of Mirror may load and talk to. If someone ever got a script or
// a link into a page, this is what stops it from running, or from sending a
// face photo or the sign-in cookie to another site.
//
// Scripts need the nonce, which is new for every page view. Styles don't,
// because React writes style attributes and those can't carry one.
export function contentSecurityPolicy(
  nonce: string,
  supabaseUrl: string,
  isDev: boolean,
): string {
  // Photos load from Supabase, and new ones are uploaded to it, straight from
  // the browser. It is the only other site a page may reach.
  const supabase = new URL(supabaseUrl).origin;
  return [
    "default-src 'none'",
    // 'wasm-unsafe-eval' lets the face shape scan start its engine. It covers
    // WebAssembly only, so text still can't be run as a script.
    // React's development build uses eval for its error messages.
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic' 'wasm-unsafe-eval'${isDev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    // blob: is a photo just taken, before it is saved.
    `img-src 'self' blob: ${supabase}`,
    "font-src 'self'",
    `connect-src 'self' ${supabase}`,
    "manifest-src 'self'",
    "worker-src 'self'",
    "base-uri 'none'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");
}
