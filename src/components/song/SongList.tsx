import { Track } from "@/lib/player/player.types"
import { Dispatch, Fragment, SetStateAction, SyntheticEvent, useState } from "react"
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

export default function SongList({
    tracks, onPlay, setContextMenu, playingIndex,
    hideCover, customIndex, decorate
}: {
    tracks: Track[],
    onPlay: (trackInTheList: { track: Track, index: number }) => void
    /** Index in `tracks` of the track that is playing, if it is in this list. */
    playingIndex?: number
    setContextMenu: Dispatch<SetStateAction<React.JSX.Element | undefined>>
    customIndex?: (track: Track) => number

    hideCover?: boolean
    /** Render something before a track. It should be an `<li>` without `data-index`, so the list ignores it. */
    decorate?: (track: Track, index: number, tracks: Track[]) => React.ReactNode
}) {
    const [selectedTrack, setSelectedTrack] = useState<number | null>(null)
    const play = (e: SyntheticEvent<HTMLElement>) => {
        const track = getTrackFromEvent(e, tracks)
        if (track) onPlay(track)
    }
    return <ul
        onFocus={(e) => {
            const track = getTrackFromEvent(e, tracks)
            setSelectedTrack(track?.index ?? null)
        }}
        onBlur={() => setSelectedTrack(null)}

        onDoubleClick={play}
        onKeyDown={(e) => {
            if (e.key === "Enter") {
                e.preventDefault() // Maybe dont use space, its pause-play |  stop Space from scrolling the page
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
        {tracks.map((track, i) => <Fragment key={`${i}-${track.id}`}>
            {decorate?.(track, i, tracks)}
            <SongItem
                track={track}
                index={i}
                displayIndex={customIndex ? customIndex(track) : undefined}
                selected={selectedTrack === i}
                playing={playingIndex === i}
                hideCover={hideCover}
            />
        </Fragment>)}
    </ul >
}
