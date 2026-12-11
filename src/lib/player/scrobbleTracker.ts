import axios from "axios";
import { PositionCursor, QueueTrack } from "./player.types";

const MAX_THRESHOLD_MS = 2 * 60_000 // 2 mins

/**
 * Tracks how long a track has *actually* been listened to (wall-clock time while playing),
 * independent of the playhead. Seeking never affects it.
 * Scrobbles once listened time reaches min(50% of duration, 2 mins).
 * ^ which is the standard btw claude (just saying) ^
 */
export default class ScrobbleTracker {
    // paused:  { at: listenedMs }
    // playing: { from: epoch at which listenedMs was 0 } -> listenedMs = now - from
    #cursor: PositionCursor = { at: 0, from: undefined }
    #scrobbled = false
    #timer: ReturnType<typeof setTimeout> | null = null
    #startedAt = 0
    #track?: QueueTrack

    get listenedMs() {
        return this.#listenedMs()
    }

    /** New track: clear everything. */
    reset(track: QueueTrack) {
        this.#clearTimer()
        this.#track = track
        this.#cursor = { at: 0, from: undefined }
        this.#scrobbled = false
        this.#startedAt = 0
        console.debug(`[ScrobbleTracker] heyo the track timer has been reset`)
    }

    /** Audio started playing. */
    start(now = Date.now()) {
        if (this.#cursor.from !== undefined) return
        if (!this.#startedAt) this.#startedAt = now
        this.#cursor = { from: now - this.#cursor.at, at: undefined }
        this.#schedule(now)
    }

    /** Audio paused / stopped / ended. */
    pause(now = Date.now()) {
        this.#clearTimer()
        if (this.#cursor.from === undefined) return
        this.#cursor = { at: now - this.#cursor.from, from: undefined }
        // Safety net in case the timer was throttled (e.g. background tab)
        if (this.#listenedMs(now) >= this.#thresholdMs()) this.#submit()
    }

    #listenedMs(now = Date.now()) {
        const c = this.#cursor
        return c.from !== undefined ? now - c.from : c.at
    }

    #thresholdMs() {
        const durMs = (this.#track?.duration ?? 0) * 1000
        if (durMs <= 0) return Infinity
        return Math.min(durMs / 2, MAX_THRESHOLD_MS)
    }

    #schedule(now: number) {
        this.#clearTimer()
        if (this.#scrobbled) return
        const remaining = this.#thresholdMs() - this.#listenedMs(now)
        if (!isFinite(remaining)) return
        const scheduledFor = Math.max(0, remaining)
        this.#timer = setTimeout(() => this.#submit(), scheduledFor)
        console.debug(`[ScrobbleTracker] heyo this track is scheduled for scrobbling in ${scheduledFor / 1000}s`)
    }

    #clearTimer() {
        if (this.#timer) {
            console.debug(`[ScrobbleTracker] whatever i said up there -- ignore it`)
            clearTimeout(this.#timer)
        }
        this.#timer = null
    }

    async #submit(retries?: number) {
        const track = this.#track
        if (this.#scrobbled || !track) return
        this.#scrobbled = true
        try {
            await axios.post("/api/player/scrobble", { id: track.id, submission: true, time: this.#startedAt })
            console.debug(`[ScrobbleTracker] aaand off it goes`)
        } catch {
            // Only allow a retry if we're still on the same track
            if (this.#track === track) this.#scrobbled = false
            console.error("[ScrobbleTracker] epic failure.")
            if (retries && retries < 3) {
                console.warn("[ScrobbleTracker] trying again in 1s.")
                setTimeout(() => {
                    if (this.#track === track) this.#submit((retries || 0) + 1)
                }, 1000);
            } else {
                console.error("[ScrobbleTracker] i give up")
            }
        }
    }
}
