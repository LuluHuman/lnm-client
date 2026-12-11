import { Track } from "@/lib/player/player.types";

export type ArtistRef = { id: string, name: string, imageHash?: string }

/** Every credited artist of the track, falling back to the main artist. */
export function trackArtists(track: Track): ArtistRef[] {
    const credited = track.participants.artist
    const list: ArtistRef[] = credited?.length ? credited : [track.artist]
    const seen = new Set<string>()
    return list.filter(a => !seen.has(a.id) && !!seen.add(a.id))
}

export function artistCover(id: string, size: number, imageHash?: string) {
    const params = new URLSearchParams({ size: String(size) })
    if (imageHash) params.set("imageHash", imageHash)
    return `/api/artist/${encodeURIComponent(id)}/cover?${params}`
}
