"use client";
import { useEffect, useRef } from "react";
import type { WeaponKind } from "../../../../logic/types";
import { drawTankAppearance } from "./appearance";
import type { TankVariant } from "./sprites";
import { subscribeSprites } from "./sprites";

export function TankAvatar({ color, weapon = null, variant = "green", scale = 1 }: { color: string; weapon?: WeaponKind | null; variant?: TankVariant; scale?: number }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const draw = () => {
      const context = canvasRef.current?.getContext("2d");
      if (!context) return;
      context.clearRect(0, 0, 168 * scale, 104 * scale);
      context.save();
      context.translate(84 * scale, 52 * scale);
      context.scale(3.5 * scale, 3.5 * scale);
      drawTankAppearance(context, color, weapon, variant, scale);
      context.restore();
    };
    const unsubscribe = subscribeSprites(draw);
    draw();
    return unsubscribe;
  }, [color, weapon, variant, scale]);
  return <canvas ref={canvasRef} width={168 * scale} height={104 * scale} style={{ width: 84 * scale, height: 52 * scale, flexShrink: 0, imageRendering: "auto" }} aria-hidden="true" />;
}
