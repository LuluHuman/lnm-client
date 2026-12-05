import axios from "axios";
import { BrowserProfile, detectBrowserProfile } from "../transcode/browserProfile";
import Transcode from "../transcode/transcode";
import { SongMetadata } from "../types";

// ! Reminder: A player is supposed to PLAY music (play, pluse, next, stop)
// ! not a jack of all trades
// ! Sepertate if you can
export default class Player {
    browserProfile: BrowserProfile
    track: {
        audio: HTMLAudioElement
        metadata?: SongMetadata
    }

    constructor() {
        this.browserProfile = detectBrowserProfile()
        this.track = {
            audio: new Audio()
        }


        this.track.audio.onplay = () => this.setPlayback({ state: "resume" })
        this.track.audio.onpause = () => this.setPlayback({ state: "pause" })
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
        navigator.mediaSession.setActionHandler("play", () => this.track.audio.play())
        navigator.mediaSession.setActionHandler("pause", () => this.track.audio.pause())
        navigator.mediaSession.setActionHandler("stop", () => {
            this.track.audio.pause()
            this.track.audio.currentTime = 0
        })
    }


    async setPlaybackState({ mediaId, state, positionMs }: {
        mediaId: string,
        state: "starting" | "playing" | "paused" | "stopped",
        positionMs: number
    }) {
        const res = await axios.post(`/api/playback/song/${mediaId}`, { positionMs, state })
        return res.data
    }

    async setPlayback({ state }: {
        state: "pause" | "resume" | "stop" | "next" | "prev"
    }) {
        switch (state) {
            case "pause":
                navigator.mediaSession.playbackState = "paused"
                if (this.track.metadata?.id)
                    await this.setPlaybackState({
                        mediaId: this.track.metadata?.id,
                        positionMs: Math.round(this.track.audio.currentTime * 1000),
                        state: "paused"
                    })
                break;

            case "resume":
                navigator.mediaSession.playbackState = "playing"
                if (this.track.metadata?.id)
                    await this.setPlaybackState({
                        mediaId: this.track.metadata?.id,
                        positionMs: this.track.audio.currentTime * 1000,
                        state: "playing"
                    })
                break;

            default:
                break;
        }
    }

    async play(track: SongMetadata) {
        await this.setPlaybackState({
            mediaId: track.id,
            positionMs: 0,
            state: "starting"
        })

        const transcodeDecision = await Transcode.getDecision(this, track.id)
        const transcodeParams = transcodeDecision.transcodeParams

        const srcAud = `/api/song/${track.id}/transcode-stream?transcodeParams=${transcodeParams}`
        this.track.audio.src = srcAud
        this.track.metadata = track
        this.updateMediaSession()
        await this.track.audio.play()
        await this.setPlaybackState({
            mediaId: track.id,
            positionMs: 0,
            state: "playing"
        })
    }
}