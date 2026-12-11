"use client"

import IfPageError from "@/components/pageErrors";
import { usePlayer } from "@/components/player/PlayerProvider";
import { mapSongToQueueTrack } from "@/lib/apiMapper/songMapper";
import { NavidromeAlbum } from "@/lib/apiTypes/album/type";
import { NavidromeSong } from "@/lib/apiTypes/song/type";
import Player from "@/lib/player/player";
import { QueueTrack } from "@/lib/player/player.types";
import axios from "axios"
import { useEffect, useState } from "react"

export default function Album({ params: paramsReq }: { params: Promise<{ id: string }> }) {
  return <></>
}