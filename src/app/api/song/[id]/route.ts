import { checkSession, respondWithUpdatedSession } from "@/lib/sessionHandler";
import axios from "axios";
import { NextRequest, NextResponse } from "next/server";

const ND_HOST = process.env.ND_HOST
export async function GET(req: NextRequest, { params: paramsReq }: { params: Promise<{ id: string }> }) {
    const params = await paramsReq
    if (!params || !params.id) return new Response("id is required.", { status: 400 });

    const checkedSession = await checkSession(req)
    if (!checkedSession.isLoggedIn || !checkedSession.session) return new Response("Not logged in.", { status: 401 });
    const session = checkedSession.session

    const token = session.token
    try {
        const req = await axios.get(
            `${ND_HOST}/api/song/${params.id}`,
            {
                timeout: 5000,
                headers: {
                    "x-nd-authorization": "Bearer " + token
                }
            }
        )

        if (checkedSession.newToken)
            return respondWithUpdatedSession(NextResponse.json(req.data), session)
        else
            return NextResponse.json(req.data)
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
