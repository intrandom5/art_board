import { forwardRef, useEffect, useMemo, useState } from "react";
import { Stage, Layer, Rect } from "react-konva";
import type Konva from "konva";
import { useBoard, MIN_SCALE, MAX_SCALE } from "../store";
import { fileToImageItem, makePatternTile } from "../utils";
import ImageNode from "./ImageNode";
import TextNode from "./TextNode";
import TapeNode from "./TapeNode";

const zoomBtn: React.CSSProperties = {
  height: 28,
  minWidth: 28,
  border: "none",
  background: "transparent",
  borderRadius: 6,
  cursor: "pointer",
  fontSize: 14,
};

const Board = forwardRef<Konva.Stage>((_props, ref) => {
  const { items, background, selectedId, view, addItem, updateItem, select, setView, toWorld } =
    useBoard();
  const [size, setSize] = useState({ w: window.innerWidth, h: window.innerHeight - 52 });

  useEffect(() => {
    const onResize = () => setSize({ w: window.innerWidth, h: window.innerHeight - 52 });
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  const tile = useMemo(() => makePatternTile(background.pattern), [background.pattern]);

  // background covers whatever part of the board is currently visible
  const bx = -view.x / view.scale;
  const by = -view.y / view.scale;
  const bw = size.w / view.scale;
  const bh = size.h / view.scale;

  const zoomBy = (mult: number) => {
    const v = useBoard.getState().view;
    const scale = Math.min(MAX_SCALE, Math.max(MIN_SCALE, v.scale * mult));
    const cx = size.w / 2;
    const cy = size.h / 2;
    const wx = (cx - v.x) / v.scale;
    const wy = (cy - v.y) / v.scale;
    setView({ scale, x: cx - wx * scale, y: cy - wy * scale });
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    const files = Array.from(e.dataTransfer.files).filter((f) => f.type.startsWith("image/"));
    const { x: baseX, y: baseY } = toWorld(e.clientX, e.clientY - 52);
    let offset = 0;
    for (const file of files) {
      addItem(await fileToImageItem(file, baseX + offset, baseY + offset));
      offset += 24;
    }
  };

  const handleWheel = (e: Konva.KonvaEventObject<WheelEvent>) => {
    e.evt.preventDefault();
    const stage = e.target.getStage();
    const pointer = stage?.getPointerPosition();
    if (!stage || !pointer) return;
    const { view: v } = useBoard.getState();
    const factor = Math.exp(-e.evt.deltaY * (e.evt.ctrlKey ? 0.01 : 0.0015));
    const scale = Math.min(MAX_SCALE, Math.max(MIN_SCALE, v.scale * factor));
    // keep the world point under the cursor fixed
    const wx = (pointer.x - v.x) / v.scale;
    const wy = (pointer.y - v.y) / v.scale;
    setView({ scale, x: pointer.x - wx * scale, y: pointer.y - wy * scale });
  };

  const syncPan = (e: Konva.KonvaEventObject<DragEvent>) => {
    if (e.target !== e.target.getStage()) return; // item drag, not a pan
    setView({ ...useBoard.getState().view, x: e.target.x(), y: e.target.y() });
  };

  return (
    <div
      onDrop={handleDrop}
      onDragOver={(e) => e.preventDefault()}
      style={{ width: "100%", height: "100%", position: "relative" }}
    >
      <Stage
        ref={ref}
        width={size.w}
        height={size.h}
        x={view.x}
        y={view.y}
        scaleX={view.scale}
        scaleY={view.scale}
        draggable
        onWheel={handleWheel}
        onDragMove={syncPan}
        onDragEnd={syncPan}
        onMouseDown={(e) => {
          if (e.target === e.target.getStage()) select(null);
        }}
      >
        <Layer listening={false}>
          <Rect x={bx} y={by} width={bw} height={bh} fill={background.color} />
          {tile && (
            <Rect
              x={bx}
              y={by}
              width={bw}
              height={bh}
              fillPatternImage={tile as unknown as HTMLImageElement}
              fillPatternRepeat="repeat"
            />
          )}
        </Layer>
        <Layer>
          {items.map((item) => {
            const common = {
              isSelected: item.id === selectedId,
              onSelect: () => select(item.id),
              onChange: (patch: Partial<typeof item>) => updateItem(item.id, patch),
            };
            if (item.type === "image")
              return <ImageNode key={item.id} {...common} image={item} />;
            if (item.type === "tape")
              return <TapeNode key={item.id} {...common} item={item} />;
            return <TextNode key={item.id} {...common} item={item} />;
          })}
        </Layer>
      </Stage>
      <div
        style={{
          position: "absolute",
          right: 12,
          bottom: 12,
          display: "flex",
          alignItems: "center",
          gap: 4,
          padding: 4,
          background: "#fff",
          border: "0.5px solid rgba(0,0,0,0.15)",
          borderRadius: 8,
          boxShadow: "0 2px 8px rgba(0,0,0,0.1)",
          userSelect: "none",
        }}
      >
        <button style={zoomBtn} onClick={() => zoomBy(1 / 1.25)} title="축소">
          −
        </button>
        <button
          style={{ ...zoomBtn, width: 56 }}
          onClick={() => setView({ x: 0, y: 0, scale: 1 })}
          title="원래 크기·위치로"
        >
          {Math.round(view.scale * 100)}%
        </button>
        <button style={zoomBtn} onClick={() => zoomBy(1.25)} title="확대">
          ＋
        </button>
      </div>
    </div>
  );
});

Board.displayName = "Board";
export default Board;
