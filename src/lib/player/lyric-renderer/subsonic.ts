import { useEffect, useState } from "react";
import type { ParsedLyrics } from "./parseTtml";
import { parseLyricsSource, type AnyParseOptions } from "./parseSubsonic";

/**
 * Credentials for a Subsonic / OpenSubsonic server (Navidrome etc).
 * Use ONE of: apiKey (OpenSubsonic apiKeyAuthentication), token+salt (t = md5(password + salt)), or password.
 * `password` is sent as `enc:<hex>` — obfuscated, not encrypted; only use it over HTTPS.
 */
export interface SubsonicCredentials {
    baseUrl: string; // e.g. "https://music.example.com"
    username?: string;
    apiKey?: string;
    token?: string;
    salt?: string;
    password?: string;
    client?: string;
    version?: string;
}

const hex = (s: string) => Array.from(new TextEncoder().encode(s), (b) => b.toString(16).padStart(2, "0")).join("");

export function subsonicUrl(
    endpoint: string,
    params: Record<string, string | number | boolean | undefined>,
    creds: SubsonicCredentials,
    format: "json" | "xml" = "json"
): string {
    const url = new URL(`${creds.baseUrl.replace(/\/+$/, "")}/rest/${endpoint}`);
    const q = url.searchParams;
    q.set("v", creds.version ?? "1.16.1");
    q.set("c", creds.client ?? "ttml-lyrics");
    if (format === "json") q.set("f", "json");
    if (creds.apiKey) q.set("apiKey", creds.apiKey);
    else {
        if (creds.username) q.set("u", creds.username);
        if (creds.token && creds.salt) {
            q.set("t", creds.token);
            q.set("s", creds.salt);
        } else if (creds.password) q.set("p", `enc:${hex(creds.password)}`);
    }
    for (const [k, v] of Object.entries(params)) if (v !== undefined) q.set(k, String(v));
    return url.toString();
}

export interface FetchLyricsOptions extends AnyParseOptions {
    format?: "json" | "xml";
    /** Request cue-level (word) timing. Default true. */
    enhanced?: boolean;
    signal?: AbortSignal;
}

/** GET /rest/getLyricsBySongId and parse it. Resolves to null when the song has no lyrics. */
export async function fetchSubsonicLyrics(
    songId: string,
    creds: SubsonicCredentials,
    { format = "json", enhanced = true, signal, ...parseOpts }: FetchLyricsOptions = {}
): Promise<ParsedLyrics | null> {
    const url = subsonicUrl("getLyricsBySongId", { id: songId, enhanced: enhanced || undefined }, creds, format);
    const res = await fetch(url, { signal });
    if (!res.ok) throw new Error(`getLyricsBySongId failed: HTTP ${res.status}`);
    return parseLyricsSource(await res.text(), parseOpts);
}

/** Stream URL for an <audio> element, using the same credentials. */
export const subsonicStreamUrl = (songId: string, creds: SubsonicCredentials) =>
    subsonicUrl("stream", { id: songId }, creds, "xml");

export type LyricsStatus = "idle" | "loading" | "loaded" | "empty" | "error";

export function useSubsonicLyrics(songId: string | undefined, creds: SubsonicCredentials, opts: FetchLyricsOptions = {}) {
    const [state, setState] = useState<{ status: LyricsStatus; lyrics: ParsedLyrics | null; error?: unknown }>({
        status: "idle",
        lyrics: null,
    });
    const credKey = JSON.stringify(creds);
    const optKey = JSON.stringify({ ...opts, signal: undefined, DOMParserImpl: undefined });

    useEffect(() => {
        if (!songId) {
            setState({ status: "idle", lyrics: null });
            return;
        }
        const ctrl = new AbortController();
        setState((s) => ({ ...s, status: "loading", error: undefined }));
        fetchSubsonicLyrics(songId, creds, { ...opts, signal: ctrl.signal })
            .then((lyrics) => setState({ status: lyrics ? "loaded" : "empty", lyrics }))
            .catch((error) => {
                if (!ctrl.signal.aborted) setState({ status: "error", lyrics: null, error });
            });
        return () => ctrl.abort();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [songId, credKey, optKey]);

    return state;
}
