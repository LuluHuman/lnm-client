"use client"

import { detectBrowserProfile } from "@/lib/transcode/browserProfile";
import axios from "axios"
import { useEffect, useState } from "react"

// Goal: Add global playing state with server scrobble updates

export default function Home() {
  const [track, setTrack] = useState<{
    title: string;
    artist: string,
    album: string,
    albumId: string,
    id: string
  }>()

  useEffect(() => {
    const testTrackId = "7mC3X6UqPFTphZTEFVCB7z"
    axios
      .get(`/api/song/${testTrackId}`)
      .then((res) => {
        const title = res.data.title
        const artist = res.data.artist
        const album = res.data.album
        const albumId = res.data.albumId

        setTrack({ title, artist, album, albumId, id: testTrackId })
      })
  }, [])

  return <div className="p-10">

    {track && <Track track={track} />}

  </div>
}


function Track({ track }: {
  track: {
    title: string;
    artist: string,
    album: string,
    albumId: string,
    id: string
  }
}) {
  const [selected, setSelected] = useState(false)
  const [playing, setPlaying] = useState(false)


  async function play() {
    const browserProfile = detectBrowserProfile()
    const reqTD = await axios.post(
      `/api/song/${track.id}/transcode-decision`,
      JSON.stringify(browserProfile),
      { headers: { 'Content-Type': 'application/json' }, }
    )

    const res = reqTD.data["subsonic-response"]
    if (res.status !== "ok") return alert("can't play")
    const transcodeParams = res.transcodeDecision.transcodeParams

    const srcAud = `/api/song/${track.id}/transcode-stream?transcodeParams=` + transcodeParams
    const audio = new Audio(srcAud)
    await audio.play()
    setMediaSession(audio)
  }

  function setMediaSession(audio: HTMLAudioElement) {
    if (!("mediaSession" in navigator)) return

    const cover = `/api/album/${track.albumId}/cover`
    navigator.mediaSession.metadata = new MediaMetadata({
      title: track.title,
      artist: track.artist,
      album: track.album,
      artwork: [
        { src: `${cover}?size=96`, sizes: "96x96" },
        { src: `${cover}?size=256`, sizes: "256x256" },
        { src: `${cover}?size=512`, sizes: "512x512" },
      ],
    })

    navigator.mediaSession.setActionHandler("play", () => audio.play())
    navigator.mediaSession.setActionHandler("pause", () => audio.pause())
    navigator.mediaSession.setActionHandler("stop", () => {
      audio.pause()
      audio.currentTime = 0
    })
    audio.onplay = () => { navigator.mediaSession.playbackState = "playing" }
    audio.onpause = () => { navigator.mediaSession.playbackState = "paused" }
  }
  return <div
    role="option"
    aria-selected={selected}
    tabIndex={0}
    onFocus={() => setSelected(true)}
    onBlur={() => setSelected(false)}
    onDoubleClick={() => play()}
    className="group flex outline-none gap-2 rounded-md p-2 transition-colors hover:bg-neutral-800/50 aria-selected:bg-neutral-800 aria-selected:ring-1 aria-selected:ring-neutral-600"
  >
    <img src={`/api/album/${track.albumId}/cover`} alt="Album Art" width={48} height={48} className="rounded" />
    <div>
      <h5 className="font-bold line-clamp-1">{track.title}</h5>
      <h6 className="text-neutral-400 line-clamp-1 group-aria-selected:text-neutral-200">{track.artist}</h6>
    </div>
  </div>
}