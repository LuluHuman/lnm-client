import { Track } from "@/lib/player/player.types";
import { EqIcon } from "../icons";
import Link from "next/link";

// Let this just be for display bcs display
// bcd let the parent handle yk
export default function SongItem({
    track, index, selected, playing,
    hideCover, hideIndex, displayIndex
    // displayOnly
}: {
    track: Track,
    index: number
    displayIndex?:number,
    selected?: boolean,
    playing?: boolean,

    // displayOnly?: boolean,
    hideCover?: boolean
    hideIndex?: boolean
}) {
    return <li
        role="option"
        aria-selected={selected}
        data-index={index}
        data-playing={playing || undefined}
        tabIndex={0}
        className="group group/item flex outline-none gap-2 rounded-md p-2 transition-colors select-none hover:bg-neutral-800/50 aria-selected:bg-neutral-800 aria-selected:ring-1 aria-selected:ring-neutral-600">
        {!hideIndex && <div
            role="row"
            className="group grid  items-center gap-4 rounded-md px-4 py-2">
            <div
                role="gridcell"
                className="relative flex min-w-4 justify-end text-neutral-400">
                <span className="group-hover:invisible ">{
                    playing ? <EqIcon /> : displayIndex || (index + 1)
                }</span>
                <button
                    aria-label="Play The One Who's Running the Show by Gooseworx"
                    className="invisible absolute inset-0 flex items-center justify-end text-white group-hover:visible">
                    <svg
                        viewBox="0 0 24 24"
                        className="size-4 shrink-0 fill-current">
                        <path
                            d="m7.05 3.606 13.49 7.788a.7.7 0 0 1 0 1.212L7.05 20.394A.7.7 0 0 1 6 19.788V4.212a.7.7 0 0 1 1.05-.606" />
                    </svg>
                </button>
            </div>
        </div>}
        {!hideCover && <img src={`/api/album/${track.album.id}/cover`} alt="Album Art" width={48} height={48} className="rounded" />}
        <div>
            <Link href={`/album/${track.album.id}`}>
                <h5 className="font-bold line-clamp-1 group-data-playing/item:text-[#accbfa]">{track.name}</h5>
            </Link>
            <h6 className="text-neutral-400 line-clamp-1 group-aria-selected:text-neutral-200">{track.artist.name}</h6>
        </div>
    </li>
}