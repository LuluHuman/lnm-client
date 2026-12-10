import { withSession } from "@/lib/sessionHandler";
import { streamSubsonicRequest } from "@/lib/subsonic";
import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest, { params: paramsReq }: {
    params: Promise<{ type: string, id: string }>
}) {
    const params = await paramsReq
    if (!params || !params.id || !params.type) return new Response("id and type is required.", { status: 400 });

    const sessionResponse = await withSession(req, async (session) => {
        var body
        try {
            body = await req.json();
            if (!body || body.positionMs === undefined || body.state === undefined) return new NextResponse("positionMs and state is required.", { status: 400 });
        } catch (err) {
            return new NextResponse("Empty, invalid, or unparsable body", { status: 400 })
        }

        const streamedResponse = await streamSubsonicRequest({
            session,
            params: {
                "mediaId": params.id,
                "mediaType": params.type,

                "positionMs": body.positionMs,
                "state": body.state,

                "ignoreScrobble": true
            },
            req,
            func: "reportPlayback"
        })

        return streamedResponse
    })

    return sessionResponse
}
