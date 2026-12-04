import { SessionPayload } from "@/lib/types";
import axios from "axios";
import { NextRequest } from "next/server";
import { inflateSync } from "node:zlib";

const ND_HOST = process.env.ND_HOST
export async function GET(req: NextRequest, { params: paramsReq }: { params: Promise<{ id: string }> }) {
    const params = await paramsReq
    if (!params || !params.id) return new Response("id is required.", { status: 400 });

    const size = req.nextUrl.searchParams.get("size") ?? undefined;

    const cookie = req.cookies.get("session")?.value;
    if (!cookie) return new Response("Not logged in.", { status: 401 });

    let session: SessionPayload;
    try { session = JSON.parse(inflateSync(Buffer.from(cookie, "base64url")).toString("utf8")); }
    catch { return new Response("Invalid session.", { status: 401 }) }

    try {
        const req = await axios.get(
            `${ND_HOST}/rest/getCoverArt`,
            {
                timeout: 5000,
                responseType: "arraybuffer",
                params: {
                    "f": "json",
                    "v": "0.0.1",
                    "c": "LNMusicClient",

                    "u": session.username,
                    "t": session.subsonicToken,
                    "s": session.subsonicSalt,

                    "id": params.id,
                    size
                }
            }
        )


        return new Response(req.data, { headers: { "Content-Type": String(req.headers["content-type"] ?? "image/jpeg") }, })
    } catch (error) {
        const status = axios.isAxiosError(error) ? error.response?.status : undefined;
        return new Response(
            status === 401
                ? "Invalid username or password."
                : "Login service unavailable.",
            { status: 500 }
        );
    }

    return
}
