import { createSignal, onMount, createEffect, For, Show } from "solid-js";

interface CorrelationHeatmapProps {
  symbols: string[];
  matrix: number[][];
  isDark: boolean;
}

export default function CorrelationHeatmap(props: CorrelationHeatmapProps) {
  let canvasRef: HTMLCanvasElement | undefined;

  const getColor = (correlation: number, isDark: boolean): string => {
    // Map correlation [-1, 1] to color
    // -1 (negative) = red, 0 = white/gray, 1 (positive) = green

    if (isDark) {
      if (correlation > 0) {
        const intensity = Math.floor(correlation * 255);
        return `rgb(${Math.floor(intensity * 0.2)}, ${intensity}, ${Math.floor(intensity * 0.5)})`;
      } else {
        const intensity = Math.floor(Math.abs(correlation) * 255);
        return `rgb(${intensity}, ${Math.floor(intensity * 0.2)}, ${Math.floor(intensity * 0.2)})`;
      }
    } else {
      if (correlation > 0) {
        const intensity = Math.floor((1 - correlation) * 255);
        return `rgb(${intensity}, 255, ${intensity})`;
      } else {
        const intensity = Math.floor((1 - Math.abs(correlation)) * 255);
        return `rgb(255, ${intensity}, ${intensity})`;
      }
    }
  };

  const drawHeatmap = () => {
    if (!canvasRef) return;

    const ctx = canvasRef.getContext("2d");
    if (!ctx) return;

    const n = props.symbols.length;
    const cellSize = Math.min(60, Math.floor(canvasRef.width / (n + 1)));
    const labelSize = cellSize;

    canvasRef.height = (n + 1) * cellSize;
    canvasRef.width = (n + 1) * cellSize;

    ctx.clearRect(0, 0, canvasRef.width, canvasRef.height);

    // Set font
    ctx.font = `${Math.floor(cellSize * 0.25)}px monospace`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    // Draw column labels (rotated)
    ctx.save();
    for (let i = 0; i < n; i++) {
      ctx.fillStyle = props.isDark ? "#9aa4b2" : "#333";
      ctx.save();
      ctx.translate((i + 1) * cellSize + cellSize / 2, cellSize / 2);
      ctx.rotate(-Math.PI / 4);
      ctx.fillText(props.symbols[i], 0, 0);
      ctx.restore();
    }
    ctx.restore();

    // Draw row labels
    for (let i = 0; i < n; i++) {
      ctx.fillStyle = props.isDark ? "#9aa4b2" : "#333";
      ctx.textAlign = "right";
      ctx.fillText(props.symbols[i], labelSize - 5, (i + 1) * cellSize + cellSize / 2);
    }

    // Draw heatmap cells
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        const correlation = props.matrix[i][j];
        const x = (j + 1) * cellSize;
        const y = (i + 1) * cellSize;

        // Fill cell
        ctx.fillStyle = getColor(correlation, props.isDark);
        ctx.fillRect(x, y, cellSize, cellSize);

        // Draw border
        ctx.strokeStyle = props.isDark ? "#1e293b" : "#e2e8f0";
        ctx.strokeRect(x, y, cellSize, cellSize);

        // Draw correlation value
        ctx.fillStyle = Math.abs(correlation) > 0.5
          ? (props.isDark ? "#fff" : "#000")
          : (props.isDark ? "#9aa4b2" : "#666");
        ctx.textAlign = "center";
        ctx.font = `${Math.floor(cellSize * 0.3)}px monospace`;
        ctx.fillText(correlation.toFixed(2), x + cellSize / 2, y + cellSize / 2);
      }
    }
  };

  onMount(() => {
    drawHeatmap();
  });

  createEffect(() => {
    // Redraw when props change
    const _ = [props.symbols, props.matrix, props.isDark];
    drawHeatmap();
  });

  return (
    <div class="correlation-heatmap">
      <canvas
        ref={canvasRef}
        style={{
          "max-width": "100%",
          "height": "auto",
          "display": "block",
          "margin": "0 auto"
        }}
      />
    </div>
  );
}
