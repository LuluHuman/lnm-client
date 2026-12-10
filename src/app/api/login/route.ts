import { respondWithUpdatedSession } from "@/lib/sessionHandler";
import { SessionPayload } from "@/lib/sessionHandler.types";
import axios from "axios";
import { NextRequest, NextResponse } from "next/server";
const redirectTo = (location: string) => new NextResponse(null, { status: 303, headers: { Location: location } });
// Only allow same-origin relative paths to prevent open redirects (e.g. "//evil.com" or "https://evil.com")
// ! ^ oh yeah thats especially important ^
const safeFrom = (from: FormDataEntryValue | null) =>
    typeof from === "string" && from.startsWith("/") && !from.startsWith("//") && !from.startsWith("/\\") ? from : undefined;
const redirectWithError = (message: string, from?: string) =>
    redirectTo(`/login?${new URLSearchParams({ error: message, ...(from && { from }) })}`);

const ND_HOST = process.env.ND_HOST
export async function POST(request: NextRequest) {
    const formData = await request.formData();
    const username = formData.get("username");
    const password = formData.get("password");
    const from = safeFrom(formData.get("from"));

    if (typeof username !== "string" || typeof password !== "string" || !username || !password)
        return redirectWithError("Username and password are required.", from);

    let session: SessionPayload;

    try {
        ({ data: session } = await axios.post(
            `${ND_HOST}/auth/login`,
            { username, password },
            { timeout: 5000 }
        ));
    } catch (error) {
        const status = axios.isAxiosError(error) ? error.response?.status : undefined;
        return redirectWithError(
            status === 401
                ? "Invalid username or password."
                : `Navidrome crashed out and made the login service unavailable. It hussed a ${status}`,
            from
        );
    }

    console.log(request);

    return respondWithUpdatedSession(request, redirectTo(from ?? "/"), session);
}
