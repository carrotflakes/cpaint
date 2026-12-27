import { useDrawControl } from "@/hooks/useDrawControl";
import { StateContainerRender } from "@/model/stateContainer";
import { useEffect, useRef } from "react";
import { useGestureControl } from "../hooks/useGestureControl";
import { useViewControl } from "../hooks/useViewControl";
import { useAppState } from "../store/appState";
import { save } from "../store/save";
import CanvasArea from "./CanvasArea";
import { SelectionOverlay } from "./overlays/SelectionOverlay";

export default function MainCanvasArea() {
  const store = useAppState();

  const containerRef = useRef<null | HTMLDivElement>(null);
  const canvasRef = useRef<null | HTMLCanvasElement>(null);

  const drawOrPanningRef = useRef<"draw" | "panning" | null>(null);
  const { layerMod, overlay, selection } = useDrawControl(
    containerRef,
    canvasRef,
    drawOrPanningRef
  );
  useViewControl(containerRef, drawOrPanningRef);
  useKeyboardShortcuts();
  useGestureControl(containerRef);

  useEffect(() => {
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext("2d")!;

    StateContainerRender(store.stateContainer, ctx, layerMod);
  }, [store.stateContainer, canvasRef, layerMod]);

  const canvasSize = store.canvasSize();
  return (
    <CanvasArea
      canvasSize={canvasSize}
      canvasView={store.uiState.canvasView}
      containerRef={containerRef}
      canvasRef={canvasRef}
    >
      {overlay}
      <SelectionOverlay
        selection={selection ?? store.stateContainer.state.selection}
      />
    </CanvasArea>
  );
}

function useKeyboardShortcuts() {
  const store = useAppState();

  useEffect(() => {
    const keyDown = (e: KeyboardEvent) => {
      // Ignore Alt combinations, including AltGr, which reports ctrlKey on Windows.
      if (e.altKey) return;

      const key = e.key.toLowerCase();
      const mod = e.ctrlKey || e.metaKey;

      if (mod && key === "s") {
        e.preventDefault();
        save();
        return;
      }

      // Leave typing and the native text undo to the focused field.
      if (isTextField(e.target)) return;

      if (mod) {
        if (key === "z") {
          e.preventDefault();
          if (e.shiftKey) store.redo();
          else store.undo();
        }
        return;
      }

      if (key === "p")
        useAppState.setState({ uiState: { ...store.uiState, tool: "brush" } });
      if (key === "e")
        useAppState.getState().update((draft) => {
          draft.uiState.erase = !draft.uiState.erase;
        });
      if (key === "f")
        useAppState.setState({ uiState: { ...store.uiState, tool: "fill" } });
    };
    window.addEventListener("keydown", keyDown);
    return () => window.removeEventListener("keydown", keyDown);
  }, [store.uiState, store.undo, store.redo]);
}

// Sliders, checkboxes and the like don't take text, so shortcuts keep working there.
const NON_TEXT_INPUT_TYPES = ["range", "checkbox", "radio", "button", "color"];

function isTextField(target: EventTarget | null) {
  if (target instanceof HTMLInputElement)
    return !NON_TEXT_INPUT_TYPES.includes(target.type);
  return (
    target instanceof HTMLTextAreaElement ||
    target instanceof HTMLSelectElement ||
    (target instanceof HTMLElement && target.isContentEditable)
  );
}
