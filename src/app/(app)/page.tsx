"use client"

import { usePlayer } from "@/components/player/PlayerProvider";
import { mapSongToTrack } from "@/lib/apiMapper/songMapper";
import { NavidromeSong } from "@/lib/apiTypes/song/type";
import Player from "@/lib/player/player";
import { Track as TrackData } from "@/lib/player/player.types";
import axios from "axios"
import { useEffect, useState } from "react"

export default function Home() {
  const player = usePlayer()

  const [track1, setTrack1] = useState<TrackData>()
  const [track2, setTrack2] = useState<TrackData>()
  const [playError, setPlayError] = useState<string>()

  useEffect(() => {
    const testTrackId1 = "7lnxtUr2hTJ5DwkJOoVGeU"
    axios
      .get(`/api/song/${testTrackId1}`)
      .then((res) => {
        setTrack1(mapSongToTrack(res.data as NavidromeSong))
      })


    const testTrackId2 = "0TpHm5H9h3dncsj3ZUMjsc"
    axios
      .get(`/api/song/${testTrackId2}`)
      .then((res) => {
        setTrack2(mapSongToTrack(res.data as NavidromeSong))
      })
  }, [])

  return <div className="p-10">
    {playError && <p role="alert" className="mb-4 text-sm text-red-400">{playError}</p>}
    {player &&
      <>
        {track1 && <Track track={track1} player={player} onError={setPlayError} />}
        {track2 && <Track track={track2} player={player} onError={setPlayError} />}
      </>
    }

  </div>
}


function Track({ track, player, onError }: { track: TrackData, player: Player, onError: (message?: string) => void }) {
  const [selected, setSelected] = useState(false)
  return <div
    role="option"
    aria-selected={selected}
    tabIndex={0}
    onFocus={() => setSelected(true)}
    onBlur={() => setSelected(false)}
    onDoubleClick={() => {
      onError(undefined)
      player.playContext({ id: track.id, type: "song", name: track.name }, [track]).catch((err) => onError(`Couldn't play "${track.name}": ${err instanceof Error ? err.message : String(err)}`))
    }}
    className="group flex outline-none gap-2 rounded-md p-2 transition-colors hover:bg-neutral-800/50 aria-selected:bg-neutral-800 aria-selected:ring-1 aria-selected:ring-neutral-600 select-none"
  >
    <img src={`/api/album/${track.album.id}/cover`} alt="Album Art" width={48} height={48} className="rounded" />
    <div>
      <h5 className="font-bold line-clamp-1">{track.name}</h5>
      <h6 className="text-neutral-400 line-clamp-1 group-aria-selected:text-neutral-200">{track.artist.name}</h6>
    </div>
  </div>
}