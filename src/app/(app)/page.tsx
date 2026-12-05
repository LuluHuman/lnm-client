"use client"

import Player from "@/lib/player/player";
import { detectBrowserProfile } from "@/lib/transcode/browserProfile";
import { SongMetadata } from "@/lib/types";
import axios from "axios"
import { useEffect, useState } from "react"

// Goal: Add global playing state with server scrobble updates

export default function Home() {
  const [track, setTrack] = useState<SongMetadata>()

  useEffect(() => {
    const testTrackId = "3E3WV6LtuFCVhN2cORrDWx"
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


function Track({ track }: { track: SongMetadata }) {
  const [player, setPlayer] = useState<Player>()
  const [selected, setSelected] = useState(false)
  // const [playing, setPlaying] = useState(false)

  useEffect(() => {
    setPlayer(new Player())
  }, [])

  // useEffect(() => {
  // }, [player])

  return <div
    role="option"
    aria-selected={selected}
    tabIndex={0}
    onFocus={() => setSelected(true)}
    onBlur={() => setSelected(false)}
    onDoubleClick={() => player?.play(track)}
    className="group flex outline-none gap-2 rounded-md p-2 transition-colors hover:bg-neutral-800/50 aria-selected:bg-neutral-800 aria-selected:ring-1 aria-selected:ring-neutral-600"
  >
    <img src={`/api/album/${track.albumId}/cover`} alt="Album Art" width={48} height={48} className="rounded" />
    <div>
      <h5 className="font-bold line-clamp-1">{track.title}</h5>
      <h6 className="text-neutral-400 line-clamp-1 group-aria-selected:text-neutral-200">{track.artist}</h6>
    </div>
  </div>
}