import axios from "axios";
import { BrowserProfile, detectBrowserProfile } from "../transcode/browserProfile";
import Transcode from "../transcode/transcode";
import { SongMetadata } from "../types";

export default class Player {
    browserProfile: BrowserProfile
    playbackInveral: NodeJS.Timeout | null
    track: {
        audio: HTMLAudioElement
        metadata?: SongMetadata
    }
    acionsInit: boolean

    constructor() {
        this.browserProfile = detectBrowserProfile()
        this.track = {
            audio: new Audio()
        }

        if (navigator.mediaSession) {
            navigator.mediaSession.setActionHandler("play", () => this.play())
            navigator.mediaSession.setActionHandler("pause", () => this.pause())
            navigator.mediaSession.setActionHandler("stop", () => this.stop())
            this.acionsInit = true
        } else {
            this.acionsInit = false
        }
        this.track.audio.onended = () => this.stop()
        this.playbackInveral = null
    }


    // # Navidrome Dependent
    stopPlaybackInveralIfExists() {
        if (this.playbackInveral) clearInterval(this.playbackInveral)
    }
    async startPlaybackInveral() {
        this.stopPlaybackInveralIfExists()
        this.playbackInveral = setInterval(() => this.reportPlaybackState({ state: "playing" }), 60000);
    }
    updateMediaSession() {
        if (!("mediaSession" in navigator) || !this.track.metadata) return

        const cover = `/api/album/${this.track.metadata.albumId}/cover`

        if (navigator.mediaSession) {
            if (!this.acionsInit) {
                navigator.mediaSession.setActionHandler("play", () => this.play())
                navigator.mediaSession.setActionHandler("pause", () => this.pause())
                navigator.mediaSession.setActionHandler("stop", () => this.stop())
                this.acionsInit = true
            }
            navigator.mediaSession.metadata = new MediaMetadata({
                title: this.track.metadata.title,
                artist: this.track.metadata.artist,
                album: this.track.metadata.album,
                artwork: [
                    { src: `${cover}?size=96`, sizes: "96x96" },
                    { src: `${cover}?size=256`, sizes: "256x256" },
                    { src: `${cover}?size=512`, sizes: "512x512" },
                ],
            })
        } else console.warn("mediaSession could not be set bcs it does not exist")
    }
    async reportPlaybackState({ state }: { state: "starting" | "playing" | "paused" | "stopped", }) {
        const positionMs = Math.round(this.track.audio.currentTime * 1000) || 0
        const mediaId = this.track.metadata?.id
        if (!mediaId) throw new Error(`Cannot send ${state} playback, id is empty`)
        const res = await axios.post(`/api/playback/song/${mediaId}`, { positionMs, state })
        return res.data
    }


    setPlaybackState(state: MediaSessionPlaybackState) {
        if (navigator.mediaSession) navigator.mediaSession.playbackState = state
    }


    // # Playback
    // Bumped by every play/pause/stop. An in-flight play() compares against it
    // after each await and bails if a newer action has happened since.
    playToken = 0

    async stop(options?: { noReporting?: boolean }) {
        this.playToken++
        this.track.audio.pause()
        this.stopPlaybackInveralIfExists()
        this.setPlaybackState("none")
        if (!options?.noReporting) await this.reportPlaybackState({ state: "stopped" })
        this.track.audio.currentTime = 0
    }

    async pause() {
        this.playToken++
        this.track.audio.pause()
        this.stopPlaybackInveralIfExists()
        this.setPlaybackState("paused")
        await this.reportPlaybackState({ state: "paused" })
    }

    async play(track?: SongMetadata) {
        if (track) {
            this.stop({ noReporting: true })
            this.track.metadata = track
        }
        const token = ++this.playToken
        const isStale = () => token !== this.playToken

        if (track) {
            this.reportPlaybackState({ state: "starting" })
                .catch(() => console.warn("Starting state could not be set."))

            const transcodeDecision = await Transcode.getDecision(this, track.id)
            if (isStale()) return
            const transcodeParams = transcodeDecision.transcodeParams

            const srcAud = `/api/song/${track.id}/transcode-stream?transcodeParams=${encodeURIComponent(transcodeParams) }`
            this.track.audio.src = srcAud
            this.updateMediaSession()
        }

        try {
            await this.track.audio.play()
        } catch (err) {
            // A pause() or a new src during loading rejects play() with AbortError; that's expected.
            if (isStale()) return
            throw err
        }
        if (isStale()) return

        await this.startPlaybackInveral()
        this.setPlaybackState("playing")
        await this.reportPlaybackState({ state: "playing" })
    }
}