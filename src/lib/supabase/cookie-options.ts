// The sign-in cookie only ever travels over HTTPS. Shared by the three clients,
// because any of them may be the one that refreshes it. Off in development,
// where some browsers refuse a secure cookie from http://localhost.
//
// It can't be httpOnly: photos upload straight from the browser, which needs
// the token. The content security policy is what guards it from scripts.
export const cookieOptions = { secure: process.env.NODE_ENV === "production" };
