"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  type OrnamentCatalogId,
  type OrnamentCategory,
  type TreeTopperId,
  type UnlockableOrnamentId,
} from "@/lib/christmas/catalog";
import { loadGameProgress } from "@/lib/christmas/game-storage";
import {
  createInitialTreeEditorState,
  findNextOpenTreeSpot,
  MAX_TREE_ORNAMENTS,
  moveOrnament,
  nudgeOrnament,
  placeOrnament,
  removeOrnament,
  resetTreeState,
  setTreeTopper,
  toggleTreeLights,
  undoTreeAction,
  type TreeEditorState,
  type TreePoint,
} from "@/lib/christmas/tree-domain";
import { exportTreeSvgToPng } from "@/lib/christmas/tree-export";
import { loadTreeState, saveTreeState } from "@/lib/christmas/tree-storage";
import { useLanguage } from "@/components/providers/LanguageProvider";
import { useTheme } from "@/components/providers/ThemeProvider";
import { useToast } from "@/components/ui";

export function useChristmasTree() {
  const { t } = useLanguage();
  const { theme } = useTheme();
  const { toast } = useToast();

  const [editor, setEditor] = useState<TreeEditorState>(() =>
    createInitialTreeEditorState(),
  );
  const [unlockedIds, setUnlockedIds] = useState<
    readonly UnlockableOrnamentId[]
  >([]);
  const [activeCategory, setActiveCategory] = useState<
    OrnamentCategory | "all"
  >("all");
  const [selectedCatalogId, setSelectedCatalogId] =
    useState<OrnamentCatalogId>("crimson-bauble");
  const [selectedOrnamentId, setSelectedOrnamentId] = useState<string | null>(
    null,
  );
  const [resetModalOpen, setResetModalOpen] = useState(false);
  const [exporting, setExporting] = useState(false);

  const svgRef = useRef<SVGSVGElement | null>(null);
  const hydratedRef = useRef(false);
  const userModifiedRef = useRef(false);
  const dragSnapshotRecordedRef = useRef(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const savedTree = loadTreeState();
      const savedGame = loadGameProgress();
      if (!userModifiedRef.current) {
        setEditor(createInitialTreeEditorState(savedTree));
      }
      setUnlockedIds(savedGame.unlockedOrnamentIds);
      hydratedRef.current = true;
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  const currentTree = editor.current;

  useEffect(() => {
    if (!hydratedRef.current) return;
    saveTreeState(currentTree);
  }, [currentTree]);

  const placeAt = useCallback(
    (catalogId: OrnamentCatalogId, point: TreePoint) => {
      userModifiedRef.current = true;
      setEditor((prev) => {
        const result = placeOrnament(prev, catalogId, point, unlockedIds);
        if (result.limitReached) {
          toast({ message: t.tree.limitReached, variant: "info" });
          return prev;
        }
        if (result.placed) {
          setSelectedOrnamentId(result.placed.id);
        }
        return result.editor;
      });
    },
    [t.tree.limitReached, toast, unlockedIds],
  );

  const placeSelectedAtNextSpot = useCallback(() => {
    const spot = findNextOpenTreeSpot(currentTree.ornaments);
    placeAt(selectedCatalogId, spot);
  }, [currentTree.ornaments, placeAt, selectedCatalogId]);

  const beginDragMove = useCallback(() => {
    dragSnapshotRecordedRef.current = false;
  }, []);

  const handleMoveOrnament = useCallback(
    (ornamentId: string, point: TreePoint) => {
      const recordHistory = !dragSnapshotRecordedRef.current;
      dragSnapshotRecordedRef.current = true;
      setEditor((prev) => moveOrnament(prev, ornamentId, point, recordHistory));
    },
    [],
  );

  const handleNudgeOrnament = useCallback(
    (ornamentId: string, dx: number, dy: number) => {
      setEditor((prev) => nudgeOrnament(prev, ornamentId, dx, dy));
    },
    [],
  );

  const handleRemoveOrnament = useCallback((ornamentId: string) => {
    setEditor((prev) => removeOrnament(prev, ornamentId));
    setSelectedOrnamentId((current) =>
      current === ornamentId ? null : current,
    );
  }, []);

  const handleRemoveSelected = useCallback(() => {
    if (!selectedOrnamentId) return;
    handleRemoveOrnament(selectedOrnamentId);
  }, [handleRemoveOrnament, selectedOrnamentId]);

  const handleToggleLights = useCallback(() => {
    setEditor((prev) => toggleTreeLights(prev));
  }, []);

  const handleSelectTopper = useCallback((topper: TreeTopperId) => {
    setEditor((prev) => setTreeTopper(prev, topper));
  }, []);

  const handleUndo = useCallback(() => {
    setEditor((prev) => {
      const next = undoTreeAction(prev);
      if (
        selectedOrnamentId &&
        !next.current.ornaments.some((o) => o.id === selectedOrnamentId)
      ) {
        setSelectedOrnamentId(null);
      }
      return next;
    });
  }, [selectedOrnamentId]);

  const confirmReset = useCallback(() => {
    setEditor((prev) => resetTreeState(prev));
    setSelectedOrnamentId(null);
    setResetModalOpen(false);
  }, []);

  const handleExportPng = useCallback(async () => {
    if (exporting) return;
    setExporting(true);
    try {
      const res = await exportTreeSvgToPng(svgRef.current, { theme });
      toast({
        message: res.ok ? t.tree.exportSuccess : t.tree.exportError,
        variant: res.ok ? "success" : "error",
      });
    } finally {
      setExporting(false);
    }
  }, [exporting, t.tree.exportError, t.tree.exportSuccess, theme, toast]);

  return {
    svgRef,
    tree: editor.current,
    canUndo: editor.past.length > 0,
    limitReached: editor.current.ornaments.length >= MAX_TREE_ORNAMENTS,
    maxOrnaments: MAX_TREE_ORNAMENTS,
    unlockedIds,
    activeCategory,
    setActiveCategory,
    selectedCatalogId,
    setSelectedCatalogId,
    selectedOrnamentId,
    setSelectedOrnamentId,
    resetModalOpen,
    setResetModalOpen,
    exporting,
    placeAt,
    placeSelectedAtNextSpot,
    beginDragMove,
    handleMoveOrnament,
    handleNudgeOrnament,
    handleRemoveOrnament,
    handleRemoveSelected,
    handleToggleLights,
    handleSelectTopper,
    handleUndo,
    confirmReset,
    handleExportPng,
  };
}
