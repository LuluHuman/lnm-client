"use client"

import { ArtistRef } from "@/lib/artists";
import Link from "next/link";
import { ReactNode, useState } from "react";
import ArtistsMenu from "./ArtistsMenu";

/**
 * One artist: a plain link to their page.
 * Several: a button that opens a menu of all of them.
 */
export default function ArtistLink({ artists, className, children }: {
    artists: ArtistRef[],
    className?: string,
    /** Defaults to the artist names, comma separated. */
    children?: ReactNode,
}) {
    const [anchor, setAnchor] = useState<HTMLElement | null>(null)
    const label = children ?? artists.map(a => a.name).join(", ")

    if (artists.length === 0) return <span className={className}>{label}</span>
    if (artists.length === 1) return <Link href={`/artist/${artists[0].id}`} className={className}>{label}</Link>

    return <>
        <button
            type="button"
            aria-haspopup="menu"
            aria-expanded={!!anchor}
            onClick={(e) => {
                const target = e.currentTarget
                setAnchor(open => open ? null : target)
            }}
            onContextMenu={(e) => {
                e.preventDefault()
                const target = e.currentTarget
                setAnchor(open => open ? null : target)
            }}
            className={`cursor-pointer text-left ${className ?? ""}`}
        >
            {label}
        </button>
        {anchor && <ArtistsMenu
            artists={artists}
            anchor={anchor}
            placement="below"
            onClose={() => setAnchor(null)}
        />}
    </>
}
