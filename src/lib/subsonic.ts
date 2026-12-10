import { NextRequest, NextResponse } from "next/server"
import { SessionPayload } from "./sessionHandler.types"

const ND_HOST = process.env.ND_HOST
const PASSTHROUGH_HEADERS = ["content-type", "content-length", "content-range", "accept-ranges", "last-modified", "etag", "cache-control"]

export async function streamSubsonicRequest({ session, params, req, func, body }: {
    session: SessionPayload,
    params: { [key: string]: any }
    req: NextRequest
    func: string,
    body?: BodyInit
}) {
    const url = new URL(`${ND_HOST}/rest/${func}`)
    url.search = new URLSearchParams({
        "f": "json",
        "v": "0.0.1",
        "c": "LNMClientWeb",

        "u": session.username,
        "t": session.subsonicToken,
        "s": session.subsonicSalt,

        ...params
    }).toString()

    // Abort upstream if the client disconnects, or if upstream doesn't send headers within 5s.
    const controller = new AbortController()
    const onClientAbort = () => controller.abort()
    req.signal.addEventListener("abort", onClientAbort)
    const headerTimeout = setTimeout(() => controller.abort(), 5000)

    try {
        const range = req.headers.get("range")
        const res = await fetch(url, {
            method: body ? "POST" : "GET",
            signal: controller.signal,
            headers: range ? { range } : undefined,
            cache: "no-store",
            body
        })
        clearTimeout(headerTimeout)

        if (!res.ok || !res.body) {
            console.log(await res.text(), res.status);

            req.signal.removeEventListener("abort", onClientAbort)
            return new NextResponse(
                res.status === 401
                    ? "Invalid username or password."
                    : "Service unavailable.",
                { status: res.status }
            );
        }

        const headers = new Headers()
        for (const name of PASSTHROUGH_HEADERS) {
            const value = res.headers.get(name)
            if (value) headers.set(name, value)
        }
        // Pipe the upstream body straight through without buffering.
        return new NextResponse(res.body, { status: res.status, headers })
    } catch (err) {
        clearTimeout(headerTimeout)
        req.signal.removeEventListener("abort", onClientAbort)
        return new NextResponse("Service unavailable.", { status: 500 });
    }
}