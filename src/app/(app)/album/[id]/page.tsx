"use client"

import ArtistLink from "@/components/artist/ArtistLink";
import IfPageError from "@/components/pageErrors";
import { usePlayer, usePlayerState } from "@/components/player/PlayerProvider";
import SongList from "@/components/song/SongList";
import { mapSongsToTracks } from "@/lib/apiMapper/songMapper";
import { NavidromeAlbum } from "@/lib/apiTypes/album/type";
import { NavidromeSong } from "@/lib/apiTypes/song/type";
import msToHumanReadable from "@/lib/msToHumanReadable";
import { Track as TrackData } from "@/lib/player/player.types";
import axios from "axios"
import { useEffect, useState } from "react"

export default function Album({ params: paramsReq }: { params: Promise<{ id: string }> }) {
  const player = usePlayer()
  const playerState = usePlayerState()
  const [contextMenu, setContextMenu] = useState<React.JSX.Element | undefined>(undefined)

  const [id, setId] = useState<string>()
  const [statusError, setError] = useState<number>()

  const [albumInfo, setAlbumInfo] = useState<NavidromeAlbum>()
  const [albumSongs, setAlbumSongs] = useState<TrackData[]>()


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
        setAlbumSongs(mapSongsToTracks(albumSongs))
      })
      .catch((err) => {
        if (axios.isAxiosError(err)) {
          setError(err.status)
        } else {
          setError(500)
        }
      })
  }, [id])

  const playing = playerState?.track
  const playingIndex = playerState?.queue.context?.id === id! && playing?.provider === "context"
    ? playing.context_index
    : undefined

  const toHumanReadableDate = (date: string) => new Date(date).toLocaleDateString(undefined, { dateStyle: "long" })
  const recordedDate = albumInfo?.originalDate && toHumanReadableDate(albumInfo.originalDate)
  const releasedDate = albumInfo?.releaseDate && toHumanReadableDate(albumInfo.releaseDate)
  const isValidDate = (date: unknown) => typeof date == "string" && date !== "Invalid Date"
  return <IfPageError error={statusError} pageType="album">
    <div className="p-10 min-h-full"
    // style={{ background: `linear-gradient(180deg,${albumInfo?.dominantColor} 0%, color-mix(in srgb, ${albumInfo?.dominantColor} 20%, black) 50%, rgba(0, 0, 0, 0) 100%)` }}
    >
      {contextMenu}
      {playError && <p role="alert" className="mb-4 text-sm text-red-400">{playError}</p>}
      {
        albumInfo && albumSongs && <>
          <div className="flex pb-10 flex-col items-center text-center lg:flex-row lg:items-end lg:text-left">
            {/* `bg-neutral-800 size-64` bcs layout shifts yk? yaaa */}
            <img src={`/api/album/${id}/cover`} alt="Album Art" width={256} height={256} className="rounded-xl lg:mr-10 bg-neutral-800 size-64" />
            <div className="py-4">
              <h1 className="text-3xl py-2 font-bold line-clamp-2">{albumInfo.name}</h1>
              <ArtistLink artists={albumInfo.participants?.albumartist || []}>
                <p className="font-bold line-clamp-1">{albumInfo.albumArtist}</p>
              </ArtistLink>
              <p className="text-neutral-400">
                {[albumInfo.minOriginalYear || albumInfo.date, albumInfo.genres?.[0].name || albumInfo.genre].filter(a => a).join(" · ")}
              </p>
            </div>
          </div>
          <SongList
            tracks={albumSongs}
            setContextMenu={setContextMenu}
            onPlay={({ index }) => {
              if (player) player.playContext({ id: id!, type: "album", name: albumInfo?.name ?? "" }, albumSongs, index)
                .catch((err) => setPlayError(`Couldn't play "${albumSongs[index].name}": ${err instanceof Error ? err.message : String(err)}`))
            }}
            playingIndex={playingIndex}
            customIndex={(track) => track.track_number}
            hideCover
            decorate={discDecorator(albumSongs)}
          />
          <ul className="pt-2">
            {isValidDate(recordedDate) && <li>{recordedDate}</li>}
            {isValidDate(releasedDate) && releasedDate !== recordedDate && <li>Released on {releasedDate}</li>}
            <li>
              <span>{albumInfo.songCount} song{albumInfo.songCount && albumInfo.songCount > 1 ? "s" : ""}, </span>
              <span>{msToHumanReadable(albumInfo.duration * 1000)} duration</span>
            </li>
            {albumInfo.tags?.recordlabel && <li>℗ {albumInfo.tags?.recordlabel.join("\n")}</li>}
          </ul>
        </>
      }
    </div>
  </IfPageError>
}


/** Puts a disc header before the first track of each disc, when the album has several discs or disc subtitles. */
function discDecorator(tracks: TrackData[]) {
  const show = new Set(tracks.map((t) => t.disc_number)).size > 1 || tracks.some((t) => t.disc_subtitle)
  if (!show) return undefined
  return (track: TrackData, i: number) =>
    (i === 0 || tracks[i - 1].disc_number !== track.disc_number) && <DiscHeader track={track} first={i === 0} />
}

function DiscHeader({ track, first }: { track: TrackData, first: boolean }) {
  return <li role="presentation" className={`flex items-center gap-3 px-2 pb-2 text-sm font-bold text-neutral-400 select-none ${first ? "" : "pt-6"}`}>
    <svg viewBox="0 0 24 24" aria-hidden className="size-4 shrink-0 fill-none stroke-current stroke-2">
      <circle cx="12" cy="12" r="9" />
      <circle cx="12" cy="12" r="2" />
    </svg>
    <h3 className="line-clamp-1">
      {track.disc_subtitle
        ? <>{track.disc_subtitle} <span className="font-normal text-neutral-500">· Disc {track.disc_number}</span></>
        : <>Disc {track.disc_number}</>}
    </h3>
  </li>
}