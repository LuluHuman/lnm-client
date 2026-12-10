import { NavidromeSong } from "../apiTypes/song/type";
import { QueueTrack, Track } from "../player/player.types";

export function mapSongToTrack(song: NavidromeSong): Track {
    return {
        id: song.id,
        name: song.title,
        sort_name: song.sortTitle ?? song.orderTitle ?? song.title,
        duration: song.duration,
        missing: song.missing,

        track_number: song.trackNumber,
        disc_number: song.discNumber,
        year: song.year,
        date: song.date,
        original_year: song.originalYear,
        original_date: song.originalDate,
        release_year: song.releaseYear,
        release_date: song.releaseDate,
        play_count: song.playCount,
        play_date: song.playDate,
        starred: song.starred,
        bookmark_position: song.bookmarkPosition,

        is_explicit: song.explicitStatus === "e",
        artist: {
            id: song.artistId,
            name: song.artist,
            sort_name: song.sortArtistName ?? song.orderArtistName,
        },
        album: {
            id: song.albumId,
            name: song.album,
            sort_name: song.sortAlbumName ?? song.orderAlbumName,
            artist: {
                id: song.albumArtistId,
                name: song.albumArtist,
                sort_name: song.sortAlbumArtistName ?? song.orderAlbumArtistName,
            },
            cover: song.hasCoverArt && !song.imageAbsent
                ? {
                    image_hash: song.imageHash,
                    thumb_hash: song.thumbHash,
                    dominant_color: song.dominantColor,
                    width: song.imageWidth,
                    height: song.imageHeight,
                }
                : null,
            catalog_num: song.catalogNum,
            compilation: song.compilation,
        },
        library: {
            id: song.libraryId,
            folder_id: song.folderId,
            path: song.libraryPath,
            name: song.libraryName,
            file_path: song.path,
        },
        file_metadata: {
            bit_rate: song.bitRate,
            sample_rate: song.sampleRate,
            bit_depth: song.bitDepth,
            channels: song.channels,
            size: song.size,
            suffix: song.suffix,
            codec: song.codec,
            genre: song.genre,
        },
        mbz: {
            recording_id: song.mbzRecordingID,
            release_track_id: song.mbzReleaseTrackId,
            release_group_id: song.mbzReleaseGroupId,
            album_id: song.mbzAlbumId,
            album_type: song.mbzAlbumType,
        },
        tags: song.tags ?? {},
        participants: song.participants ?? {},
        timestamps: {
            starred_at: song.starredAt,
            birth_time: song.birthTime,
            created_at: song.createdAt,
            updated_at: song.updatedAt,
            added_at: song.addedAt,
        },
    };
}

export function mapSongToQueueTrack(
    song: NavidromeSong,
    provider?: QueueTrack["provider"],
): QueueTrack {
    return { ...mapSongToTrack(song), provider };
}

export function mapSongsToTracks(songs: NavidromeSong[]): Track[] {
    return songs.map(mapSongToTrack);
}
