
export interface SubsonicResponseBase {
    status: "ok" | "failed";
    version: string;
    type: string;
    serverVersion: string;
    openSubsonic: boolean;
    error?: {
        code: number;
        message: string;
    };
}

export type SubsonicResponse<K extends string, T> = {
    "subsonic-response": SubsonicResponseBase & { [P in K]: T };
};
