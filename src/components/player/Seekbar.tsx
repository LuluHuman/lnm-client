import { PositionCursor } from "@/lib/player/player.types";
import { useEffect, useRef, useState } from "react";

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