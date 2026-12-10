import { withSession } from "@/lib/sessionHandler";
import axios from "axios";
import { NextRequest, NextResponse } from "next/server";

const ND_HOST = process.env.ND_HOST
export async function GET(req: NextRequest, { params: paramsReq }: { params: Promise<{ id: string }> }) {
    const params = await paramsReq
    if (!params || !params.id) return new Response("id is required.", { status: 400 });

    const start = req.nextUrl.searchParams.get("start");
    const end = req.nextUrl.searchParams.get("end");
    const sort = req.nextUrl.searchParams.get("sort");
    const order = req.nextUrl.searchParams.get("order");

    const sessionResponse = withSession(req, async (session) => {
        const token = session.token
        const req = await axios.get(
            `${ND_HOST}/api/song`,
            {
                timeout: 5000,
                headers: {
                    "x-nd-authorization": "Bearer " + token
                },
                params: {
                    "album_id": params.id,
                    "_start": start || "0",
                    "_end": end || "0",
                    "_sort": sort || "album",
                    "_order": order || "ASC",
                }
            }
        )

        return NextResponse.json(req.data)
    })

    return sessionResponse
}
