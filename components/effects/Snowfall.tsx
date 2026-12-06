"use client";

import { useSyncExternalStore, type CSSProperties } from "react";
import { SNOWFLAKES, getSnowflakeCount } from "./snowfall-config";

const noopSubscribe = () => () => {};

function subscribeClient() {
  return () => {};
}

function subscribeDesktop(listener: () => void): () => void {
  const mql = window.matchMedia("(min-width: 768px)");
  mql.addEventListener("change", listener);
  return () => mql.removeEventListener("change", listener);
}

function getDesktopSnapshot(): boolean {
  return window.matchMedia("(min-width: 768px)").matches;
}

function subscribeVisibility(listener: () => void): () => void {
  document.addEventListener("visibilitychange", listener);
  return () => document.removeEventListener("visibilitychange", listener);
}

function getHiddenSnapshot(): boolean {
  return document.visibilityState === "hidden";
}

function getLowPowerSnapshot(): boolean {
  const cores = navigator.hardwareConcurrency;
  const nav = navigator as Navigator & {
    connection?: { saveData?: boolean };
  };
  return (
    (typeof cores === "number" && cores > 0 && cores <= 2) ||
    Boolean(nav.connection?.saveData)
  );
}

export function Snowfall() {
  const isClient = useSyncExternalStore(
    subscribeClient,
    () => true,
    () => false
  );
  const isDesktop = useSyncExternalStore(
    subscribeDesktop,
    getDesktopSnapshot,
    () => false
  );
  const isHidden = useSyncExternalStore(
    subscribeVisibility,
    getHiddenSnapshot,
    () => false
  );
  const lowPower = useSyncExternalStore(
    noopSubscribe,
    getLowPowerSnapshot,
    () => false
  );

  if (!isClient) {
    return null;
  }

  const count = getSnowflakeCount({ isDesktop, lowPower });
  const flakes = SNOWFLAKES.slice(0, count);

  return (
    <div
      aria-hidden="true"
      data-paused={isHidden ? "true" : "false"}
      className="wl-snowfall pointer-events-none fixed inset-0 z-0 overflow-hidden"
    >
      {flakes.map((flake, idx) => {
        const style = {
          "--left": `${flake.left}%`,
          "--size": `${flake.size}px`,
          "--duration": `${flake.duration}s`,
          "--delay": `${flake.delay}s`,
          "--drift": `${flake.drift}px`,
          "--opacity": String(flake.opacity),
        } as CSSProperties;
        return <span key={idx} className="wl-flake" style={style} />;
      })}
    </div>
  );
}
