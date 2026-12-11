
export type LyricsTiming = "Word" | "Line" | "None";

export interface LyricWord {
    begin: number; // ms
    end: number; // ms
    text: string;
    /** True when a space follows this span. Syllables of one word have no space between them. */
    trailingSpace: boolean;
}

export interface BackgroundVocals {
    words: LyricWord[];
    text: string;
    translation?: string;
    transliteration?: LyricWord[];
    transliterationText?: string;
}

export interface LyricLine {
    begin: number;
    end: number;
    key: string;
    agent: string;
    text: string;
    words: LyricWord[];
    bg?: BackgroundVocals;
    translation?: string;
    transliteration?: LyricWord[];
    transliterationText?: string;
}

export interface LyricSection {
    begin: number;
    end: number;
    part: string; // "verse", "chorus", ...
    lines: LyricLine[];
}

export interface LyricAgent {
    id: string;
    type: string; // "person" | "group" | "other"
    name?: string;
}

export interface ParsedLyrics {
    title?: string;
    artist?: string;
    timing: LyricsTiming;
    lang: string;
    songwriters: string[];
    agents: LyricAgent[];
    duration: number;
    sections: LyricSection[];
    translationLang?: string;
    transliterationLang?: string;
    isTranslationAutomaticallyCreated: boolean;
    isTransliterationAutomaticallyCreated: boolean;
}

export interface ParseOptions {
    /** DOMParser implementation, for SSR / Node (e.g. from jsdom or @xmldom/xmldom). */
    DOMParserImpl?: { new(): DOMParser };
    /** Pick a translation by language prefix (e.g. "en"). Defaults to the first one. */
    translationLang?: string;
    /** Pick a transliteration by language prefix. Defaults to the first one. */
    transliterationLang?: string;
}

/* ------------------------------------------------------------------ */
/* Time parsing                                                        */
/* ------------------------------------------------------------------ */

/**
 * Parses TTML time expressions to milliseconds.
 * Supports clock time ("1:02:03.456", "02:03.4", "3.456") and offset time ("12.5s", "500ms", "1.5m", "1h").
 */
export function parseTime(value: string | null | undefined): number {
    if (!value) return 0;
    const v = value.trim();
    const offset = /^(\d+(?:\.\d+)?)(h|m|s|ms)$/.exec(v);
    if (offset) {
        const n = parseFloat(offset[1]);
        const mult = { h: 3_600_000, m: 60_000, s: 1000, ms: 1 }[offset[2] as "h" | "m" | "s" | "ms"];
        return Math.round(n * mult);
    }
    let seconds = 0;
    for (const part of v.split(":")) seconds = seconds * 60 + (parseFloat(part) || 0);
    return Math.round(seconds * 1000);
}

const RTL = new Set(["ar", "he", "fa", "ur", "yi", "ps", "sd", "ug", "dv", "ku"]);
export const directionFor = (lang: string): "rtl" | "ltr" =>
    RTL.has(lang.toLowerCase().split(/[-_]/)[0]) ? "rtl" : "ltr";
