import {
  clampToTreeCanopy,
  isOrnamentUnlocked,
  TREE_CANOPY_BOUNDS,
  type OrnamentCatalogId,
  type TreeTopperId,
  type UnlockableOrnamentId,
} from "./catalog";

export const MAX_TREE_ORNAMENTS = 36;
export const MAX_UNDO_HISTORY = 30;

export interface PlacedOrnament {
  readonly id: string;
  readonly catalogId: OrnamentCatalogId;
  readonly x: number;
  readonly y: number;
}

export interface TreeDecorationState {
  readonly topper: TreeTopperId;
  readonly lightsOn: boolean;
  readonly ornaments: readonly PlacedOrnament[];
}

export interface TreeEditorState {
  readonly current: TreeDecorationState;
  readonly past: readonly TreeDecorationState[];
}

export type TreePoint = { x: number; y: number };
export type IdFactory = () => string;

let fallbackIdCounter = 0;

export function defaultTreeIdFactory(): string {
  fallbackIdCounter += 1;
  return `orn-${Date.now().toString(36)}-${fallbackIdCounter}`;
}

export function createInitialTreeState(): TreeDecorationState {
  return {
    topper: "star",
    lightsOn: true,
    ornaments: [],
  };
}

export function createInitialTreeEditorState(
  initial: TreeDecorationState = createInitialTreeState(),
): TreeEditorState {
  return {
    current: initial,
    past: [],
  };
}

function pushHistory(
  past: readonly TreeDecorationState[],
  snapshot: TreeDecorationState,
): readonly TreeDecorationState[] {
  const next = [...past, snapshot];
  if (next.length > MAX_UNDO_HISTORY) {
    return next.slice(next.length - MAX_UNDO_HISTORY);
  }
  return next;
}

export function placeOrnament(
  editor: TreeEditorState,
  catalogId: OrnamentCatalogId,
  point: TreePoint,
  unlockedIds:
    | ReadonlySet<UnlockableOrnamentId>
    | readonly UnlockableOrnamentId[] = [],
  idFactory: IdFactory = defaultTreeIdFactory,
): { editor: TreeEditorState; placed: PlacedOrnament | null; limitReached: boolean } {
  if (!isOrnamentUnlocked(catalogId, unlockedIds)) {
    return { editor, placed: null, limitReached: false };
  }

  if (editor.current.ornaments.length >= MAX_TREE_ORNAMENTS) {
    return { editor, placed: null, limitReached: true };
  }

  const clamped = clampToTreeCanopy(point.x, point.y);
  const placed: PlacedOrnament = {
    id: idFactory(),
    catalogId,
    x: clamped.x,
    y: clamped.y,
  };

  return {
    editor: {
      current: {
        ...editor.current,
        ornaments: [...editor.current.ornaments, placed],
      },
      past: pushHistory(editor.past, editor.current),
    },
    placed,
    limitReached: false,
  };
}

export function moveOrnament(
  editor: TreeEditorState,
  ornamentId: string,
  point: TreePoint,
  recordHistory = true,
): TreeEditorState {
  const target = editor.current.ornaments.find((item) => item.id === ornamentId);
  if (!target) {
    return editor;
  }

  const clamped = clampToTreeCanopy(point.x, point.y);
  if (clamped.x === target.x && clamped.y === target.y) {
    return editor;
  }

  const nextOrnaments = editor.current.ornaments.map((item) =>
    item.id === ornamentId ? { ...item, x: clamped.x, y: clamped.y } : item,
  );

  return {
    current: {
      ...editor.current,
      ornaments: nextOrnaments,
    },
    past: recordHistory ? pushHistory(editor.past, editor.current) : editor.past,
  };
}

export function nudgeOrnament(
  editor: TreeEditorState,
  ornamentId: string,
  dx: number,
  dy: number,
): TreeEditorState {
  const target = editor.current.ornaments.find((item) => item.id === ornamentId);
  if (!target) {
    return editor;
  }
  return moveOrnament(
    editor,
    ornamentId,
    { x: target.x + dx, y: target.y + dy },
    true,
  );
}

export function removeOrnament(
  editor: TreeEditorState,
  ornamentId: string,
): TreeEditorState {
  const exists = editor.current.ornaments.some((item) => item.id === ornamentId);
  if (!exists) {
    return editor;
  }

  return {
    current: {
      ...editor.current,
      ornaments: editor.current.ornaments.filter(
        (item) => item.id !== ornamentId,
      ),
    },
    past: pushHistory(editor.past, editor.current),
  };
}

export function toggleTreeLights(editor: TreeEditorState): TreeEditorState {
  return {
    current: {
      ...editor.current,
      lightsOn: !editor.current.lightsOn,
    },
    past: pushHistory(editor.past, editor.current),
  };
}

export function setTreeTopper(
  editor: TreeEditorState,
  topper: TreeTopperId,
): TreeEditorState {
  if (editor.current.topper === topper) {
    return editor;
  }
  return {
    current: {
      ...editor.current,
      topper,
    },
    past: pushHistory(editor.past, editor.current),
  };
}

export function undoTreeAction(editor: TreeEditorState): TreeEditorState {
  if (editor.past.length === 0) {
    return editor;
  }
  const previous = editor.past[editor.past.length - 1]!;
  return {
    current: previous,
    past: editor.past.slice(0, -1),
  };
}

export function resetTreeState(editor: TreeEditorState): TreeEditorState {
  const initial = createInitialTreeState();
  if (
    editor.current.ornaments.length === 0 &&
    editor.current.topper === initial.topper &&
    editor.current.lightsOn === initial.lightsOn
  ) {
    return editor;
  }
  return {
    current: initial,
    past: pushHistory(editor.past, editor.current),
  };
}

const PRESET_TREE_SPOTS: readonly TreePoint[] = [
  { x: 200, y: 155 },
  { x: 175, y: 205 },
  { x: 225, y: 205 },
  { x: 152, y: 262 },
  { x: 200, y: 256 },
  { x: 248, y: 262 },
  { x: 132, y: 325 },
  { x: 178, y: 318 },
  { x: 222, y: 318 },
  { x: 268, y: 325 },
  { x: 112, y: 368 },
  { x: 156, y: 368 },
  { x: 200, y: 368 },
  { x: 244, y: 368 },
  { x: 288, y: 368 },
];

export function findNextOpenTreeSpot(
  ornaments: readonly PlacedOrnament[],
): TreePoint {
  for (const candidate of PRESET_TREE_SPOTS) {
    const occupied = ornaments.some(
      (item) => Math.hypot(item.x - candidate.x, item.y - candidate.y) < 20,
    );
    if (!occupied) {
      return candidate;
    }
  }
  const idx = ornaments.length;
  const row = (idx % 5) * 48;
  const offset = ((idx % 3) - 1) * 42;
  return clampToTreeCanopy(
    TREE_CANOPY_BOUNDS.centerX + offset,
    TREE_CANOPY_BOUNDS.minY + 45 + row,
  );
}
