"use client"

import { usePlayer, usePlayerState } from "@/components/player/PlayerProvider";
import SongList from "@/components/song/SongList";
import { mapSongToTrack } from "@/lib/apiMapper/songMapper";
import { NavidromeSong } from "@/lib/apiTypes/song/type";
import { Track as TrackData } from "@/lib/player/player.types";
import axios from "axios"
import { useEffect, useState } from "react"

export default function Home() {
  const [contextMenu, setContextMenu] = useState<React.JSX.Element | undefined>(undefined)
  const player = usePlayer()
  const playerState = usePlayerState()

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

  const tracks = track1 && track2 ? [track1, track2] : undefined
  const contextId = "noidbroimjusttweaking"
  // Highlight only when the current track came from this list (not from the user queue or another context).
  const playing = playerState?.track
  const playingIndex = playerState?.queue.context?.id === contextId && playing?.provider === "context"
    ? playing.context_index
    : undefined
  return <>
    {contextMenu}
    {tracks && player && <div className="p-10">
      {playError && <p role="alert" className="mb-4 text-sm text-red-400">{playError}</p>}
      <SongList
        tracks={tracks}
        setContextMenu={setContextMenu}
        onPlay={({ index }) => {
          player.playContext({ id: contextId, type: "playlist", name: "TestList" }, tracks, index)
            .catch((err) => setPlayError(`Couldn't play "${tracks[index].name}": ${err instanceof Error ? err.message : String(err)}`))
        }}
        playingIndex={playingIndex}
      />
    </div>}
  </>
}