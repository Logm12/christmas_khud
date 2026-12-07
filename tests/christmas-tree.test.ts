import { describe, expect, it } from "vitest";
import {
  clampToTreeCanopy,
  isPointInsideTreeCanopy,
} from "@/lib/christmas/catalog";
import {
  createInitialTreeEditorState,
  createInitialTreeState,
  MAX_TREE_ORNAMENTS,
  moveOrnament,
  nudgeOrnament,
  placeOrnament,
  removeOrnament,
  resetTreeState,
  setTreeTopper,
  toggleTreeLights,
  undoTreeAction,
} from "@/lib/christmas/tree-domain";
import {
  loadTreeState,
  parseTreeState,
  saveTreeState,
  serializeTreeState,
  TREE_STORAGE_KEY,
  type StorageLike,
} from "@/lib/christmas/tree-storage";

function makeMemoryStorage(): StorageLike & { store: Map<string, string> } {
  const store = new Map<string, string>();
  return {
    store,
    getItem: (key) => store.get(key) ?? null,
    setItem: (key, value) => {
      store.set(key, value);
    },
  };
}

describe("My Christmas Tree domain", () => {
  it("places, clamps, moves, nudges, removes, undoes, and resets ornaments", () => {
    let seq = 0;
    const nextId = () => `id-${++seq}`;

    let editor = createInitialTreeEditorState();
    const res1 = placeOrnament(
      editor,
      "crimson-bauble",
      { x: 999, y: 20 },
      [],
      nextId,
    );
    expect(res1.placed).not.toBeNull();
    expect(isPointInsideTreeCanopy(res1.placed!.x, res1.placed!.y)).toBe(true);
    editor = res1.editor;

    // Move & nudge
    editor = moveOrnament(editor, "id-1", { x: 200, y: 250 });
    expect(editor.current.ornaments[0]).toMatchObject({ x: 200, y: 250 });

    editor = nudgeOrnament(editor, "id-1", 12, -12);
    expect(editor.current.ornaments[0]).toMatchObject({ x: 212, y: 238 });

    // Lights & topper
    editor = toggleTreeLights(editor);
    expect(editor.current.lightsOn).toBe(false);
    editor = setTreeTopper(editor, "snowflake");
    expect(editor.current.topper).toBe("snowflake");

    // Undo restores previous state step-by-step
    editor = undoTreeAction(editor);
    expect(editor.current.topper).toBe("star");
    editor = undoTreeAction(editor);
    expect(editor.current.lightsOn).toBe(true);

    // Remove & reset
    editor = removeOrnament(editor, "id-1");
    expect(editor.current.ornaments).toHaveLength(0);

    const res2 = placeOrnament(
      editor,
      "gold-star",
      { x: 200, y: 200 },
      [],
      nextId,
    );
    editor = resetTreeState(res2.editor);
    expect(editor.current).toEqual(createInitialTreeState());
  });

  it("enforces unlock requirements and MAX_TREE_ORNAMENTS cap", () => {
    let seq = 0;
    const nextId = () => `cap-${++seq}`;
    let editor = createInitialTreeEditorState();

    // Locked ornament rejected when not in unlockedIds
    const locked = placeOrnament(
      editor,
      "aurora-snowflake",
      { x: 200, y: 200 },
      [],
      nextId,
    );
    expect(locked.placed).toBeNull();

    // Unlocked ornament allowed
    const unlocked = placeOrnament(
      editor,
      "aurora-snowflake",
      { x: 200, y: 200 },
      ["aurora-snowflake"],
      nextId,
    );
    expect(unlocked.placed?.catalogId).toBe("aurora-snowflake");
    editor = unlocked.editor;

    // Fill to MAX_TREE_ORNAMENTS
    for (let i = 1; i < MAX_TREE_ORNAMENTS; i += 1) {
      const next = placeOrnament(
        editor,
        "frost-bauble",
        { x: 200, y: 260 },
        [],
        nextId,
      );
      expect(next.limitReached).toBe(false);
      editor = next.editor;
    }

    const overflow = placeOrnament(
      editor,
      "frost-bauble",
      { x: 200, y: 260 },
      [],
      nextId,
    );
    expect(overflow.placed).toBeNull();
    expect(overflow.limitReached).toBe(true);
  });

  it("serializes, validates, and recovers from corrupted or unavailable localStorage", () => {
    const storage = makeMemoryStorage();
    const clamped = clampToTreeCanopy(210, 260);
    const state = {
      topper: "bow" as const,
      lightsOn: false,
      ornaments: [
        { id: "o1", catalogId: "golden-bell" as const, ...clamped },
      ],
    };

    expect(saveTreeState(state, storage)).toBe(true);
    expect(loadTreeState(storage)).toEqual(state);

    // Corrupted JSON recovers cleanly
    storage.setItem(TREE_STORAGE_KEY, "{bad-json");
    expect(loadTreeState(storage)).toEqual(createInitialTreeState());

    // Wrong version recovers cleanly
    storage.setItem(
      TREE_STORAGE_KEY,
      JSON.stringify({ version: 99, data: state }),
    );
    expect(loadTreeState(storage)).toEqual(createInitialTreeState());

    // Invalid ornament entries are filtered while valid ones remain
    const serialized = JSON.parse(serializeTreeState(state)) as {
      version: number;
      data: { topper: string; lightsOn: boolean; ornaments: unknown[] };
    };
    serialized.data.ornaments.push({ id: "bad", catalogId: "unknown", x: 0, y: 0 });
    expect(parseTreeState(JSON.stringify(serialized)).ornaments).toHaveLength(1);

    // Unavailable storage (throws) fails safely
    const throwingStorage: StorageLike = {
      getItem: () => {
        throw new Error("denied");
      },
      setItem: () => {
        throw new Error("quota");
      },
    };
    expect(loadTreeState(throwingStorage)).toEqual(createInitialTreeState());
    expect(saveTreeState(state, throwingStorage)).toBe(false);
  });
});
