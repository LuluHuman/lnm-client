// src/proxy.ts
import { NextRequest, NextResponse } from "next/server";
import { checkSession, respondWithUpdatedSession } from "./lib/sessionHandler";

function toLogin(request: NextRequest) {
    const fromURL = new URL(request.url)
    const from = fromURL.pathname + "?" + fromURL.searchParams.toString()
    const response = NextResponse.redirect(new URL(`/login?from=${encodeURIComponent(from)}`, request.url));
    response.cookies.delete("session");
    return response;
}

export async function proxy(request: NextRequest) {
    const checkedSession = await checkSession(request)
    var response: NextResponse | undefined = undefined

    if (request.nextUrl.pathname === "/login") {
        if (checkedSession.isLoggedIn === true) response = NextResponse.redirect(new URL("/", request.url));
        else {
            // Not logged in (or Navidrome unreachable): let the login page render instead of looping back to itself.
            const loginResponse = NextResponse.next();
            if (checkedSession.isLoggedIn === false && request.cookies.has("session")) loginResponse.cookies.delete("session");
            return loginResponse;
        }
    }

    if (checkedSession.isLoggedIn === false) return toLogin(request);
    if (checkedSession.isLoggedIn === null) return new Response("An error occured while connecting to navidrome server", { status: 503 })

    if (!response) response = NextResponse.next();
    if (checkedSession.newToken && checkedSession.session) return respondWithUpdatedSession(request, response, checkedSession.session)
    return response;
}

export const config = {
    // Skips API routes, Next assets and any path containing a dot
    matcher: ["/((?!api|_next/static|_next/image|.*\\..*).*)"],
};