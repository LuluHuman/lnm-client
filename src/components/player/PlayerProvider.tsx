// src/components/player/PlayerProvider.tsx
"use client";

import Player, { SquishedPlayer } from "@/lib/player/player";
import { createContext, use, useEffect, useState } from "react";

// `undefined` = no provider above us; `null` = provider exists but the Player
// hasn't been created yet (server render / before hydration).
const PlayerContext = createContext<Player | null | undefined>(undefined);

export function PlayerProvider({ children }: { children: React.ReactNode }) {
    const [player, setPlayer] = useState<Player | null>(null);
    const [playerMeta, setPlayerMeta] = useState<SquishedPlayer | null>(null);

    useEffect(() => setPlayer(new Player()), []);
    useEffect(() => {
        if (!player) return
        player.subscribe((player) => {
            setPlayerMeta(player)
        })
    }, [player]);
    return <PlayerContext value={player}>
        <div className="flex h-screen w-screen">
            <main className="flex-1 w-full h-full">
                {children}
            </main>
            {playerMeta &&
                <aside className="h-full max-w-64 w-full flex flex-col">
                    <h2>
                        {playerMeta.track?.name}
                    </h2>

                    <h3>
                        {playerMeta.track?.artist.name}
                    </h3>


                    <button onClick={() => playerMeta.playback?.playing ? player?.pause() : player?.play()}>
                        {playerMeta.playback?.playing ? "playing" : "paused"}
                    </button>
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
