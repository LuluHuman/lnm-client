"use client"

import axios from "axios"
import { useEffect, useState } from "react"

// Goal: Load and play 1kz3QdIrfQz7Uealid2kGN

export default function Home() {
  const [track, setTrack] = useState<{
    title: string;
    artist: string,
    albumId: string,
  }>()
  const [selected, setSelected] = useState(false)

  useEffect(() => {
    const testTrackId = "1kz3QdIrfQz7Uealid2kGN"
    axios
      .get(`/api/song/${testTrackId}`)
      .then((res) => {
        const title = res.data.title
        const artist = res.data.artist
        const albumId = res.data.albumId

        setTrack({ title, artist, albumId })
      })
  }, [])

  return <div className="p-10">

    {
      track &&
      <div
        role="option"
        aria-selected={selected}
        tabIndex={0}
        onFocus={() => setSelected(true)}
        onBlur={() => setSelected(false)}
        className="group flex outline-none gap-2 rounded-md p-2 transition-colors hover:bg-neutral-800/50 aria-selected:bg-neutral-800 aria-selected:ring-1 aria-selected:ring-neutral-600"
      >
        <img src={`/api/album/${track.albumId}/cover`} alt="Album Art" width={48} height={48} className="rounded" />
        <div>
          <h5 className="font-bold line-clamp-1">{track.title}</h5>
          <h6 className="text-neutral-400 line-clamp-1 group-aria-selected:text-neutral-200">{track.artist}</h6>
        </div>
      </div>
    }

  </div>
}
