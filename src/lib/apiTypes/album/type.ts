import { Genre, ISODate, Participant, Role } from "../type";


// Participant embeds Artist (flattened), but when loaded from the album row
export interface NavidromeAlbum {
    // Annotations (all omitempty: absent when zero/false)
    playCount?: number;
    playDate?: ISODate;
    rating?: number;
    ratedAt?: ISODate;
    starred?: boolean;
    starredAt?: ISODate;
    averageRating?: number;

    // ItemImage (all omitempty)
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
    name: string;
    albumArtistId: string; // deprecated, use participants
    albumArtist: string;
    maxYear: number;
    minYear: number;
    date?: string;
    maxOriginalYear: number;
    minOriginalYear: number;
    originalDate?: string;
    releaseDate?: string;
    compilation: boolean;
    comment?: string;
    songCount: number;
    duration: number; // seconds
    size: number;     // bytes
    discs?: Record<string, string>; // disc number → subtitle
    sortAlbumName?: string;
    sortAlbumArtistName?: string;
    orderAlbumName: string;
    orderAlbumArtistName: string;
    catalogNum?: string;
    mbzAlbumId?: string;
    mbzAlbumArtistId?: string;
    mbzAlbumType?: string;
    mbzAlbumComment?: string;
    mbzReleaseGroupId?: string;
    explicitStatus: string; // "" | "e" | "c" (empty when none)
    rgAlbumGain: number | null;
    rgAlbumPeak: number | null;

    // External metadata
    description?: string;
    smallImageUrl?: string;
    mediumImageUrl?: string;
    largeImageUrl?: string;
    externalUrl?: string;
    externalInfoUpdatedAt: ISODate | null;

    genre: string;
    genres: Genre[] | null;
    tags?: Record<string, string[]>;
    participants: Partial<Record<Role, Participant[]>> | null;

    missing: boolean;
    importedAt: ISODate;
    createdAt: ISODate;
    birthTime: ISODate;
    updatedAt: ISODate;
}