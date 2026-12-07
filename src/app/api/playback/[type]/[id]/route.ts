import { checkSession } from "@/lib/sessionHandler";
import { streamSubsonicRequest } from "@/lib/subsonic";
import axios from "axios";
import { NextRequest } from "next/server";

export async function POST(req: NextRequest, { params: paramsReq }: {
    params: Promise<{
        type: string, id: string
    }>
}) {
    const params = await paramsReq
    if (!params || !params.id || !params.type) return new Response("id and type is required.", { status: 400 });

    const checkedSession = await checkSession(req)
    if (!checkedSession.isLoggedIn || !checkedSession.session) return new Response("Not logged in.", { status: 401 });
    const session = checkedSession.session


    var body
    try {
        body = await req.json();
        console.log(body);

        if (!body || body.positionMs === undefined || body.state === undefined) return new Response("positionMs and state is required.", { status: 400 });
    } catch (err) {
        return new Response("Empty, invalid, or unparsable body", { status: 400 })
    }

    try {
        return streamSubsonicRequest({
            session,
            params: {
                "mediaId": params.id,
                "mediaType": params.type,

                "positionMs": body.positionMs,
                "state": body.state
            },
            req,
            func: "reportPlayback"
        })
    } catch (error) {
        const status = axios.isAxiosError(error) ? error.response?.status : undefined;
        return new Response(
            status === 401
                ? "Invalid username or password."
                : "Login service unavailable.",
            { status: 500 }
        );
    }

}
