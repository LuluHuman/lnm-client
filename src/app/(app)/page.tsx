"use client"

import Player from "@/lib/player/player";
import { SongMetadata } from "@/lib/types";
import axios from "axios"
import { useEffect, useState } from "react"

// Goal: Add global playing state with server scrobble updates

export default function Home() {
  const [track1, setTrack1] = useState<SongMetadata>()
  const [track2, setTrack2] = useState<SongMetadata>()
  const [player, setPlayer] = useState<Player>()

  useEffect(() => {
    setPlayer(new Player())

    const testTrackId1 = "7lnxtUr2hTJ5DwkJOoVGeU"
    axios
      .get(`/api/song/${testTrackId1}`)
      .then((res) => {
        const title = res.data.title
        const artist = res.data.artist
        const album = res.data.album
        const albumId = res.data.albumId

        setTrack1({ title, artist, album, albumId, id: testTrackId1 })
      })


    const testTrackId2 = "0TpHm5H9h3dncsj3ZUMjsc"
    axios
      .get(`/api/song/${testTrackId2}`)
      .then((res) => {
        const title = res.data.title
        const artist = res.data.artist
        const album = res.data.album
        const albumId = res.data.albumId

        setTrack2({ title, artist, album, albumId, id: testTrackId2 })
      })
  }, [])

  return <div className="p-10">
    {player &&
      <>
        {track1 && <Track track={track1} player={player} />}
        {track2 && <Track track={track2} player={player} />}
      </>
    }

  </div>
}


function Track({ track, player }: { track: SongMetadata, player: Player }) {
  const [selected, setSelected] = useState(false)
  return <div
    role="option"
    aria-selected={selected}
    tabIndex={0}
    onFocus={() => setSelected(true)}
    onBlur={() => setSelected(false)}
    onDoubleClick={() => player.play(track)}
    className="group flex outline-none gap-2 rounded-md p-2 transition-colors hover:bg-neutral-800/50 aria-selected:bg-neutral-800 aria-selected:ring-1 aria-selected:ring-neutral-600 select-none"
  >
    <img src={`/api/album/${track.albumId}/cover`} alt="Album Art" width={48} height={48} className="rounded" />
    <div>
      <h5 className="font-bold line-clamp-1">{track.title}</h5>
      <h6 className="text-neutral-400 line-clamp-1 group-aria-selected:text-neutral-200">{track.artist}</h6>
    </div>
  </div>
}