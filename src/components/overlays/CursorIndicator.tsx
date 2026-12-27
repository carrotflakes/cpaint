import { useState, useEffect } from "react";
import { applyPressureCurve } from "../../libs/pressureCurve";
import { getBrushRadius } from "../../libs/touch/brush";
import { useAppState } from "../../store/appState";
import { useGlobalSettings } from "../../store/globalSetting";

export function CursorIndicator({
  containerRef,
}: {
  containerRef: { current: HTMLDivElement | null };
}) {
  const store = useAppState();
  const pressureCurve = useGlobalSettings((s) => s.pressureCurve);
  const [cursor, setCursor] = useState<{
    x: number;
    y: number;
    pressure: number;
  } | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const handlePointerMove = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      const rect = el.getBoundingClientRect();
      setCursor({
        x: e.clientX - rect.left - rect.width / 2,
        y: e.clientY - rect.top - rect.height / 2,
        // Pressure is zero while hovering; show the size at medium pressure.
        pressure: e.pressure || 0.5,
      });
    };
    const handlePointerLeave = () => {
      setCursor(null);
    };
    el.addEventListener("pointermove", handlePointerMove);
    el.addEventListener("pointerleave", handlePointerLeave);
    return () => {
      el.removeEventListener("pointermove", handlePointerMove);
      el.removeEventListener("pointerleave", handlePointerLeave);
    };
  }, [containerRef]);

  if (store.uiState.tool !== "brush" || !cursor) return null;

  const { brushType, penSize, canvasView, color } = store.uiState;
  const radius = getBrushRadius(
    brushType,
    penSize,
    applyPressureCurve(cursor.pressure, pressureCurve)
  );

  return (
    <circle
      data-testid="cursor-indicator"
      cx={cursor.x}
      cy={cursor.y}
      r={radius * canvasView.scale}
      stroke={color}
      strokeWidth={1}
      fill="none"
      pointerEvents="none"
    />
  );
}
