import { withSession } from "@/lib/sessionHandler";
import { streamSubsonicRequest } from "@/lib/subsonic";
import { NextRequest, NextResponse } from "next/server";

export async function GET(req: NextRequest, { params: paramsReq }: { params: Promise<{ id: string }> }) {
    const params = await paramsReq
    if (!params || !params.id) return new Response("id is required.", { status: 400 });
    const transcodeParams = req.nextUrl.searchParams.get("transcodeParams")
    if (!transcodeParams) return new Response("searchParams transcodeParams required.", { status: 400 });


    const sessionResponse = withSession(req, async (session) => {
        const response = await streamSubsonicRequest({
            session,
            params: {
                "mediaId": params.id,
                "mediaType": "song",
                transcodeParams
            },
            req,
            func: "getTranscodeStream"
        })

        return response
    })

    return sessionResponse
}
