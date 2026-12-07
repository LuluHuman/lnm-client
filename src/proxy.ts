// src/proxy.ts
import { NextResponse, type NextRequest } from "next/server";
import { checkSession, respondWithUpdatedSession, toSessionToken } from "./lib/sessionHandler";

function toLogin(request: NextRequest) {
    const fromURL = new URL(request.url)
    const from = fromURL.pathname + "?" + fromURL.searchParams.toString()
    const response = NextResponse.redirect(new URL(`/login?from=${encodeURIComponent(from)}`, request.url));
    response.cookies.delete("session");
    return response;
}

export async function proxy(request: NextRequest) {
    const checkedSession = await checkSession(request)
    if (checkedSession.isLoggedIn === false) return toLogin(request);
    if (checkedSession.isLoggedIn === null) return new Response("An error occured while connecting to navidrome server")

    const response = NextResponse.next();
    if (checkedSession.newToken && checkedSession.session) return respondWithUpdatedSession(response, checkedSession.session)
    return response;
}

export const config = {
    // Skips API routes, the login page, Next assets and any path containing a dot
    matcher: ["/((?!api|login|_next/static|_next/image|.*\\..*).*)"],
};