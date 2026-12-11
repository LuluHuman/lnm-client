import React, { useCallback, useRef, useState } from "react";
import { TtmlLyrics } from "./TtmlLyrics";
import { useSubsonicLyrics, subsonicStreamUrl, type SubsonicCredentials } from "./subsonic";

/**
 * Example: plays a song from a Subsonic/Navidrome server and shows its synced lyrics.
 *
 *   <SubsonicLyricsPlayer
 *     songId="21PbZ5qn9Oq4eZrJFD0gVt"
 *     creds={{ baseUrl: "https://music.example.com", username: "me", apiKey: "..." }}
 *   />
 *
 * The server must allow CORS from your origin (Navidrome does by default for /rest).
 */
export function SubsonicLyricsPlayer({
    songId,
    creds,
    format = "json",
}: {
    songId: string;
    creds: SubsonicCredentials;
    format?: "json" | "xml";
}) {
    const audioRef = useRef<HTMLAudioElement>(null);
    const [playing, setPlaying] = useState(false);
    const [showTranslation, setShowTranslation] = useState(false);
    const { status, lyrics, error } = useSubsonicLyrics(songId, creds, { format, enhanced: true });

    // Read the audio clock directly every frame: no drift, no interpolation needed.
    const getCurrentTime = useCallback(() => (audioRef.current?.currentTime ?? 0) * 1000, []);
    const hasTranslation = !!lyrics?.sections.some((s) => s.lines.some((l) => l.translation));

    return (
        <div style={{ display: "grid", gridTemplateRows: "auto 1fr auto", height: "100%", minHeight: 0 }}>
            {lyrics?.title && (
                <div style={{ padding: "12px 20px", opacity: 0.7, fontSize: 14 }}>
                    {lyrics.title}
                    {lyrics.artist ? ` · ${lyrics.artist}` : ""}
                </div>
            )}
            <div style={{ minHeight: 0 }}>
                <TtmlLyrics
                    lyrics={lyrics}
                    loading={status === "loading"}
                    error={status === "error" ? error : undefined}
                    getCurrentTime={getCurrentTime}
                    playing={playing}
                    showTranslation={showTranslation}
                    onSeek={(ms) => {
                        const a = audioRef.current;
                        if (!a) return;
                        a.currentTime = ms / 1000;
                        void a.play();
                    }}
                />
            </div>
            <div style={{ display: "flex", gap: 12, alignItems: "center", padding: "10px 16px" }}>
                <audio
                    ref={audioRef}
                    src={subsonicStreamUrl(songId, creds)}
                    controls
                    style={{ flex: 1 }}
                    onPlay={() => setPlaying(true)}
                    onPause={() => setPlaying(false)}
                    onEnded={() => setPlaying(false)}
                />
                {hasTranslation && (
                    <label>
                        <input type="checkbox" checked={showTranslation} onChange={(e) => setShowTranslation(e.target.checked)} /> Translation
                    </label>
                )}
            </div>
        </div>
    );
}

export default SubsonicLyricsPlayer;
