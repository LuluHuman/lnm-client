import { SessionPayload } from "@/lib/types";
import { NextRequest } from "next/server";
import { inflateSync } from "node:zlib";

const ND_HOST = process.env.ND_HOST
const PASSTHROUGH_HEADERS = ["content-type", "content-length", "content-range", "accept-ranges"]

export async function GET(req: NextRequest, { params: paramsReq }: { params: Promise<{ id: string }> }) {
    const params = await paramsReq
    if (!params || !params.id) return new Response("id is required.", { status: 400 });

    const cookie = req.cookies.get("session")?.value;
    if (!cookie) return new Response("Not logged in.", { status: 401 });

    const transcodeParams = req.nextUrl.searchParams.get("transcodeParams")
    if (!transcodeParams) return new Response("searchParams transcodeParams required.", { status: 400 });

    let session: SessionPayload;
    try { session = JSON.parse(inflateSync(Buffer.from(cookie, "base64url")).toString("utf8")); }
    catch { return new Response("Invalid session.", { status: 401 }) }

    const url = new URL(`${ND_HOST}/rest/getTranscodeStream`)
    url.search = new URLSearchParams({
        "f": "json",
        "v": "0.0.1",
        "c": "LNMClientWeb",

        "u": session.username,
        "t": session.subsonicToken,
        "s": session.subsonicSalt,

        "mediaId": params.id,
        "mediaType": "song",
        transcodeParams
    }).toString()

    // Abort upstream if the client disconnects, or if upstream doesn't send headers within 5s.
    const controller = new AbortController()
    const onClientAbort = () => controller.abort()
    req.signal.addEventListener("abort", onClientAbort)
    const headerTimeout = setTimeout(() => controller.abort(), 5000)

    try {
        const range = req.headers.get("range")
        const res = await fetch(url, {
            signal: controller.signal,
            headers: range ? { range } : undefined,
            cache: "no-store",
        })
        clearTimeout(headerTimeout)

        if (!res.ok || !res.body) {
            req.signal.removeEventListener("abort", onClientAbort)
            return new Response(
                res.status === 401
                    ? "Invalid username or password."
                    : "Service unavailable.",
                { status: 500 }
            );
        }

        const headers = new Headers()
        for (const name of PASSTHROUGH_HEADERS) {
            const value = res.headers.get(name)
            if (value) headers.set(name, value)
        }
        if (!headers.has("content-type")) headers.set("content-type", "audio/wav")

        // Pipe the upstream body straight through without buffering.
        return new Response(res.body, { status: res.status, headers })
    } catch {
        clearTimeout(headerTimeout)
        req.signal.removeEventListener("abort", onClientAbort)
        return new Response("Service unavailable.", { status: 500 });
    }
}
