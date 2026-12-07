import { checkSession } from "@/lib/sessionHandler";
import { streamSubsonicRequest } from "@/lib/subsonic";
import { NextRequest } from "next/server";
import { inflateSync } from "node:zlib";

const ND_HOST = process.env.ND_HOST
const PASSTHROUGH_HEADERS = ["content-type", "content-length", "content-range", "accept-ranges"]

export async function GET(req: NextRequest, { params: paramsReq }: { params: Promise<{ id: string }> }) {
    const params = await paramsReq
    if (!params || !params.id) return new Response("id is required.", { status: 400 });
    const transcodeParams = req.nextUrl.searchParams.get("transcodeParams")
    if (!transcodeParams) return new Response("searchParams transcodeParams required.", { status: 400 });

    const checkedSession = await checkSession(req)
    if (!checkedSession.isLoggedIn || !checkedSession.session) return new Response("Not logged in.", { status: 401 });
    const session = checkedSession.session


    try {
        return streamSubsonicRequest({
            session,
            params: {
                "mediaId": params.id,
                "mediaType": "song",
                transcodeParams
            },
            req,
            func: "getTranscodeStream"
        })
    } catch {
        return new Response("Service unavailable.", { status: 500 });
    }
}
