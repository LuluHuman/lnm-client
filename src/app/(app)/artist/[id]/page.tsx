"use client"

import IfPageError from "@/components/pageErrors";
import { usePlayer } from "@/components/player/PlayerProvider";
import { NavidromeAlbum } from "@/lib/apiTypes/album/type";
import { NavidromeSong } from "@/lib/apiTypes/song/type";
import Player from "@/lib/player/player";
import axios from "axios"
import { useEffect, useState } from "react"

export default function Album({ params: paramsReq }: { params: Promise<{ id: string }> }) {
  return <></>
}