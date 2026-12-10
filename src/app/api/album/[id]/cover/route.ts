import { withSession } from "@/lib/sessionHandler";
import { streamSubsonicRequest } from "@/lib/subsonic";
import { NextRequest } from "next/server";

export async function GET(req: NextRequest, { params: paramsReq }: { params: Promise<{ id: string }> }) {
    const params = await paramsReq
    if (!params || !params.id) return new Response("id is required.", { status: 400 });

    const size = req.nextUrl.searchParams.get("size");
    const imageHash = req.nextUrl.searchParams.get("imageHash");
    if (size !== null && !/^\d{1,4}$/.test(size)) return new Response("size must be a positive integer.", { status: 400 });

    return withSession(req, async (session) => {
        const streamedResponse = await streamSubsonicRequest({
            session,
            params: {
                "id": imageHash ? `al-${params.id}_${imageHash}` : params.id,
                ...(size ? { size } : {})
            },
            req,
            func: "getCoverArt"
        })

        const isImage = streamedResponse.headers.get("content-type")?.startsWith("image/")
        if (streamedResponse.ok && isImage) {
            // Private: the response is behind the session cookie, so shared caches/CDNs must not store it.
            streamedResponse.headers.set("cache-control", "private, max-age=86400, stale-while-revalidate=604800")
        }
        return streamedResponse
    })
}
