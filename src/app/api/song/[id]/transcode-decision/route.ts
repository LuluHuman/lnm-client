import { checkSession } from "@/lib/sessionHandler";
import { streamSubsonicRequest } from "@/lib/subsonic";
import axios from "axios";
import { NextRequest } from "next/server";

export async function POST(req: NextRequest, { params: paramsReq }: { params: Promise<{ id: string }> }) {
    const params = await paramsReq
    if (!params || !params.id) return new Response("id is required.", { status: 400 });

    const checkedSession = await checkSession(req)
    if (!checkedSession.isLoggedIn || !checkedSession.session) return new Response("Not logged in.", { status: 401 });
    const session = checkedSession.session

    const body = await req.text();

    try {
        return streamSubsonicRequest({
            session,
            params: {
                "mediaId": params.id,
                "mediaType": "song"
            },
            body,
            req,
            func: "getTranscodeDecision"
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
