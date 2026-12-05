export interface SessionPayload {
    "id": string,
    "isAdmin": boolean,
    "name": string,
    "subsonicSalt": string,
    "subsonicToken": string,
    "token": string,
    "username": string
}

export interface SongMetadata {
    title: string;
    artist: string,
    album: string,
    albumId: string,
    id: string
}