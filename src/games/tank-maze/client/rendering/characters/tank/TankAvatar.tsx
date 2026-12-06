"use client";
import { useEffect, useRef } from "react";
import type { WeaponKind } from "../../../../logic/types";
import { drawTankAppearance } from "./appearance";
import type { TankVariant } from "./sprites";
import { subscribeSprites } from "./sprites";

export function TankAvatar({ color, weapon = null, variant = "green" }: { color: string; weapon?: WeaponKind | null; variant?: TankVariant }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const draw = () => {
      const context = canvasRef.current?.getContext("2d");
      if (!context) return;
      context.clearRect(0, 0, 144, 88);
      context.save();
      context.translate(84, 52);
      context.scale(3.5, 3.5);
      drawTankAppearance(context, color, weapon, variant);
      context.restore();
    };
    const unsubscribe = subscribeSprites(draw);
    draw();
    return unsubscribe;
  }, [color, weapon, variant]);
  return <canvas ref={canvasRef} width={168} height={104} style={{ width: 84, height: 52, flexShrink: 0 }} aria-hidden="true" />;
}
