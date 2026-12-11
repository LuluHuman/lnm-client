// src/components/player/PlayerProvider.tsx
"use client";

import Player, { SquishedPlayer } from "@/lib/player/player";
import { PositionCursor } from "@/lib/player/player.types";
import { createContext, use, useContext, useEffect, useRef, useState } from "react";
import Marquee from "../Marquee";
import { PauseButton, PlayButton } from "../icons";
import Link from "next/link";

// `undefined` = no provider above us; `null` = provider exists but the Player
// hasn't been created yet (server render / before hydration).
const PlayerContext = createContext<Player | null | undefined>(undefined);

export function PlayerProvider({ children }: { children: React.ReactNode }) {
    const [player, setPlayer] = useState<Player | null>(null);
    const [playerMeta, setPlayerMeta] = useState<SquishedPlayer | null>(null);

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
    return <PlayerContext value={player}>
        <div className="flex h-screen w-screen">
            <main className="flex-1 w-full h-full overflow-y-scroll">
                {children}
            </main>
            {playerMeta && playerMeta.track &&
                <aside className="h-full max-w-72 w-full flex flex-col p-3 bg-[#121212] gap-3">
                    <img
                        className="w-full h-auto aspect-square rounded-xl"
                        src={`/api/album/${playerMeta.track?.album.id}/cover?imageHash=${playerMeta.track?.album.cover?.image_hash}&size=256`}
                        width={256}
                        height={256}
                        alt="Album Cover"
                    />
                    <div className="px-2 py-4 bg-[#1F1F1F] rounded-xl items-center flex flex-col gap-0.5">
                        <div className="flex flex-col items-center w-full">
                            <Marquee title={playerMeta.track?.name}>
                                <h2 className="font-bold">
                                    {playerMeta.track?.name}
                                </h2>
                            </Marquee>

                            <Link href={`/artist/${playerMeta.track?.artist.id}`} className="w-full">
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
                        <button
                            onClick={() => playerMeta.playback?.playing ? player?.pause() : player?.play()}
                            className="size-8 p-2 bg-white rounded-full"
                        >
                            {playerMeta.playback?.playing ? <PauseButton /> : <PlayButton />}
                        </button>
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