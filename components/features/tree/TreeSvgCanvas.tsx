"use client";

import { useRef, useState, type DragEvent, type KeyboardEvent, type MouseEvent, type PointerEvent } from "react";
import {
  isOrnamentCatalogId,
  isPointInsideTreeCanopy,
  type OrnamentCatalogId,
  type TreeTopperId,
} from "@/lib/christmas/catalog";
import type { PlacedOrnament, TreePoint } from "@/lib/christmas/tree-domain";
import { useLanguage } from "@/components/providers/LanguageProvider";
import { OrnamentGraphic, TopperGraphic } from "./OrnamentSvg";

export interface TreeSvgCanvasProps {
  svgRef: React.RefObject<SVGSVGElement | null>;
  topper: TreeTopperId;
  lightsOn: boolean;
  ornaments: readonly PlacedOrnament[];
  selectedOrnamentId: string | null;
  activeCatalogId: OrnamentCatalogId;
  onSelectOrnament: (id: string | null) => void;
  onPlaceAt: (catalogId: OrnamentCatalogId, point: TreePoint) => void;
  onBeginDragMove: () => void;
  onMoveOrnament: (ornamentId: string, point: TreePoint) => void;
  onNudgeOrnament: (ornamentId: string, dx: number, dy: number) => void;
  onRemoveOrnament: (ornamentId: string) => void;
}

const STRING_LIGHT_BULBS: readonly { x: number; y: number; color: string }[] = [
  { x: 184, y: 155, color: "#FFE29A" },
  { x: 215, y: 164, color: "#FF8FA3" },
  { x: 162, y: 212, color: "#8EC5E8" },
  { x: 200, y: 222, color: "#FFE29A" },
  { x: 238, y: 214, color: "#FF8FA3" },
  { x: 142, y: 274, color: "#FFE29A" },
  { x: 182, y: 286, color: "#8EC5E8" },
  { x: 222, y: 284, color: "#FFE29A" },
  { x: 262, y: 272, color: "#FF8FA3" },
  { x: 112, y: 342, color: "#8EC5E8" },
  { x: 156, y: 356, color: "#FFE29A" },
  { x: 204, y: 360, color: "#FF8FA3" },
  { x: 252, y: 354, color: "#FFE29A" },
  { x: 290, y: 340, color: "#8EC5E8" },
];

export function TreeSvgCanvas({
  svgRef,
  topper,
  lightsOn,
  ornaments,
  selectedOrnamentId,
  activeCatalogId,
  onSelectOrnament,
  onPlaceAt,
  onBeginDragMove,
  onMoveOrnament,
  onNudgeOrnament,
  onRemoveOrnament,
}: TreeSvgCanvasProps) {
  const { t } = useLanguage();
  const draggingIdRef = useRef<string | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const movedDuringDragRef = useRef(false);

  const clientToSvgPoint = (clientX: number, clientY: number): TreePoint => {
    const svg = svgRef.current;
    if (!svg) return { x: 200, y: 250 };
    const rect = svg.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return { x: 200, y: 250 };
    return {
      x: ((clientX - rect.left) / rect.width) * 400,
      y: ((clientY - rect.top) / rect.height) * 500,
    };
  };

  const handleSvgClick = (event: MouseEvent<SVGSVGElement>) => {
    if (movedDuringDragRef.current) {
      movedDuringDragRef.current = false;
      return;
    }
    const point = clientToSvgPoint(event.clientX, event.clientY);
    if (isPointInsideTreeCanopy(point.x, point.y)) {
      onPlaceAt(activeCatalogId, point);
    } else {
      onSelectOrnament(null);
    }
  };

  const handleDragOver = (event: DragEvent<SVGSVGElement>) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = "copy";
  };

  const handleDrop = (event: DragEvent<SVGSVGElement>) => {
    event.preventDefault();
    const rawId = event.dataTransfer.getData("application/x-ornament-id");
    const catalogId = isOrnamentCatalogId(rawId) ? rawId : activeCatalogId;
    const point = clientToSvgPoint(event.clientX, event.clientY);
    if (isPointInsideTreeCanopy(point.x, point.y)) {
      onPlaceAt(catalogId, point);
    }
  };

  const handleOrnamentPointerDown = (
    event: PointerEvent<SVGGElement>,
    ornamentId: string,
  ) => {
    event.stopPropagation();
    onSelectOrnament(ornamentId);
    draggingIdRef.current = ornamentId;
    setDraggingId(ornamentId);
    movedDuringDragRef.current = false;
    onBeginDragMove();
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const handleOrnamentPointerMove = (
    event: PointerEvent<SVGGElement>,
    ornamentId: string,
  ) => {
    if (draggingIdRef.current !== ornamentId) return;
    movedDuringDragRef.current = true;
    const point = clientToSvgPoint(event.clientX, event.clientY);
    onMoveOrnament(ornamentId, point);
  };

  const handleOrnamentPointerUp = (
    event: PointerEvent<SVGGElement>,
    ornamentId: string,
  ) => {
    if (draggingIdRef.current !== ornamentId) return;
    draggingIdRef.current = null;
    setDraggingId(null);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  const handleOrnamentKeyDown = (
    event: KeyboardEvent<SVGGElement>,
    ornamentId: string,
  ) => {
    const step = event.shiftKey ? 24 : 12;
    switch (event.key) {
      case "ArrowUp":
        event.preventDefault();
        onNudgeOrnament(ornamentId, 0, -step);
        break;
      case "ArrowDown":
        event.preventDefault();
        onNudgeOrnament(ornamentId, 0, step);
        break;
      case "ArrowLeft":
        event.preventDefault();
        onNudgeOrnament(ornamentId, -step, 0);
        break;
      case "ArrowRight":
        event.preventDefault();
        onNudgeOrnament(ornamentId, step, 0);
        break;
      case "Delete":
      case "Backspace":
        event.preventDefault();
        onRemoveOrnament(ornamentId);
        break;
    }
  };

  return (
    <div className="relative flex flex-col items-center">
      <svg
        ref={svgRef}
        viewBox="0 0 400 500"
        role="img"
        aria-label={t.tree.canvasLabel}
        onClick={handleSvgClick}
        onDragOver={handleDragOver}
        onDrop={handleDrop}
        className="h-auto w-full max-w-[380px] cursor-crosshair rounded-[var(--radius-card)] border border-border bg-surface-soft/80 shadow-inner select-none"
      >
        {/* Subtle winter sky dots */}
        <circle cx={58} cy={62} r={2.5} fill="var(--wl-snow)" opacity="0.7" />
        <circle cx={334} cy={80} r={3} fill="var(--wl-snow)" opacity="0.7" />
        <circle cx={86} cy={145} r={2} fill="var(--wl-snow)" opacity="0.6" />
        <circle cx={320} cy={175} r={2.5} fill="var(--wl-snow)" opacity="0.6" />

        {/* Snow ground */}
        <ellipse cx={200} cy={455} rx={165} ry={28} fill="var(--wl-surface)" />
        <ellipse
          cx={200}
          cy={452}
          rx={140}
          ry={18}
          fill="#FFFFFF"
          opacity="0.75"
        />

        {/* Wooden trunk */}
        <rect
          x={178}
          y={392}
          width={44}
          height={54}
          rx={6}
          fill="#6B4423"
        />
        <rect
          x={186}
          y={392}
          width={10}
          height={54}
          fill="#855832"
          opacity="0.55"
        />

        {/* Layered pine canopy (4 tiers, bottom to top) */}
        <path
          d="M 200 260 L 348 396 Q 200 412 52 396 Z"
          fill="#184230"
          stroke="#133325"
          strokeWidth="2"
        />
        <path
          d="M 200 205 L 318 332 Q 200 346 82 332 Z"
          fill="var(--wl-pine)"
          stroke="#184230"
          strokeWidth="2"
        />
        <path
          d="M 200 154 L 284 268 Q 200 280 116 268 Z"
          fill="#266348"
          stroke="#184230"
          strokeWidth="2"
        />
        <path
          d="M 200 105 L 252 206 Q 200 216 148 206 Z"
          fill="#2D7555"
          stroke="#1E4D38"
          strokeWidth="2"
        />

        {/* Soft snow frost along tier edges */}
        <path
          d="M 152 204 Q 200 214 248 204"
          fill="none"
          stroke="#FFFFFF"
          strokeOpacity="0.65"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <path
          d="M 122 266 Q 200 278 278 266"
          fill="none"
          stroke="#FFFFFF"
          strokeOpacity="0.6"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <path
          d="M 88 330 Q 200 344 312 330"
          fill="none"
          stroke="#FFFFFF"
          strokeOpacity="0.55"
          strokeWidth="3"
          strokeLinecap="round"
        />

        {/* String lights */}
        {lightsOn ? (
          <g>
            <path
              d="M 176 150 Q 200 174 224 158 M 150 208 Q 200 232 250 210 M 126 270 Q 200 296 274 270 M 96 336 Q 200 368 304 336"
              fill="none"
              stroke="#FFE29A"
              strokeOpacity="0.6"
              strokeWidth="1.6"
            />
            {STRING_LIGHT_BULBS.map((bulb, index) => (
              <g key={`${bulb.x}-${bulb.y}`}>
                <circle
                  cx={bulb.x}
                  cy={bulb.y}
                  r={7}
                  fill={bulb.color}
                  opacity="0.28"
                />
                <circle
                  cx={bulb.x}
                  cy={bulb.y}
                  r={3.2}
                  fill={bulb.color}
                  className={index % 2 === 0 ? "wl-twinkle" : "wl-twinkle-delay"}
                />
              </g>
            ))}
          </g>
        ) : null}

        {/* Tree topper */}
        <TopperGraphic topper={topper} />

        {/* Interactive placed ornaments */}
        {ornaments.map((ornament) => {
          const isSelected = ornament.id === selectedOrnamentId;
          const isDragging = ornament.id === draggingId;
          const label = t.tree.ornaments[ornament.catalogId];
          return (
            <g
              key={ornament.id}
              transform={`translate(${ornament.x}, ${ornament.y})`}
              tabIndex={0}
              role="button"
              aria-label={label}
              aria-pressed={isSelected}
              style={{ touchAction: "none" }}
              onClick={(e) => {
                e.stopPropagation();
                onSelectOrnament(ornament.id);
              }}
              onPointerDown={(e) => handleOrnamentPointerDown(e, ornament.id)}
              onPointerMove={(e) => handleOrnamentPointerMove(e, ornament.id)}
              onPointerUp={(e) => handleOrnamentPointerUp(e, ornament.id)}
              onPointerCancel={(e) => handleOrnamentPointerUp(e, ornament.id)}
              onKeyDown={(e) => handleOrnamentKeyDown(e, ornament.id)}
              className={
                isDragging
                  ? "cursor-grabbing focus:outline-none"
                  : "cursor-grab focus:outline-none"
              }
            >
              {isSelected ? (
                <circle
                  cx={0}
                  cy={0}
                  r={17}
                  fill="none"
                  stroke="var(--wl-accent)"
                  strokeWidth="2"
                  strokeDasharray="3 2"
                />
              ) : null}
              <circle cx={0} cy={0} r={16} fill="transparent" />
              <OrnamentGraphic id={ornament.catalogId} size={24} />
            </g>
          );
        })}
      </svg>
      <p className="mt-2 text-center text-xs text-ink-muted">
        {t.tree.canopyHint}
      </p>
    </div>
  );
}
