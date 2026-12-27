"use client";
import { lazy, Suspense } from "react";
import type { GameViewProps } from "@/core/game/client";
import type { LatDatOptions } from "./options";
import { MatchLoading } from "./components/MatchLoading";
import { soloConfig } from "../logic/mode";

const SoloGame = lazy(() => import("./SoloGame"));

export default function Game(props: GameViewProps<LatDatOptions>) {
  const solo = soloConfig(props.rulesConfig);
  return (
    <Suspense fallback={<MatchLoading map={solo.map} onExit={props.onExit} />}>
      <SoloGame
        {...props}
        map={solo.map}
        maxHp={solo.maxHp}
        target={solo.target}
        policeCount={solo.policeCount}
        paintings={solo.paintings}
        heistDuration={solo.heistDuration}
        minSimilarity={solo.minSimilarity}
        npcCount={solo.npcCount}
        museumSize={solo.museumSize}
        orchard={solo.orchard}
      />
    </Suspense>
  );
}
