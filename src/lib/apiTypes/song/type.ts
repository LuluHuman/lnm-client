import { Genre, ISODate, Participant, Role } from "../type";
export type ExplicitStatus = "" | "e" | "c";
export interface NavidromeSong {
    // Annotations (omitempty)
    playCount?: number;
    playDate?: ISODate;
    rating?: number;
    ratedAt?: ISODate;
    starred?: boolean;
    starredAt?: ISODate;
    averageRating?: number;

    bookmarkPosition: number; // always present

    // ItemImage (omitempty)
    imageHash?: string;
    imageAbsent?: boolean;
    thumbHash?: string;
    dominantColor?: string;
    imageWidth?: number;
    imageHeight?: number;

    id: string;
    libraryId: number;
    libraryPath: string;
    libraryName: string;
    folderId: string;
    path: string;
    title: string;
    album: string;
    artistId: string;       // deprecated, use participants
    artist: string;
    albumArtistId: string;  // deprecated, use participants
    albumArtist: string;
    albumId: string;
    hasCoverArt: boolean;
    trackNumber: number;
    discNumber: number;
    discSubtitle?: string;
    year: number;
    date?: string;
    originalYear: number;
    originalDate?: string;
    releaseYear: number;
    releaseDate?: string;
    size: number;           // bytes
    suffix: string;
    duration: number;       // seconds
    bitRate: number;
    sampleRate: number;
    bitDepth?: number;
    channels: number;
    codec: string;
    genre: string;
    genres?: Genre[];
    sortTitle?: string;
    sortAlbumName?: string;
    sortArtistName?: string;
    sortAlbumArtistName?: string;
    orderTitle?: string;
    orderAlbumName: string;
    orderArtistName: string;
    orderAlbumArtistName: string;
    compilation: boolean;
    comment?: string;
    lyrics: string;         // JSON-encoded string of the lyrics list, not an array. "[]" when none
    bpm?: number;
    explicitStatus: ExplicitStatus;
    catalogNum?: string;
    mbzRecordingID?: string; // note the capital "ID" here, unlike the other mbz fields
    mbzReleaseTrackId?: string;
    mbzAlbumId?: string;
    mbzReleaseGroupId?: string;
    mbzArtistId?: string;
    mbzAlbumArtistId?: string;
    mbzAlbumType?: string;
    mbzAlbumComment?: string;
    rgAlbumGain: number | null;
    rgAlbumPeak: number | null;
    rgTrackGain: number | null;
    rgTrackPeak: number | null;

    tags?: Record<string, string[]>;
    participants: Partial<Record<Role, Participant[]>> | null;

    missing: boolean;
    birthTime: ISODate;
    createdAt: ISODate;
    updatedAt: ISODate;
    addedAt?: ISODate;      // omitzero
}

export type NavidromeSongList = NavidromeSong[];