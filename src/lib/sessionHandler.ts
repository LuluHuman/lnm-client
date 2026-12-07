
import { RequestCookie } from "next/dist/compiled/@edge-runtime/cookies";
import { NextRequest, NextResponse } from "next/server";
import { deflateSync, inflateSync } from "node:zlib";
import { SessionPayload } from "./sessionHandler.types";

const ND_HOST = process.env.ND_HOST;
function readSession(value?: string): SessionPayload | null {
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

export function toSessionToken(session: SessionPayload) {
    return deflateSync(JSON.stringify(session)).toString("base64url");
}

export function respondWithUpdatedSession(res: NextResponse, session: SessionPayload) {
    res.cookies.set("session", toSessionToken(session), {
        httpOnly: false, secure: true,
        sameSite: "lax", path: "/",
    });

    return res
}

export async function checkSession(nextRequest: NextRequest): Promise<{
    error: string | false,
    isLoggedIn: boolean | null,
    session: null | SessionPayload
    newToken: boolean
}> {
    const sessionCookie = nextRequest.cookies.get("session")
    const session = readSession(sessionCookie?.value)
    if (!session) return {
        error: false,
        isLoggedIn: false,
        session: null,
        newToken: false
    }

    let res: Response;
    try {
        res = await fetch(`${ND_HOST}/api/keepalive/session`, {
            headers: { "X-ND-Authorization": `Bearer ${session.token}` },
            cache: "no-store",
            signal: AbortSignal.timeout(5000),
        });
    } catch {
        return {
            error: "Service Unavalable",
            isLoggedIn: null,
            session: null,
            newToken: false
        }
    }

    if (res.status === 401 || !res.ok) return {
        error: false,
        isLoggedIn: false,
        session: null,
        newToken: false
    }

    const token = res.headers.get("X-ND-Authorization");

    return {
        error: false,
        isLoggedIn: true,
        session: token ? { ...session, token } : session,
        newToken: Boolean(token)
    }
}