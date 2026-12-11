import { withSession } from "@/lib/sessionHandler";
import { streamSubsonicRequest } from "@/lib/subsonic";
import { NextRequest } from "next/server";

export async function GET(req: NextRequest, { params: paramsReq }: { params: Promise<{ id: string }> }) {
    const params = await paramsReq
    if (!params || !params.id) return new Response("id is required.", { status: 400 });


    const sessionResponse = await withSession(req, async (session) => {
        const streamedResponse = await streamSubsonicRequest({
            session,
            params: { "id": params.id, "enhanced": true },
            req,
            func: "getLyricsBySongId"
        })
        return streamedResponse
    })
    return sessionResponse
}
