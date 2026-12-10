import { withSession } from "@/lib/sessionHandler";
import axios from "axios";
import { NextRequest, NextResponse } from "next/server";

const ND_HOST = process.env.ND_HOST
export async function GET(req: NextRequest, { params: paramsReq }: { params: Promise<{ id: string }> }) {
    const params = await paramsReq
    if (!params || !params.id) return new Response("id is required.", { status: 400 });


    const sessionResponse = withSession(req, async (session) => {
        const token = session.token
        const req = await axios.get(
            `${ND_HOST}/api/album/${params.id}`,
            {
                timeout: 5000,
                headers: {
                    "x-nd-authorization": "Bearer " + token
                }
            }
        )

        return NextResponse.json(req.data)
    })

    return sessionResponse
}
