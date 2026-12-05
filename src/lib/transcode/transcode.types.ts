import { SubsonicResponse } from "../subsonicResponse.types";

export interface SourceStream {
    protocol: string;
    container: string;
    codec: string;
    audioChannels: number;
    audioBitrate: number;
    audioSamplerate: number;
    audioBitdepth?: number;
}

export interface TranscodeDecision {
    canDirectPlay: boolean;
    canTranscode: boolean;
    transcodeParams: string;
    sourceStream: SourceStream;
}

export type TranscodeDecisionResponse = SubsonicResponse<"transcodeDecision", TranscodeDecision>;
