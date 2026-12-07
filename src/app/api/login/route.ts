import { respondWithUpdatedSession, toSessionToken } from "@/lib/sessionHandler";
import { SessionPayload } from "@/lib/sessionHandler.types";
import axios from "axios";
import { NextResponse } from "next/server";
const redirectTo = (location: string) => new NextResponse(null, { status: 303, headers: { Location: location } });
const redirectWithError = (message: string) => redirectTo(`/login?${new URLSearchParams({ error: message })}`);

const ND_HOST = process.env.ND_HOST
export async function POST(request: Request) {
    const formData = await request.formData();
    const username = formData.get("username");
    const password = formData.get("password");

    if (typeof username !== "string" || typeof password !== "string" || !username || !password)
        return redirectWithError("Username and password are required.");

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
                : "Login service unavailable."
        );
    }


    return respondWithUpdatedSession(redirectTo("/"), session);
}
