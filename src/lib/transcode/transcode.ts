import axios from "axios"
import Player from "../player/player"
import { TranscodeDecision, TranscodeDecisionResponse } from "./transcode.types"
import { BrowserProfile } from "./browserProfile"

const Transcode = {
    getDecision: async (browserProfile: BrowserProfile, trackId: string) => {
        const path = `/api/song/${trackId}/transcode-decision`
        const reqTD = await axios.post(
            path,
            browserProfile,
            { headers: { 'Content-Type': 'application/json' } }
        )

        const ssRes = reqTD.data as TranscodeDecisionResponse
        const res = ssRes["subsonic-response"]
        if (res.status !== "ok") throw new Error("Can't play. Status not ok")
        return res.transcodeDecision as TranscodeDecision
    }
}
export default Transcode