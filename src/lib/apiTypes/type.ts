export type ISODate = string; // Go time.Time → RFC 3339, e.g. "2026-12-09T14:43:12Z"

export interface Genre {
    id?: string;
    name: string;
}

export type Role =
    | "artist" | "albumartist" | "composer" | "conductor" | "lyricist"
    | "arranger" | "producer" | "director" | "engineer" | "mixer"
    | "remixer" | "djmixer" | "performer" | "maincredit";

export interface Participant {
    id: string;
    name: string;
    missing: boolean;
    subRole?: string;
    sortArtistName?: string;
    orderArtistName?: string;
    mbzArtistId?: string;
}