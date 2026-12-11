import axios from "axios";
import { BrowserProfile, detectBrowserProfile } from "../transcode/browserProfile";
import Transcode from "../transcode/transcode";
import { Context, PositionCursor, QueueSnapshot, QueueTrack, Track } from "./player.types";
import ScrobbleTracker from "./scrobbleTracker";
import Queue, { AddPosition, RepeatMode } from "./queue";

export interface SquishedPlayer {
    track?: QueueTrack
    playback: {
        "playback_id": string,
        "position_cursor": PositionCursor
        "playing": boolean,
    }
    queue: QueueSnapshot
}

export default class Player {
    track: {
        audio: HTMLAudioElement
        metadata?: QueueTrack
    }
    playback: {
        "playback_id": string,
        "position_cursor": PositionCursor
        "playing": boolean,
    }
    queue: Queue = new Queue()


    #scrobbler = new ScrobbleTracker()
    #browserProfile: BrowserProfile
    #playbackInveral: NodeJS.Timeout | null
    #acionsInit: boolean
    #subscrbedEventFunctions: Map<number, (data: SquishedPlayer) => any>

    constructor() {
        this.#subscrbedEventFunctions = new Map()
        this.#browserProfile = detectBrowserProfile()
        this.track = {
            audio: new Audio()
        }
        this.playback = {
            playback_id: "",
            position_cursor: { at: 0, from: undefined },
            playing: false,
        }
        this.#acionsInit = false
        this.#registerActions()
        this.track.audio.onended = () => this.#advance()
        this.#playbackInveral = null
    }


    // # Navidrome Dependent
    #stopPlaybackInveralIfExists() {
        if (this.#playbackInveral) clearInterval(this.#playbackInveral)
    }
    async #startPlaybackInveral() {
        this.#stopPlaybackInveralIfExists()
        this.#playbackInveral = setInterval(() => this.#reportPlaybackState({ state: "playing" }), 60000);
    }
    #updateMediaSession() {
        if (!this.track.metadata) return
        if (!navigator.mediaSession) return console.warn("mediaSession could not be set bcs it does not exist")
        this.#registerActions()
        const cover = `/api/album/${this.track.metadata.album.id}/cover?imageHash=${this.track.metadata.album.cover?.image_hash}`
        navigator.mediaSession.metadata = new MediaMetadata({
            title: this.track.metadata.name,
            artist: this.track.metadata.artist.name,
            album: this.track.metadata.album.name,
            artwork: [
                { src: `${cover}&size=96`, sizes: "96x96" },
                { src: `${cover}&size=256`, sizes: "256x256" },
                { src: `${cover}&size=512`, sizes: "512x512" },
            ],
        })

    }
    /** Media keys / OS media controls. Safe to call repeatedly; registers once. */
    #registerActions() {
        if (this.#acionsInit || !navigator.mediaSession) return
        const handlers: [MediaSessionAction, () => unknown][] = [
            ["play", () => this.play()],
            ["pause", () => this.pause()],
            ["stop", () => this.stop()],
            ["nexttrack", () => this.next()],
            ["previoustrack", () => this.prev()],
        ]
        for (const [action, fn] of handlers) {
            const handler = () => {
                // Handlers have no caller to report to, so log instead of leaving an unhandled rejection.
                Promise.resolve(fn()).catch(err => console.error(`[Player] media action "${action}" failed`, err))
            }
            try { navigator.mediaSession.setActionHandler(action, handler) }
            catch { console.warn(`[Player] media action "${action}" is not supported here`) }
        }
        this.#acionsInit = true
    }
    async #reportPlaybackState({ state }: { state: "starting" | "playing" | "paused" | "stopped", }) {
        const positionMs = Math.round(this.track.audio.currentTime * 1000) || 0
        const mediaId = this.track.metadata?.id
        if (!mediaId) throw new Error(`Cannot send ${state} playback, id is empty`)
        const res = await axios.post(`/api/playback/song/${mediaId}`, { positionMs, state })
        return res.data
    }


    #setPlaybackState(state: MediaSessionPlaybackState) {
        this.playback.playing = state == "playing"
        if (navigator.mediaSession) navigator.mediaSession.playbackState = state
    }

    #subscribeId = 0
    subscribe(fn: (event: SquishedPlayer) => any) {
        this.#subscribeId++
        this.#subscrbedEventFunctions.set(this.#subscribeId, fn)
        return this.#subscribeId
    }
    unsubscribe(id: number) {
        this.#subscrbedEventFunctions.delete(id)
    }

    /** Tear down everything this instance started (timers, audio, subscribers). */
    destroy() {
        this.#stopPlaybackInveralIfExists()
        this.#playToken++
        this.#scrobbler.pause()
        this.track.audio.onended = null
        this.track.audio.pause()
        this.track.audio.removeAttribute("src")
        this.track.audio.load()
        this.#subscrbedEventFunctions.clear()
    }
    #pushToSubscribers() {
        this.#subscrbedEventFunctions.values().forEach((fn) => fn({
            track: this.track.metadata,
            playback: this.playback,
            queue: this.queue.snapshot()
        }))
    }


    // # Playback
    #playToken = 0

    seekTo(ms: number) {
        this.track.audio.currentTime = ms / 1000
        // playing → ticking cursor anchored at a new start time; paused → frozen position
        this.playback.position_cursor = this.playback.playing
            ? { from: Date.now() - ms, at: undefined }
            : { at: ms, from: undefined }
        this.#pushToSubscribers()
    }

    async stop(options?: { noReporting?: boolean }) {
        this.#playToken++
        this.track.audio.pause()
        this.#scrobbler.pause()
        this.#stopPlaybackInveralIfExists()
        this.#setPlaybackState("none")
        this.playback.position_cursor = { at: 0, from: undefined }
        if (!options?.noReporting && this.track.metadata)
            this.#reportPlaybackState({ state: "stopped" })
                .catch(() => console.warn("Stopped state could not be set."))
        this.#pushToSubscribers()
        this.track.audio.currentTime = 0
    }

    pause() {
        const originalAt = this.playback.position_cursor.from ? Date.now() - this.playback.position_cursor.from : this.playback.position_cursor.at
        this.playback.position_cursor = { from: undefined, at: originalAt || 0 }

        this.#playToken++
        this.track.audio.pause()
        this.#scrobbler.pause()
        this.#stopPlaybackInveralIfExists()
        this.#setPlaybackState("paused")
        this.#reportPlaybackState({ state: "paused" })
        this.#pushToSubscribers()
    }

    /**
     * Resume the loaded track. If nothing is loaded yet, start the queue's
     * current entry (or its first one).
     */
    async play() {
        if (!this.track.metadata) {
            const track = this.queue.current ?? this.queue.next()
            if (track) return this.#loadAndPlay(track)
            return
        }
        await this.#startAudio(++this.#playToken)
    }

    /**
     * Switch to `track` and start it from 0. The track is whatever the queue
     * now points at; callers move the queue first. Restarting the entry that
     * is already loaded (repeat track, a one-track repeat context) reuses the
     * current `src` instead of asking for a new transcode decision.
     */
    async #loadAndPlay(track: QueueTrack) {
        const restart = track.uid === this.track.metadata?.uid && this.track.audio.hasAttribute("src")

        this.stop({ noReporting: true })
        this.track.metadata = track
        this.#scrobbler.reset(track)
        this.playback.position_cursor = { at: 0, from: undefined }
        this.#pushToSubscribers()                    // show the new track straight away

        const token = ++this.#playToken
        const isStale = () => token !== this.#playToken

        this.#reportPlaybackState({ state: "starting" })
            .catch(() => console.warn("Starting state could not be set."))

        if (restart) this.track.audio.currentTime = 0
        else {
            const transcodeDecision = await Transcode.getDecision(this.#browserProfile, track.id)
            if (isStale()) return
            const transcodeParams = transcodeDecision.transcodeParams
            this.track.audio.src = `/api/song/${track.id}/transcode-stream?transcodeParams=${encodeURIComponent(transcodeParams)}`
        }
        this.#updateMediaSession()
        await this.#startAudio(token)
    }

    async #startAudio(token: number) {
        const isStale = () => token !== this.#playToken
        try { await this.track.audio.play() }
        catch (err) {
            if (isStale()) return
            throw err
        }
        if (isStale()) return

        const now = Date.now()
        const originalFrom = this.playback.position_cursor.at ? now - this.playback.position_cursor.at : this.playback.position_cursor.from
        this.playback.position_cursor = { from: originalFrom || now, at: undefined }
        this.#scrobbler.start()
        this.#pushToSubscribers()
        this.#startPlaybackInveral()
        this.#setPlaybackState("playing")
        this.#reportPlaybackState({ state: "playing" })
    }

    /** Move to `track`, or stop if the queue has nothing to move to. */
    async #playOrStop(track: QueueTrack | null) {
        if (track) return this.#loadAndPlay(track)
        if (this.track.metadata) await this.stop()
    }

    /** `onended`: let the queue (and repeat) pick the next track. No "stopped" report in between. */
    async #advance() {
        try { await this.#playOrStop(this.queue.next({ auto: true })) }
        catch (err) {
            console.error("[Player] couldn't start the next track", err)
            this.stop({ noReporting: true })
        }
    }


    // # Queue
    /** Replace the context (an album, playlist...) and start playing `tracks[startIndex]`. */
    async playContext(context: Context, tracks: Track[], startIndex = 0) {
        this.queue.load(context, tracks, startIndex)
        await this.#playOrStop(this.queue.current)
    }

    /** The Next button: always moves on, even with repeat track; stops at the end of the list. */
    async next() {
        await this.#playOrStop(this.queue.next({ auto: false }))
    }

    /** The Prev button: restart the track if more than 3 s in, else go back one (or restart at the start). */
    async prev() {
        if (this.track.audio.currentTime > 3) return this.seekTo(0)
        const track = this.queue.prev()
        if (track) return this.#loadAndPlay(track)
        this.seekTo(0)
    }

    /** Play the entry with this uid now. Returns false if there is no such entry. */
    async jump(uid: string) {
        const track = this.queue.jump(uid)
        if (!track) return false
        if (track.uid !== this.track.metadata?.uid) await this.#loadAndPlay(track)
        return true
    }

    add(tracks: Track | Track[], options?: { position?: AddPosition }) {
        const added = Array.isArray(tracks) ? this.queue.add(tracks, options) : this.queue.add(tracks, options)
        this.#pushToSubscribers()
        return added
    }

    remove(uid: string) {
        const removed = this.queue.remove(uid)
        if (removed) this.#pushToSubscribers()
        return removed
    }

    move(uid: string, toUpcomingIndex: number) {
        const moved = this.queue.move(uid, toUpcomingIndex)
        if (moved) this.#pushToSubscribers()
        return moved
    }

    clear(what: "queue" | "upcoming") {
        const removed = this.queue.clear(what)
        if (removed > 0) this.#pushToSubscribers()
        return removed
    }

    setShuffle(on: boolean) {
        this.queue.setShuffle(on)
        this.#pushToSubscribers()
    }

    setRepeat(mode: RepeatMode) {
        this.queue.setRepeat(mode)
        this.#pushToSubscribers()
    }
}
