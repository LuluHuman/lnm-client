import { Context, QueueOptions, QueueSnapshot, QueueTrack, Track } from "./player.types"

/** Works outside secure contexts too (plain-HTTP LAN access), unlike crypto.randomUUID(). */
function makeUid() {
    const b = crypto.getRandomValues(new Uint8Array(16))
    return Array.from(b, x => x.toString(16).padStart(2, "0")).join("")
}

export type AddPosition = number | "next" | "end" | "end-queue"
export type RepeatMode = "off" | "context" | "track"

export default class Queue {
    #tracks: QueueTrack[] = []
    #pointer: string | null = null
    #revision = 0
    #context: Context | null = null
    /** Context uids in their real order, recorded in `load`. May contain uids that have since been removed. */
    #originalOrder: string[] = []
    #options: QueueOptions = {
        shuffling: false,
        repeating_context: false,
        repeating_track: false,
        playback_speed: 1,
    }

    readonly #rng: () => number

    /** `rng` returns a float in [0, 1), like Math.random; inject it to make shuffle deterministic in tests. */
    constructor(init?: { context: Context, tracks: Track[], startIndex?: number }, rng: () => number = Math.random) {
        this.#rng = rng
        if (init) this.load(init.context, init.tracks, init.startIndex)
    }

    get tracks(): readonly QueueTrack[] { return this.#tracks }
    get pointer() { return this.#pointer }
    get revision() { return this.#revision }
    get context(): Readonly<Context> | null { return this.#context }
    get options(): Readonly<QueueOptions> { return this.#options }
    get repeat(): RepeatMode {
        if (this.#options.repeating_track) return "track"
        if (this.#options.repeating_context) return "context"
        return "off"
    }

    /** Position of the current track in `tracks`, or -1 when nothing is loaded. */
    get index() { return this.#index() }
    get current(): QueueTrack | null { return this.#tracks[this.#index()] ?? null }
    /** Everything already played, oldest first. */
    get previous(): readonly QueueTrack[] {
        const i = this.#index()
        return i === -1 ? [] : this.#tracks.slice(0, i)
    }
    /** Everything still to play, in play order. */
    get upcoming(): readonly QueueTrack[] { return this.#tracks.slice(this.#index() + 1) }

    #bump() {this.#revision++}

    /** Every list mutation goes through here so revision handling stays in one place. */
    #setTracks(next: QueueTrack[]) {
        this.#tracks = next
        this.#bump()
    }

    #index() {
        if (this.#pointer === null) return -1
        const i = this.#tracks.findIndex(t => t.uid === this.#pointer)
        if (i === -1) throw new Error(`Queue pointer ${this.#pointer} not found`)
        return i
    }

    #wrap(track: Track, provider: QueueTrack["provider"]): QueueTrack {
        return { ...track, uid: makeUid(), provider }
    }

    /** Fisher–Yates on a copy, using the injected rng. */
    #shuffled<T>(items: readonly T[]): T[] {
        const out = [...items]
        for (let i = out.length - 1; i > 0; i--) {
            const j = Math.floor(this.#rng() * (i + 1))
            ;[out[i], out[j]] = [out[j], out[i]]
        }
        return out
    }

    /**
     * Split `upcoming` into
     * - `lead`: the run of queued entries straight after the current track,
     *   which stays attached to it and never moves;
     * - `blocks`: `[contextEntry, ...queuedEntriesAfterIt]`, the units that
     *   shuffle and unshuffle reorder, so each queued entry keeps following
     *   whatever played before it.
     */
    #blocks(upcoming: readonly QueueTrack[]): { lead: QueueTrack[], blocks: QueueTrack[][] } {
        const lead: QueueTrack[] = []
        const blocks: QueueTrack[][] = []
        for (const t of upcoming) {
            if (t.provider === "context") blocks.push([t])
            else if (blocks.length > 0) blocks[blocks.length - 1].push(t)
            else lead.push(t)
        }
        return { lead, blocks }
    }

    /**
     * Replace the context and start at `startIndex`.
     * The old history is dropped; context tracks before `startIndex` become the
     * new `previous`, so prev() and repeat-context see the whole context.
     * Queued tracks that have not played yet survive and play right after the
     * new current track, in their existing order.
     * With shuffle on, the start track plays first and every other context
     * track (including the ones before `startIndex`) follows in random order,
     * after the surviving queued tracks; history starts empty.
     */
    load(context: Context, tracks: Track[], startIndex = 0) {
        if (tracks.length > 0 && (!Number.isInteger(startIndex) || startIndex < 0 || startIndex >= tracks.length))
            throw new RangeError(`startIndex ${startIndex} out of range for ${tracks.length} tracks`)

        const pending = this.upcoming.filter(t => t.provider === "queue")
        const contextTracks = tracks.map((t, i) => ({ ...this.#wrap(t, "context"), context_index: i }))
        const current = contextTracks[startIndex]

        this.#context = { ...context }
        this.#originalOrder = contextTracks.map(t => t.uid)
        this.#pointer = current?.uid ?? null

        if (!current) this.#setTracks([...pending])
        else if (this.#options.shuffling) {
            const rest = contextTracks.filter(t => t !== current)
            this.#setTracks([current, ...pending, ...this.#shuffled(rest)])
        } else {
            this.#setTracks([...contextTracks.slice(0, startIndex), current, ...pending, ...contextTracks.slice(startIndex + 1)])
        }
    }

    #moveTo(i: number): QueueTrack {
        const track = this.#tracks[i]
        this.#pointer = track.uid
        this.#bump()
        return track
    }

    /**
     * Advance to the next track and return it, or `null` at the end of the list
     * (the pointer then stays on the last track).
     * `auto: true` = the track ended by itself, `false` (default) = the user
     * pressed Next.
     * - Repeat track + `auto`: returns the current track again, pointer
     *   unchanged, revision bumped so Player restarts it. A manual Next still
     *   moves on, and returns `null` at the end like repeat off.
     * - Repeat context, at the end of the list: wraps to the first context
     *   entry (see `#wrapContext`), for both `auto` values.
     */
    next(options?: { auto?: boolean }): QueueTrack | null {
        const auto = options?.auto ?? false
        const current = this.current
        if (current && auto && this.#options.repeating_track) {
            this.#bump()
            return current
        }

        const i = this.#index() + 1
        if (i < this.#tracks.length) return this.#moveTo(i)
        if (this.#options.repeating_context) return this.#wrapContext()
        return null
    }

    /**
     * Rebuild the list from context entries only, in their original order (or
     * freshly shuffled when shuffle is on), and point at the first one. Queued
     * entries are all in history by now (we are at the end of the list), so
     * this drops them and they don't repeat with the album. Rebuilding from
     * `#originalOrder` rather than history order keeps the real order even
     * after `move` or shuffle.
     * Returns `null`, changing nothing, if no context entries remain.
     */
    #wrapContext(): QueueTrack | null {
        const byUid = new Map(this.#tracks.map(t => [t.uid, t]))
        const ordered = this.#originalOrder.flatMap(uid => byUid.get(uid) ?? [])
        if (ordered.length === 0) return null

        this.#originalOrder = ordered.map(t => t.uid)   // forget removed uids
        const context = this.#options.shuffling ? this.#shuffled(ordered) : ordered
        this.#pointer = context[0].uid
        this.#setTracks(context)
        return context[0]
    }

    /**
     * Turn shuffle on or off. Only upcoming entries move; history and the
     * current track stay put. Queued entries stay attached to the entry
     * directly before them (see `#blocks`).
     * - On: the upcoming context blocks are shuffled.
     * - Off: the blocks go back to their original order, continuing from the
     *   current track's original position (or that of the last context track
     *   played, if a queued track is current). Blocks from earlier in the
     *   album that haven't played yet follow after. Context tracks already
     *   played during shuffle stay in history and don't play again.
     * Bumps the revision once, and only when the setting changes.
     */
    setShuffle(on: boolean) {
        if (on === this.#options.shuffling) return
        this.#options = { ...this.#options, shuffling: on }

        const start = this.#index() + 1
        const { lead, blocks } = this.#blocks(this.#tracks.slice(start))
        const ordered = on ? this.#shuffled(blocks) : this.#unshuffledBlocks(blocks, start)
        this.#setTracks([...this.#tracks.slice(0, start), ...lead, ...ordered.flat()])
    }

    #unshuffledBlocks(blocks: QueueTrack[][], start: number): QueueTrack[][] {
        const origIndex = new Map(this.#originalOrder.map((uid, i) => [uid, i]))
        const indexOf = (block: QueueTrack[]) => origIndex.get(block[0].uid) ?? Infinity

        // The original position we are "at": the nearest context entry at or
        // before the current track. -1 means start from the top of the album.
        let anchor = -1
        for (let i = start - 1; i >= 0; i--) {
            const idx = origIndex.get(this.#tracks[i].uid)
            if (idx !== undefined) { anchor = idx; break }
        }

        const sorted = [...blocks].sort((a, b) => indexOf(a) - indexOf(b))
        return [
            ...sorted.filter(b => indexOf(b) > anchor),
            ...sorted.filter(b => indexOf(b) < anchor),
        ]
    }

    /**
     * Set the repeat mode. One method so `repeating_context` and
     * `repeating_track` can never both be true. Bumps the revision only when
     * the mode changes.
     */
    setRepeat(mode: RepeatMode) {
        if (mode === this.repeat) return
        this.#options = {
            ...this.#options,
            repeating_context: mode === "context",
            repeating_track: mode === "track",
        }
        this.#bump()
    }

    /**
     * Step back one track and return it, or `null` at the start.
     * The "restart if more than 3 s in" rule depends on the playhead, so Player owns it.
     */
    prev(): QueueTrack | null {
        const i = this.#index() - 1
        if (i < 0) return null
        return this.#moveTo(i)
    }

    /**
     * Make the entry with this uid current, in either direction. Returns `null`
     * if no entry has that uid. Anything jumped over becomes history.
     */
    jump(uid: string): QueueTrack | null {
        const i = this.#tracks.findIndex(t => t.uid === uid)
        if (i === -1) return null
        if (i === this.#index()) return this.#tracks[i]
        return this.#moveTo(i)
    }

    /**
     * Insert one or more tracks into the upcoming part of the queue, keeping
     * their order. Numeric positions count from the current track:
     * 0 = first upcoming slot; out-of-range values are clamped.
     * - `"next"`: straight after the current track.
     * - `"end-queue"` (default): after the run of queued tracks that follows
     *   the current one, so "Add to queue" plays in the order things were added.
     * - `"end"`: the end of the list.
     * Returns the wrapped entry (or entries, when given an array).
     */
    add(track: Track, options?: { position?: AddPosition }): QueueTrack
    add(tracks: Track[], options?: { position?: AddPosition }): QueueTrack[]
    add(input: Track | Track[], options?: { position?: AddPosition }): QueueTrack | QueueTrack[] {
        const tracks = Array.isArray(input) ? input : [input]
        const start = this.#index() + 1
        const position = options?.position ?? "end-queue"

        let target: number
        switch (position) {
            case "next":
                target = start
                break
            case "end":
                target = this.#tracks.length
                break
            case "end-queue":
                target = start
                while (target < this.#tracks.length && this.#tracks[target].provider === "queue") target++
                break
            default:
                target = start + position
        }

        const index = Math.max(start, Math.min(target, this.#tracks.length))
        const wrapped = tracks.map(t => this.#wrap(t, "queue"))

        if (wrapped.length > 0) {
            const next = [...this.#tracks]
            next.splice(index, 0, ...wrapped)
            this.#setTracks(next)
        }
        return Array.isArray(input) ? wrapped : wrapped[0]
    }

    /**
     * Remove the entry with this uid. Refuses the current track (skip it with
     * next() first) and returns `false` for that or an unknown uid.
     */
    remove(uid: string): boolean {
        if (uid === this.#pointer) return false
        if (!this.#tracks.some(t => t.uid === uid)) return false
        this.#setTracks(this.#tracks.filter(t => t.uid !== uid))
        return true
    }

    /**
     * Move an upcoming entry to `toUpcomingIndex` (0 = first upcoming slot,
     * clamped to the upcoming range). Works on queued and context entries
     * alike, so a queued song can go after any album track. The current track
     * and history can't be moved; returns `false` for those or an unknown uid.
     */
    move(uid: string, toUpcomingIndex: number): boolean {
        const start = this.#index() + 1
        const from = this.#tracks.findIndex(t => t.uid === uid)
        if (from < start) return false           // unknown (-1), history, or current

        const next = [...this.#tracks]
        const [entry] = next.splice(from, 1)
        const upcomingCount = next.length - start
        const offset = Number.isFinite(toUpcomingIndex) ? Math.trunc(toUpcomingIndex) : upcomingCount
        const to = start + Math.max(0, Math.min(offset, upcomingCount))
        if (to === from) return true             // already there; nothing changes

        next.splice(to, 0, entry)
        this.#setTracks(next)
        return true
    }

    /**
     * Remove entries after the current track: only the queued ones
     * (`"queue"`), or all of them (`"upcoming"`). History and the current
     * track are kept. Returns how many entries were removed.
     */
    clear(what: "queue" | "upcoming"): number {
        const start = this.#index() + 1
        const upcoming = this.#tracks.slice(start)
        const kept = what === "queue" ? upcoming.filter(t => t.provider !== "queue") : []
        const removed = upcoming.length - kept.length
        if (removed > 0) this.#setTracks([...this.#tracks.slice(0, start), ...kept])
        return removed
    }

    /**
     * A copy of the queue for subscribers: up to `limit` entries on each side
     * of the current track, plus the full counts. The arrays, `context` and
     * `options` are new on every call. Entries are shared, not copied: the
     * queue never changes an entry in place, so an unchanged row keeps its
     * reference and memoised list items don't re-render.
     */
    snapshot(limit = 50): QueueSnapshot {
        const i = this.#index()
        const start = i + 1
        const prevStart = Math.max(0, i - Math.max(0, limit))
        return {
            prev_tracks: i <= 0 ? [] : this.#tracks.slice(prevStart, i),
            next_tracks: this.#tracks.slice(start, start + Math.max(0, limit)),
            current: this.current,
            prev_count: Math.max(0, i),
            next_count: this.#tracks.length - start,
            queue_revision: this.#revision,
            context: this.#context ? { ...this.#context } : null,
            options: { ...this.#options },
        }
    }
}
