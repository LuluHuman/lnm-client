import axios from "axios";
import { BrowserProfile, detectBrowserProfile } from "../transcode/browserProfile";
import Transcode from "../transcode/transcode";
import { PlayerMetadata, QueueTrack } from "./player.types";

export interface SquishedPlayer {
    track?: QueueTrack
    playback: {
        "playback_id": string,
        "position_cursor": // a static cursor on where the position is at without changeing every ms
        { "from": number } | // An epoch timestamp (in ms, when playing)
        { "at": number }, // Where is the position (in ms, when paused)
        "playing": boolean,
    }
    queue?: {
        "next_tracks"?: QueueTrack[],
        "prev_tracks"?: QueueTrack[],
        "queue_revision": number
        "context": {
            "id": string,
            "type": "playlist" | "album" | "artist" | "song",
            "name": string
        },
        "options": {
            "shuffling": boolean,
            "repeating_context": boolean,
            "repeating_track": boolean,
            "playback_speed": number
        },
    }
}

export default class Player {
    track: {
        audio: HTMLAudioElement
        metadata?: QueueTrack
    }
    playback: {
        "playback_id": string,
        "position_cursor": // a static cursor on where the position is at without changeing every ms
        { "from": number } | // An epoch timestamp (in ms, when playing)
        { "at": number }, // Where is the position (in ms, when paused)
        "playing": boolean,
    }
    queue?: {
        "next_tracks"?: QueueTrack[],
        "prev_tracks"?: QueueTrack[],
        "queue_revision": number
        "context": {
            "id": string,
            "type": "playlist" | "album" | "artist" | "song",
            "name": string
        },
        "options": {
            "shuffling": boolean,
            "repeating_context": boolean,
            "repeating_track": boolean,
            "playback_speed": number
        },
    }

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
            position_cursor: { "at": 0 },
            playing: false,
        }
        if (navigator.mediaSession) {
            navigator.mediaSession.setActionHandler("play", () => this.play())
            navigator.mediaSession.setActionHandler("pause", () => this.pause())
            navigator.mediaSession.setActionHandler("stop", () => this.stop())
            this.#acionsInit = true
        } else {
            this.#acionsInit = false
        }
        this.track.audio.onended = () => this.stop()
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
        if (!this.#acionsInit) {
            navigator.mediaSession.setActionHandler("play", () => this.play())
            navigator.mediaSession.setActionHandler("pause", () => this.pause())
            navigator.mediaSession.setActionHandler("stop", () => this.stop())
            this.#acionsInit = true
        }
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
    #pushToSubscribers() {
        this.#subscrbedEventFunctions.values().every((fn) => fn({
            track: this.track.metadata,
            playback: this.playback,
            queue: this.queue
        }))
    }


    // # Playback
    #playToken = 0

    async stop(options?: { noReporting?: boolean }) {
        this.#playToken++
        this.track.audio.pause()
        this.#stopPlaybackInveralIfExists()
        this.#setPlaybackState("none")
        if (!options?.noReporting) this.#reportPlaybackState({ state: "stopped" })
        this.#pushToSubscribers()
        this.track.audio.currentTime = 0
    }

    pause() {
        this.#playToken++
        this.track.audio.pause()
        this.#stopPlaybackInveralIfExists()
        this.#setPlaybackState("paused")
        this.#reportPlaybackState({ state: "paused" })
        this.#pushToSubscribers()
    }

    async play(track?: QueueTrack) {
        if (track) {
            this.stop({ noReporting: true })
            this.track.metadata = track
        }
        const token = ++this.#playToken
        const isStale = () => token !== this.#playToken

        if (track) {
            this.#reportPlaybackState({ state: "starting" })
                .catch(() => console.warn("Starting state could not be set."))

            const transcodeDecision = await Transcode.getDecision(this.#browserProfile, track.id)
            if (isStale()) return
            const transcodeParams = transcodeDecision.transcodeParams

            const srcAud = `/api/song/${track.id}/transcode-stream?transcodeParams=${encodeURIComponent(transcodeParams)}`
            this.track.audio.src = srcAud
            this.#updateMediaSession()
        }

        try {
            await this.track.audio.play()
        } catch (err) {
            // A pause() or a new src during loading rejects play() with AbortError; that's expected.
            if (isStale()) return
            throw err
        }
        if (isStale()) return

        this.#pushToSubscribers()
        await this.#startPlaybackInveral()
        this.#setPlaybackState("playing")
        await this.#reportPlaybackState({ state: "playing" })
    }
}