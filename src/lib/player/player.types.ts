// Why make my own if i can copy spotify's one and modify it right 😛
// ! all must be in snake_case for consistency!! !

import { ISODate, Participant, Role } from "../apiTypes/type";

export interface Context {
    id: string,
    type: "playlist" | "album" | "artist" | "song",
    name: string
}

export type PositionCursor = {
    from: number,
    at: undefined
} | {
    from: undefined,
    at: number
}

export interface QueueOptions {
    shuffling: boolean,
    repeating_context: boolean,
    repeating_track: boolean,
    playback_speed: number,
}

export interface Context {
    id: string,
    type: "playlist" | "album" | "artist" | "song",
    name: string
}
/**
 * A plain copy of the queue for subscribers. Every array and object is new on
 * each snapshot, so React sees new references when the queue changes.
 */
export interface QueueSnapshot {
    prev_tracks: QueueTrack[],     // closest `limit` history entries, oldest first
    next_tracks: QueueTrack[],     // first `limit` upcoming entries, in play order
    current: QueueTrack | null,
    prev_count: number,            // full history length (prev_tracks may be truncated)
    next_count: number,            // full upcoming length (next_tracks may be truncated)
    queue_revision: number,
    context: Context | null,
    options: QueueOptions,
}

export type TrackProvider = "context" | "queue"
export interface QueueTrack extends Track {
    "provider": TrackProvider
    "uid": string
    /** Position in the list passed to `Queue.load`; only set on context entries. */
    "context_index"?: number
}

export interface TrackArtist {
    "id": string,
    "name": string,
    "sort_name": string
}

export interface Track {
    "id": string,
    "name": string,
    "sort_name": string,
    "duration": number, // in seconds
    "missing": boolean,

    "track_number": number,
    "disc_number": number,
    "disc_subtitle"?: string,
    "year": number,
    "date"?: string,
    "original_year": number,
    "original_date"?: string,
    "release_year": number,
    "release_date"?: string,
    "play_count"?: number,
    "play_date"?: ISODate,
    "starred"?: boolean,
    "bookmark_position": number,

    "is_explicit": boolean,
    "artist": TrackArtist,
    "album": {
        "id": string,
        "name": string,
        "sort_name": string,

        "artist": TrackArtist,

        "cover": {
            "image_hash"?: string,
            "thumb_hash"?: string,
            "dominant_color"?: string, // Hex
            "width"?: number,
            "height"?: number,
        } | null, // null when the song has no cover art

        "catalog_num"?: string,
        "compilation": boolean,
    },
    "library": {
        "id": number,
        "folder_id": string,
        "path": string,
        "name": string,
        "file_path": string,
    },
    "file_metadata": {
        "bit_rate": number,
        "sample_rate": number,
        "bit_depth"?: number,
        "channels": number,
        "size": number,
        "suffix": string,
        "codec": string,
        "genre": string,
    },
    "mbz": {
        "recording_id"?: string,
        "release_track_id"?: string,
        "release_group_id"?: string,
        "album_id"?: string,
        "album_type"?: string,
    },
    "tags": Record<string, string[]>,
    "participants": Partial<Record<Role, Participant[]>>,
    "timestamps": {
        "starred_at"?: ISODate,
        "birth_time": ISODate,
        "created_at": ISODate,
        "updated_at": ISODate,
        "added_at"?: ISODate
    }
}