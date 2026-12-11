import { Track } from "@/lib/player/player.types"
import { Dispatch, SetStateAction, SyntheticEvent, useState } from "react"
import SongItem from "./SongItem"
import SongContextMenu from "./SongContextMenu";

// I want to seperate the song item from the song list
// This is because i want the list to have one event listenr rather then all tracks having one lstener

function getTrackFromEvent(event: SyntheticEvent<HTMLElement>, tracks: Track[]) {
    const item = (event.target as HTMLElement).closest<HTMLElement>("[data-index]");
    if (!item || !event.currentTarget.contains(item)) return null;
    const index = Number(item.dataset.index);
    return { index, track: tracks[index], item };
}

export default function SongList({ tracks, onPlay, setContextMenu }: {
    tracks: Track[],
    onPlay: (trackInTheList: { track: Track, index: number }) => void
    setContextMenu: Dispatch<SetStateAction<React.JSX.Element | undefined>>
}) {
    const [selectedTrack, setSelectedTrack] = useState<number | null>(null)
    const play = (e: SyntheticEvent<HTMLElement>) => {
        const track = getTrackFromEvent(e, tracks)
        if (track) onPlay(track)
        console.log(track);
    }
    return <ul
        onFocus={(e) => {
            const track = getTrackFromEvent(e, tracks)
            setSelectedTrack(track?.index ?? null)
        }}
        onBlur={() => setSelectedTrack(null)}

        onDoubleClick={play}
        onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
                e.preventDefault() // stop Space from scrolling the page
                play(e)
            }
        }}

        onContextMenu={(e) => {
            const hit = getTrackFromEvent(e, tracks)
            if (!hit) return // not on a song: keep the native menu
            e.preventDefault()

            // Keyboard-opened menus (ContextMenu key / Shift+F10) report 0,0: anchor under the item instead.
            let x = e.clientX
            let y = e.clientY
            if (x === 0 && y === 0) {
                const rect = hit.item.getBoundingClientRect()
                x = rect.left
                y = rect.bottom
            }

            hit.item.focus()
            setContextMenu(<SongContextMenu
                key={Date.now()}
                track={hit.track}
                x={x}
                y={y}
                returnFocusTo={hit.item}
                onClose={() => setContextMenu(undefined)}
            />)
        }}
    >
        {tracks.map((track, i) => <SongItem key={`${i}-${track.id}`} track={track} index={i} selected={selectedTrack === i} />)}
    </ul >
}