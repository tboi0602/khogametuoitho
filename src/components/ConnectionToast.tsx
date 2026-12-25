"use client";
import { FullscreenPortal } from "./FullscreenPortal";

/** A notice at the top of the screen. It never takes clicks away from the game. */
export function ConnectionToast({ message }: { message: string }) {
  if (!message) return null;
  return <FullscreenPortal>
    <div className="connection-toast" role="status">
      <span className="connection-toast-spinner" aria-hidden="true" />
      {message}
    </div>
  </FullscreenPortal>;
}
