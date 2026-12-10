import { withSession } from "@/lib/sessionHandler";
import { streamSubsonicRequest } from "@/lib/subsonic";
import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
    return withSession(req, async (session) => {
        let body
        try {
            body = await req.json()
        } catch {
            return new NextResponse("Empty, invalid, or unparsable body", { status: 400 })
        }

        const { id, submission, time } = body ?? {}
        if (typeof id !== "string" || !id) return new NextResponse("id is required.", { status: 400 })
        if (typeof submission !== "boolean") return new NextResponse("submission must be a boolean.", { status: 400 })
        if (time !== undefined && (typeof time !== "number" || !Number.isFinite(time)))
            return new NextResponse("time must be a number (epoch ms).", { status: 400 })

        return streamSubsonicRequest({
            session,
            req,
            func: "scrobble",
            params: {
                id,
                submission: String(submission),
                ...(time !== undefined && { time: String(Math.round(time)) }),
            },
        })
    })
}
