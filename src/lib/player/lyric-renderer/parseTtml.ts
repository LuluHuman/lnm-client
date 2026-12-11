/**
 * TTML lyrics parser.
 *
 * Mirrors the structure produced by Apple Music's `amp-lyrics` component:
 *   <tt itunes:timing="Word|Line|None" xml:lang="..">
 *     <head><metadata>
 *       <ttm:agent xml:id="v1" type="person"/>
 *       <iTunesMetadata>
 *         <translations><translation xml:lang=".."><text for="L1">..</text></translation></translations>
 *         <transliterations><transliteration xml:lang=".."><text for="L1"><span begin end>..</span></text></transliteration></transliterations>
 *         <songwriters><songwriter>..</songwriter></songwriters>
 *       </iTunesMetadata>
 *     </metadata></head>
 *     <body dur="..">
 *       <div begin end itunes:songPart="Verse">
 *         <p begin end itunes:key="L1" ttm:agent="v1">
 *           <span begin end>word</span> <span begin end>word</span>
 *           <span ttm:role="x-bg"><span begin end>(background)</span></span>
 *         </p>
 *       </div>
 *     </body>
 *   </tt>
 */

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

/* ------------------------------------------------------------------ */
/* DOM helpers (namespace-tolerant)                                    */
/* ------------------------------------------------------------------ */

const isElement = (n: Node): n is Element => n.nodeType === 1;
const nameOf = (el: Element) => (el.localName || el.tagName).toLowerCase();

function childElements(el: Element | null | undefined, tag?: string): Element[] {
    if (!el) return [];
    const t = tag?.toLowerCase();
    return Array.from(el.childNodes).filter(isElement).filter((c) => !t || nameOf(c) === t);
}

function descend(el: Element | null | undefined, ...path: string[]): Element | undefined {
    let cur: Element | undefined = el ?? undefined;
    for (const tag of path) {
        cur = childElements(cur, tag)[0];
        if (!cur) return undefined;
    }
    return cur;
}

/** getAttribute by qualified name, falling back to local name so other prefixes still work. */
function attr(el: Element, qname: string): string | null {
    const direct = el.getAttribute(qname);
    if (direct !== null) return direct;
    if (!qname.includes(":")) return null;
    const local = qname.split(":").pop()!;
    for (const a of Array.from(el.attributes)) {
        if (a.localName === local && a.name.includes(":")) return a.value;
    }
    return null;
}

const isBgSpan = (el: Element) => nameOf(el) === "span" && attr(el, "ttm:role") === "x-bg";
const bgSpanOf = (el: Element | undefined) => (el ? childElements(el, "span").find(isBgSpan) : undefined);
const clean = (s: string | null | undefined) => (s ?? "").replace(/\s+/g, " ").trim();

function textWithoutBg(el: Element): string {
    let out = "";
    el.childNodes.forEach((n) => {
        if (n.nodeType === 3) out += n.textContent ?? "";
        else if (isElement(n) && !isBgSpan(n)) out += n.textContent ?? "";
    });
    return clean(out);
}

function parseWords(container: Element): LyricWord[] {
    return childElements(container, "span")
        .filter((s) => !isBgSpan(s))
        .map((s) => {
            const raw = s.textContent ?? "";
            const next = s.nextSibling;
            const spaceAfter = !!next && next.nodeType === 3 && /\s/.test(next.textContent ?? "");
            return {
                begin: parseTime(attr(s, "begin")),
                end: parseTime(attr(s, "end")),
                text: raw.replace(/\s+$/, ""),
                trailingSpace: spaceAfter || /\s$/.test(raw),
            };
        })
        .filter((w) => w.text.length > 0);
}

function findFor(container: Element | undefined, key: string): Element | undefined {
    if (!container || !key) return undefined;
    return childElements(container).find((c) => attr(c, "for") === key);
}

function pickByLang(list: Element[], lang?: string): Element | undefined {
    if (!lang) return list[0];
    const want = lang.toLowerCase();
    return list.find((e) => (attr(e, "xml:lang") ?? "").toLowerCase().startsWith(want)) ?? list[0];
}

function readTransliteration(el: Element | undefined): { words?: LyricWord[]; text?: string } {
    if (!el) return {};
    const words = parseWords(el);
    if (words.length > 0) return { words };
    const text = textWithoutBg(el);
    return text ? { text } : {};
}

/* ------------------------------------------------------------------ */
/* Main parser                                                         */
/* ------------------------------------------------------------------ */

export function parseTtml(ttml: string, options: ParseOptions = {}): ParsedLyrics {
    const Parser = options.DOMParserImpl ?? DOMParser;
    const doc = new Parser().parseFromString(ttml, "text/xml");
    if (doc.getElementsByTagName("parsererror").length > 0) {
        throw new Error("Invalid TTML: " + clean(doc.getElementsByTagName("parsererror")[0].textContent));
    }
    const root = doc.documentElement;
    const head = descend(root, "head");
    const meta = descend(head, "metadata");
    const itunes = descend(meta, "iTunesMetadata");
    const body = descend(root, "body");

    const translationsEl = descend(itunes, "translations");
    const transliterationsEl = descend(itunes, "transliterations");
    const translation = pickByLang(childElements(translationsEl, "translation"), options.translationLang);
    const transliteration = pickByLang(childElements(transliterationsEl, "transliteration"), options.transliterationLang);

    const songwriters = childElements(descend(itunes, "songwriters"))
        .map((e) => clean(e.textContent))
        .filter(Boolean);

    const agents: LyricAgent[] = childElements(meta, "agent").map((a) => ({
        id: attr(a, "xml:id") ?? "",
        type: attr(a, "type") ?? "person",
        name: clean(descend(a, "name")?.textContent) || undefined,
    }));

    const parseLine = (p: Element): LyricLine => {
        const key = attr(p, "itunes:key") ?? "";
        const trEl = findFor(translation, key);
        const tlEl = findFor(transliteration, key);
        const tl = readTransliteration(tlEl);

        const bgEl = bgSpanOf(p);
        let bg: BackgroundVocals | undefined;
        if (bgEl) {
            const bgTl = readTransliteration(bgSpanOf(tlEl));
            bg = {
                words: parseWords(bgEl),
                text: clean(bgEl.textContent),
                translation: clean(bgSpanOf(trEl)?.textContent) || undefined,
                transliteration: bgTl.words,
                transliterationText: bgTl.text,
            };
        }

        return {
            begin: parseTime(attr(p, "begin")),
            end: parseTime(attr(p, "end")),
            key,
            agent: attr(p, "ttm:agent") ?? "v1",
            text: textWithoutBg(p),
            words: parseWords(p),
            bg,
            translation: trEl ? textWithoutBg(trEl) || undefined : undefined,
            transliteration: tl.words,
            transliterationText: tl.text,
        };
    };

    const divs = childElements(body, "div");
    const sections: LyricSection[] =
        divs.length > 0
            ? divs.map((div) => ({
                begin: parseTime(attr(div, "begin")),
                end: parseTime(attr(div, "end")),
                part: (attr(div, "itunes:songPart") ?? "verse").toLowerCase(),
                lines: childElements(div, "p").map(parseLine),
            }))
            : [{ begin: 0, end: 0, part: "verse", lines: childElements(body, "p").map(parseLine) }];

    const allLines = sections.flatMap((s) => s.lines);

    // Respect the declared timing; infer it when missing.
    let timing = attr(root, "itunes:timing") as LyricsTiming | null;
    if (timing !== "Word" && timing !== "Line" && timing !== "None") {
        if (allLines.some((l) => l.words.length > 0)) timing = "Word";
        else if (allLines.some((l) => l.end > 0)) timing = "Line";
        else timing = "None";
    }

    const autoFlag = (el: Element | undefined) => !!el && attr(el, "automaticallyCreated") === "true";

    return {
        timing,
        lang: attr(root, "xml:lang") ?? "en",
        songwriters,
        agents,
        duration: parseTime(body ? attr(body, "dur") : null) || Math.max(0, ...allLines.map((l) => l.end)),
        sections,
        translationLang: translation ? attr(translation, "xml:lang") ?? undefined : undefined,
        transliterationLang: transliteration ? attr(transliteration, "xml:lang") ?? undefined : undefined,
        isTranslationAutomaticallyCreated: autoFlag(translation),
        isTransliterationAutomaticallyCreated: autoFlag(transliteration),
    };
}

const RTL = new Set(["ar", "he", "fa", "ur", "yi", "ps", "sd", "ug", "dv", "ku"]);
export const directionFor = (lang: string): "rtl" | "ltr" =>
    RTL.has(lang.toLowerCase().split(/[-_]/)[0]) ? "rtl" : "ltr";
