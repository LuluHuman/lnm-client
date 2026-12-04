import { SessionPayload } from "@/lib/types";
import axios from "axios";
import { NextRequest } from "next/server";
import { inflateSync } from "node:zlib";

const ND_HOST = process.env.ND_HOST
export async function POST(req: NextRequest, { params: paramsReq }: { params: Promise<{ id: string }> }) {
    const params = await paramsReq
    if (!params || !params.id) return new Response("id is required.", { status: 400 });

    const cookie = req.cookies.get("session")?.value;
    if (!cookie) return new Response("Not logged in.", { status: 401 });

    let session: SessionPayload;
    try { session = JSON.parse(inflateSync(Buffer.from(cookie, "base64url")).toString("utf8")); }
    catch { return new Response("Invalid session.", { status: 401 }) }

    const body = await req.text();

    try {

        const res = await axios.post(
            `${ND_HOST}/rest/getTranscodeDecision`,
            body || undefined,
            {
                timeout: 5000,
                headers: {
                    "Content-Type": req.headers.get("content-type") ?? "application/json",
                },
                params: {
                    "f": "json",
                    "v": "0.0.1",
                    "c": "LNMClientWeb",

                    "u": session.username,
                    "t": session.subsonicToken,
                    "s": session.subsonicSalt,

                    "mediaId": params.id,
                    "mediaType": "song"
                }
            }
        )


        return Response.json(res.data)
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
