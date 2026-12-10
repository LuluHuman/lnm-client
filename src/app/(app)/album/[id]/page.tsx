"use client"

import IfPageError from "@/components/pageErrors";
import { usePlayer } from "@/components/player/PlayerProvider";
import { mapSongToQueueTrack } from "@/lib/apiMapper/songMapper";
import { NavidromeAlbum } from "@/lib/apiTypes/album/type";
import { NavidromeSong } from "@/lib/apiTypes/song/type";
import Player from "@/lib/player/player";
import { QueueTrack } from "@/lib/player/player.types";
import { SongMetadata } from "@/lib/types";
import axios from "axios"
import { useEffect, useState } from "react"

export default function Album({ params: paramsReq }: { params: Promise<{ id: string }> }) {
  const player = usePlayer()

  const [id, setId] = useState<string>()
  const [statusError, setError] = useState<number>()

  const [albumInfo, setAlbumInfo] = useState<NavidromeAlbum>()
  const [albumSongs, setAlbumSongs] = useState<QueueTrack[]>()


  const [playError, setPlayError] = useState<string>()

  useEffect(() => { paramsReq.then((params) => setId(params.id)) }, [])
  useEffect(() => {
    if (!id) return
    axios
      .get(`/api/album/${id}`)
      .then((res) => {
        const album = res.data as NavidromeAlbum
        setAlbumInfo(album)
      })
      .catch((err) => {
        if (axios.isAxiosError(err)) {
          setError(err.status)
        } else {
          setError(500)
        }
      })


    axios
      .get(`/api/album/${id}/songs`)
      .then((res) => {
        const albumSongs = res.data as NavidromeSong[]
        setAlbumSongs(albumSongs.map((songs) => mapSongToQueueTrack(songs, "context")))
      })
      .catch((err) => {
        if (axios.isAxiosError(err)) {
          setError(err.status)
        } else {
          setError(500)
        }
      })
  }, [id])

  return <IfPageError error={statusError} pageType="album">
    <div className="p-10">
      {playError && <p role="alert" className="mb-4 text-sm text-red-400">{playError}</p>}
      {
        albumInfo && <>
          <div className="flex">
            <img src={`/api/album/${id}/cover?size=256`} alt="Album Art" width={256} height={256} className="rounded" />
            <div>
              <h1>{albumInfo.name}</h1>
              <p>{albumInfo.albumArtist}</p>
            </div>
          </div>
        </>
      }
      {albumSongs && player &&
        albumSongs.map((song, i) => {
          return <Track
            key={i + song.id}
            track={song}
            player={player}
            onError={setPlayError}
            hideCover
          />

        })
      }

    </div>
  </IfPageError>
}


function Track({ track, player, onError, hideCover }: {
  track: QueueTrack,
  player: Player,
  hideCover?: boolean,
  onError: (message?: string) => void
}) {
  const [selected, setSelected] = useState(false)
  return <div
    role="option"
    aria-selected={selected}
    tabIndex={0}
    onFocus={() => setSelected(true)}
    onBlur={() => setSelected(false)}
    onDoubleClick={() => {
      onError(undefined)
      player.play(track).catch((err) => onError(`Couldn't play "${track.name}": ${err instanceof Error ? err.message : String(err)}`))
    }}
    className="group flex outline-none gap-2 rounded-md p-2 transition-colors hover:bg-neutral-800/50 aria-selected:bg-neutral-800 aria-selected:ring-1 aria-selected:ring-neutral-600 select-none"
  >
    {!hideCover && <img src={`/api/album/${track.album.id}/cover`} alt="Album Art" width={48} height={48} className="rounded" />}
    <div>
      <h5 className="font-bold line-clamp-1">{track.name}</h5>
      <h6 className="text-neutral-400 line-clamp-1 group-aria-selected:text-neutral-200">{track.artist.name}</h6>
    </div>
  </div>
}