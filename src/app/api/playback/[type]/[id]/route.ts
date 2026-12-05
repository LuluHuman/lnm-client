import { SessionPayload } from "@/lib/types";
import axios from "axios";
import { NextRequest } from "next/server";
import { inflateSync } from "zlib";


const ND_HOST = process.env.ND_HOST
export async function POST(req: NextRequest, { params: paramsReq }: {
    params: Promise<{
        type: string, id: string
    }>
}) {
    const params = await paramsReq
    if (!params || !params.id || !params.type) return new Response("id and type is required.", { status: 400 });

    const cookie = req.cookies.get("session")?.value;
    if (!cookie) return new Response("Not logged in.", { status: 401 });

    let session: SessionPayload;
    try { session = JSON.parse(inflateSync(Buffer.from(cookie, "base64url")).toString("utf8")); }
    catch { return new Response("Invalid session.", { status: 401 }) }


    var body
    try {
        body = await req.json();
        console.log(body);

        if (!body || body.positionMs === undefined || body.state === undefined) return new Response("positionMs and state is required.", { status: 400 });
    } catch (err) {
        return new Response("Empty, invalid, or unparsable body", { status: 400 })
    }

    try {
        const res = await axios.get(
            `${ND_HOST}/rest/reportPlayback`,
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
                    "mediaType": params.type,

                    "positionMs": body.positionMs,
                    "state": body.state,
                    "ignoreScrobble": true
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
