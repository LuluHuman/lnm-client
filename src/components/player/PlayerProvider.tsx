// src/components/player/PlayerProvider.tsx
"use client";

import Player, { SquishedPlayer } from "@/lib/player/player";
import { PositionCursor } from "@/lib/player/player.types";
import { createContext, use, useEffect, useRef, useState } from "react";
import Marquee from "../Marquee";
import { NextButton, PauseButton, PlayButton, PrevButton } from "../icons";
import Link from "next/link";
import React from "react";
import TtmlLyrics from "@/lib/player/lyric-renderer/TtmlLyrics";
import axios from "axios";
import { ParsedLyrics } from "@/lib/player/lyric-renderer/parseTtml";
import { parseLyricsSource } from "@/lib/player/lyric-renderer/parseSubsonic";

// `undefined` = no provider above us; `null` = provider exists but the Player
// hasn't been created yet (server render / before hydration).
const PlayerContext = createContext<Player | null | undefined>(undefined);

export function PlayerProvider({ children }: { children: React.ReactNode }) {
    const [player, setPlayer] = useState<Player | null>(null);
    const [playerMeta, setPlayerMeta] = useState<SquishedPlayer | null>(null);
    const [trackLyrics, setTrackLyrics] = useState<ParsedLyrics | null>(null);

    useEffect(() => {
        const p = new Player()
        setPlayer(p)
        return () => p.destroy()
    }, []);
    useEffect(() => {
        if (!player) return
        const id = player.subscribe(setPlayerMeta)
        return () => player.unsubscribe(id)
    }, [player]);


    useEffect(() => {
        if (!playerMeta || !playerMeta.track) return
        const id = playerMeta.track.id
        axios
            .get(`/api/song/${id}/lyrics`)
            .then((lyricsReq) => {
                setTrackLyrics(parseLyricsSource(lyricsReq.data))
            })
    }, [playerMeta]);
    return <PlayerContext value={player}>
        <div className="flex flex-1 min-h-0 w-full overflow-hidden">
            <main className="flex-1 w-full h-full overflow-y-scroll">
                {children}
            </main>
            {playerMeta && playerMeta.track &&
                <aside className="h-full max-w-72 w-full flex flex-col p-3 bg-[#121212] gap-3 overflow-scroll">
                    <img
                        className="w-full h-auto aspect-square rounded-xl"
                        src={`/api/album/${playerMeta.track?.album.id}/cover?imageHash=${playerMeta.track?.album.cover?.image_hash}&size=264`}
                        width={264}
                        height={264}
                        alt="Album Cover"
                    />
                    <div className="px-2 py-4 bg-[#1F1F1F] rounded-xl items-center flex flex-col gap-0.5">
                        <div className="flex flex-col items-center w-full">
                            <Link href={`/album/${playerMeta.track?.album.id}`} className="max-w-full">
                                <Marquee title={playerMeta.track?.name}>
                                    <h2 className="font-bold">
                                        {playerMeta.track?.name}
                                    </h2>
                                </Marquee>
                            </Link>

                            <Link href={`/artist/${playerMeta.track?.artist.id}`} className="max-w-full">
                                <Marquee title={playerMeta.track?.artist.name}>
                                    <h3 className="text-neutral-400">
                                        {playerMeta.track?.artist.name}
                                    </h3>
                                </Marquee>
                            </Link>
                        </div>

                        <Seekbar
                            cursor={playerMeta.playback.position_cursor}
                            duration={playerMeta.track?.duration ? playerMeta.track?.duration * 1000 : undefined}
                            onSeek={(pos) => player?.seekTo(pos)}
                        />
                        <div className="flex gap-3 w-full justify-center">
                            <button onClick={() => player?.prev()}><PrevButton></PrevButton></button>

                            <button onClick={() => playerMeta.playback?.playing ? player?.pause() : player?.play()}
                                className="p-2 size-8 bg-white rounded-full">
                                {playerMeta.playback?.playing ? <PauseButton /> : <PlayButton />}
                            </button>

                            <button onClick={() => player?.next()}><NextButton></NextButton></button>
                        </div>
                    </div>
                    <div className="py-4 bg-[#1F1F1F] rounded-xl h-66 shrink-0 overflow-hidden">
                        <h2 className="w-full text-center font-bold ">Lyrics</h2>
                        {/* <details open> */}
                        {trackLyrics &&
                            <TtmlLyrics
                                lyrics={trackLyrics}
                                loading={false}
                                error={undefined}
                                getCurrentTime={() => playerMeta.playback.position_cursor.from ? Date.now() - playerMeta.playback.position_cursor.from : playerMeta.playback.position_cursor.at || 0}
                                playing={playerMeta.playback.playing}
                                showTranslation={false}
                                onSeek={(ms) => player?.seekTo(ms)}
                            />}
                        {/* </details> */}
                    </div>
                    <div className="px-2 py-4 bg-[#1F1F1F] rounded-xl">
                        <h2 className="w-full text-center font-bold">Queue</h2>
                        {/* <details open> */}
                        <ul className="max-h-66 overflow-scroll">
                            {
                                playerMeta.queue.next_tracks.length > 0
                                    ? playerMeta.queue.next_tracks.map((track) =>
                                        <li
                                            id={["track", track.provider, track.uid].join("-")}
                                            key={track.uid}
                                            className="group flex outline-none gap-2 rounded-md p-2 transition-colors hover:bg-neutral-800/50 aria-selected:bg-neutral-800 aria-selected:ring-1 aria-selected:ring-neutral-600 select-none"
                                        >
                                            <img src={`/api/album/${track.album.id}/cover`} alt="Album Art" width={42} height={32} className="rounded" />
                                            <div>
                                                <h5 className="font-bold line-clamp-1 text-sm">{track.name}</h5>
                                                <h6 className="text-neutral-400 line-clamp-1 group-aria-selected:text-neutral-200 text-sm">{track.artist.name}</h6>
                                            </div>
                                        </li>)
                                    : <li>
                                        <h5 className="font-bold text-center">Your queue is empty</h5>
                                    </li>
                            }
                        </ul>
                        {/* </details> */}
                    </div>
                </aside>
            }
        </div>
    </PlayerContext >;
}

export function usePlayer(): Player | null {
    const p = use(PlayerContext);
    if (p === undefined) throw new Error("usePlayer must be used inside PlayerProvider");
    return p;
}

function msToHumanReadable(ms: number) {
    const totalSeconds = Math.floor(Math.max(0, ms) / 1000);
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;

    const pad = (n: number) => n.toString().padStart(2, "0");

    return hours > 0
        ? `${hours}:${pad(minutes)}:${pad(seconds)}`
        : `${minutes}:${pad(seconds)}`;
}

export function Seekbar({
    cursor,
    duration = 0,
    onSeek,
}: {
    cursor?: PositionCursor
    duration?: number
    onSeek?: (pos: number) => void
}) {
    const [value, setValue] = useState(0)
    const dragging = useRef(false)

    useEffect(() => {
        if (cursor?.at != null) {
            if (!dragging.current) setValue(cursor.at)
            return
        }
        if (cursor?.from == null) {
            setValue(0)
            return
        }
        const from = cursor.from
        const tick = () => {
            if (!dragging.current) setValue(Date.now() - from) // ms — match duration's unit
        }
        tick()
        const id = setInterval(tick, 250)
        return () => clearInterval(id)
    }, [cursor])

    return <div className="flex justify-center gap-1">
        <span className="text-sm">{msToHumanReadable(Math.min(value, duration || 0))}</span>
        <input
            className="flex-1 w-full"
            type="range"
            min={0}
            max={duration || 0}
            step={1}
            value={Math.min(value, duration || 0)}
            onPointerDown={() => (dragging.current = true)}
            onChange={(e) => setValue(Number(e.target.value))}
            onPointerUp={(e) => {
                dragging.current = false
                onSeek?.(Number((e.target as HTMLInputElement).value))
            }}
            onKeyUp={(e) => onSeek?.(Number((e.target as HTMLInputElement).value))}
        />
        <span className="text-sm">{msToHumanReadable(duration)}</span>
    </div>
}