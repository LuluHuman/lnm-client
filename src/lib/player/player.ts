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

    constructor() {
        this.browserProfile = detectBrowserProfile()
        this.track = {
            audio: new Audio()
        }

        navigator.mediaSession.setActionHandler("play", () => this.play())
        navigator.mediaSession.setActionHandler("pause", () => this.pause())
        navigator.mediaSession.setActionHandler("stop", () => this.stop())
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
    }
    async reportPlaybackState({ state }: { state: "starting" | "playing" | "paused" | "stopped", }) {
        const positionMs = Math.round(this.track.audio.currentTime * 1000) || 0
        const mediaId = this.track.metadata?.id
        if (!mediaId) throw new Error(`Cannot send ${state} playback, id is empty`)
        const res = await axios.post(`/api/playback/song/${mediaId}`, { positionMs, state })
        return res.data
    }


    // # Playback
    async stop(options?: { noReporting?: boolean }) {
        this.track.audio.pause()
        this.stopPlaybackInveralIfExists()
        navigator.mediaSession.playbackState = "none"
        if (!options?.noReporting) await this.reportPlaybackState({ state: "stopped" })
        this.track.audio.currentTime = 0
    }

    async pause() {
        this.track.audio.pause()
        this.stopPlaybackInveralIfExists()
        navigator.mediaSession.playbackState = "paused"
        await this.reportPlaybackState({ state: "paused" })
    }

    async play(track?: SongMetadata) {
        if (track) {
            this.stop({ noReporting: true })
            this.track.metadata = track

            await this.reportPlaybackState({ state: "starting" })
            const transcodeDecision = await Transcode.getDecision(this, track.id)
            const transcodeParams = transcodeDecision.transcodeParams

            const srcAud = `/api/song/${track.id}/transcode-stream?transcodeParams=${transcodeParams}`
            this.track.audio.src = srcAud
            await this.updateMediaSession()
        }
        this.track.audio.play()
        navigator.mediaSession.playbackState = "playing"
        await this.reportPlaybackState({ state: "playing" })
        await this.startPlaybackInveral()
    }
}