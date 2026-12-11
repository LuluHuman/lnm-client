import { Track } from "@/lib/player/player.types";

// Let this just be for display bcs display yy
export default function SongItem({ track, index, selected }: { track: Track, index: number, selected?: boolean }) {
    return <li
        role="option"
        aria-selected={selected}
        data-index={index}
        tabIndex={0}
        className="group flex outline-none gap-2 rounded-md p-2 transition-colors hover:bg-neutral-800/50 aria-selected:bg-neutral-800 aria-selected:ring-1 aria-selected:ring-neutral-600 select-none">

        <img src={`/api/album/${track.album.id}/cover`} alt="Album Art" width={48} height={48} className="rounded" />
        <div>
            <h5 className="font-bold line-clamp-1">{track.name}</h5>
            <h6 className="text-neutral-400 line-clamp-1 group-aria-selected:text-neutral-200">{track.artist.name}</h6>
        </div>
    </li>
}