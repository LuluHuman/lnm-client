import axios from "axios"
import Player from "../player/player"
import { TranscodeDecision, TranscodeDecisionResponse } from "./transcode.types"

const Transcode = {
    getDecision: async (player: Player, trackId: string) => {
        const path = `/api/song/${trackId}/transcode-decision`
        const reqTD = await axios.post(
            path,
            player.browserProfile,
            { headers: { 'Content-Type': 'application/json' } }
        )

        const ssRes = reqTD.data as TranscodeDecisionResponse
        const res = ssRes["subsonic-response"]
        if (res.status !== "ok") throw new Error("Can't play. Status not ok")
        return res.transcodeDecision as TranscodeDecision
    }
}
export default Transcode