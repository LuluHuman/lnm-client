import {  withSession } from "@/lib/sessionHandler";
import { streamSubsonicRequest } from "@/lib/subsonic";
import axios from "axios";
import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest, { params: paramsReq }: { params: Promise<{ id: string }> }) {
    const params = await paramsReq
    if (!params || !params.id) return new Response("id is required.", { status: 400 });


    const sessionResponse = await withSession(req, async (session) => {
        const body = await req.text();
        const streamedResponse = await streamSubsonicRequest({
            session,
            params: {
                "mediaId": params.id,
                "mediaType": "song"
            },
            body,
            req,
            func: "getTranscodeDecision"
        })
        return streamedResponse
    })
    return sessionResponse
}
