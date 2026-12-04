// src/proxy.ts
import { NextResponse, type NextRequest } from "next/server";
import { deflateSync, inflateSync } from "node:zlib";

const ND_HOST = process.env.ND_HOST;

type Session = { token: string;[key: string]: unknown };
function readSession(value?: string): Session | null {
    if (!value) return null;
    try {
        const json = inflateSync(Buffer.from(value, "base64url"), {
            maxOutputLength: 16_384, // the cookie is user-controlled
        }).toString();
        const session = JSON.parse(json);
        return typeof session?.token === "string" ? session : null;
    } catch {
        return null;
    }
}

function toLogin(request: NextRequest) {
    const fromURL = new URL(request.url)
    const from = fromURL.pathname + "?" + fromURL.searchParams.toString()
    const response = NextResponse.redirect(new URL(`/login?from=${encodeURIComponent(from)}`, request.url));
    response.cookies.delete("session");
    return response;
}

export async function proxy(request: NextRequest) {
    const session = readSession(request.cookies.get("session")?.value);
    if (!session) return toLogin(request);

    let res: Response;
    try {
        res = await fetch(`${ND_HOST}/api/keepalive/session`, {
            headers: { "X-ND-Authorization": `Bearer ${session.token}` },
            cache: "no-store",
            signal: AbortSignal.timeout(5000),
        });
    } catch {
        return new NextResponse("Session service unavailable.", { status: 503 });
    }

    if (res.status === 401) return toLogin(request);
    if (!res.ok) {
        return new NextResponse("Session service unavailable.", { status: 503 });
    }

    const response = NextResponse.next();
    const token = res.headers.get("X-ND-Authorization");
    if (token) {
        const value = deflateSync(JSON.stringify({ ...session, token })).toString("base64url");
        response.cookies.set("session", value, {
            httpOnly: false, secure: true,
            sameSite: "lax", path: "/",
        });
    }
    return response;
}

export const config = {
    // Skips API routes, the login page, Next assets and any path containing a dot
    matcher: ["/((?!api|login|_next/static|_next/image|.*\\..*).*)"],
};