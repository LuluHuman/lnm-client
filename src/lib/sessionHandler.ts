import axios from "axios";
import { NextRequest, NextResponse } from "next/server";
import { deflateSync, inflateSync } from "node:zlib";
import { SessionPayload } from "./sessionHandler.types";
import { verifyJwt } from "./jwtValidator";

const HOUR_IN_SECONDS = 3600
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

export function respondWithUpdatedSession(req: NextRequest, res: NextResponse, session: SessionPayload): NextResponse {
    console.log(req.nextUrl.protocol, "asdfasdfasf");
    // if (req.nextUrl.protocol == "http:")
    //     return new NextResponse(
    //         `You are using http (insecure. You know, the one without an 's' at the end),<br/>` +
    //         `Session could not be set. Switch to a secure protocol (the one with an 's' at the end)`,
    //         { status: 426 }
    //     )

    res.cookies.set("session", toSessionToken(session), {
        httpOnly: true, secure: true,
        sameSite: "lax", path: "/",
        maxAge: 604800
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

    const jwt = session.token
    try {

        const payloadEncoded_Str_B64 = jwt.split(".")[1]
        const payloadEncoded_Str = Buffer.from(payloadEncoded_Str_B64, "base64").toString("utf-8")
        const payload = JSON.parse(payloadEncoded_Str)

        const issuedAt = payload.iat
        const expiresAt = payload.exp
        const now = Date.now() / 1000

        // true = signature valid, false = forged/invalid, null = no usable secret configured
        const isTrustedToken = verifyJwt(jwt)
        const isExpired = typeof expiresAt === "number" && expiresAt <= now
        if (isTrustedToken === false || isExpired) return {
            error: isExpired ? "Token expired" : "Invalid token signature",
            isLoggedIn: false,
            session: null,
            newToken: false
        }

        // Verified tokens: skip keepalive while more than half the lifetime remains.
        // Past that, fall through to keepalive so Navidrome hands back a refreshed token (new exp) that gets saved.
        // Based on exp, not iat, because Navidrome keeps the original iat when it refreshes a token.
        const hasPlentyOfLifetime = typeof expiresAt === "number" && typeof issuedAt === "number"
            && (expiresAt - now) > (expiresAt - issuedAt) / 2
        // Unverified tokens (no secret configured): only trust for an hour after issue.
        const isRecentlyIssued = typeof issuedAt === "number" && (now - issuedAt) < HOUR_IN_SECONDS

        if (isTrustedToken ? hasPlentyOfLifetime : isRecentlyIssued) return {
            error: false,
            isLoggedIn: true,
            session,
            newToken: false
        }
    } catch {
        return {
            error: "Malformed token",
            isLoggedIn: false,
            session: null,
            newToken: false
        }
    }



    let res: Response;
    try {
        res = await fetch(`${ND_HOST}/api/keepalive/session`, {
            headers: { "X-ND-Authorization": `Bearer ${jwt}` },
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

    if (res.status === 401 || res.status === 403) return {
        error: false,
        isLoggedIn: false,
        session: null,
        newToken: false
    }

    if (!res.ok) return {
        error: "Server did not return an OK status",
        isLoggedIn: null,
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

export async function withSession(req: NextRequest, handler: (session: SessionPayload) => Promise<NextResponse> | NextResponse): Promise<NextResponse> {
    let checkedSession: Awaited<ReturnType<typeof checkSession>>
    try {
        checkedSession = await checkSession(req)
    } catch {
        return new NextResponse("Session could not be verified", { status: 401 });
    }
    if (checkedSession.isLoggedIn === null) return new NextResponse("Navidrome server is unavailable.", { status: 503 });
    if (!checkedSession.isLoggedIn || !checkedSession.session) return new NextResponse("Not logged in.", { status: 401 });
    const session = checkedSession.session

    let response: NextResponse
    try {
        response = await handler(session)
    } catch (error) {
        // Handler failures are upstream errors, not auth errors: keep Navidrome's status (e.g. 404) instead of a blanket 401.
        const status = axios.isAxiosError(error) ? (error.response?.status ?? 502) : 500
        response = new NextResponse(status === 404 ? "Not found." : "Upstream request failed.", { status })
    }
    if (checkedSession.newToken) return respondWithUpdatedSession(req, response, session)
    return response
}