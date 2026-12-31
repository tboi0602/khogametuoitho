"use client";
import { lazy, Suspense } from "react";
import type { GameViewProps } from "@/core/game/client";
import type { LatDatOptions } from "./options";
import { MatchLoading } from "./components/MatchLoading";
import { soloConfig } from "../logic/mode";

const SchoolGame = lazy(() => import("./school/SchoolGame"));
const SoloGame = lazy(() => import("./SoloGame"));

export default function Game(props: GameViewProps<LatDatOptions>) {
  const solo = soloConfig(props.rulesConfig);
  return (
    <Suspense fallback={<MatchLoading map={solo.map} onExit={props.onExit} />}>
      {solo.map === "old-school" ? <SchoolGame {...props} /> : <SoloGame {...props} solo={solo} />}
    </Suspense>
  );
}
