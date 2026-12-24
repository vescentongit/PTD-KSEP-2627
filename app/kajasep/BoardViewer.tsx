import Image from "next/image";
import { Minus, Plus, RotateCcw, X } from "lucide-react";
import { useLayoutEffect, useRef } from "react";
import { TransformComponent, TransformWrapper } from "react-zoom-pan-pinch";

export default function BoardViewer({
  src,
  close,
}: {
  src: string;
  close: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const viewer = ref.current!;
    viewer.showModal();
    return () => viewer.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className="board-viewer"
      aria-label="Moodboard"
      onCancel={close}
    >
      <TransformWrapper maxScale={6}>
        {({ zoomIn, zoomOut, resetTransform }) => (
          <>
            <button
              className="exit-viewer"
              aria-label="Close moodboard"
              onClick={close}
            >
              <X />
            </button>
            <TransformComponent
              wrapperStyle={{ width: "100%", height: "100%" }}
              contentStyle={{ width: "100%", height: "100%" }}
            >
              <Image
                alt="Moodboard"
                src={src}
                fill
                unoptimized
                draggable={false}
                style={{ objectFit: "contain" }}
              />
            </TransformComponent>
            <div className="zoom-actions">
              <button aria-label="Zoom out" onClick={() => zoomOut()}>
                <Minus />
              </button>
              <button aria-label="Reset zoom" onClick={() => resetTransform()}>
                <RotateCcw size={20} />
              </button>
              <button aria-label="Zoom in" onClick={() => zoomIn()}>
                <Plus />
              </button>
            </div>
          </>
        )}
      </TransformWrapper>
    </dialog>
  );
}
