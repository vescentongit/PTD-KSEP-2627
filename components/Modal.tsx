import { useLayoutEffect, useRef, type ReactNode } from "react";
import { X } from "lucide-react";
export function Modal({
  close,
  children,
  className,
}: {
  close: () => void;
  children: ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  function dismiss() {
    const dialog = ref.current;
    if (!dialog || className !== "mentor-dialog" ||
        !matchMedia("(max-width: 540px) and (prefers-reduced-motion: no-preference)").matches) {
      close();
      return;
    }
    const slide = dialog.animate([{ transform: "translateY(100%)" }], {
      duration: 200, easing: "ease-in", fill: "forwards",
    });
    slide.onfinish = close;
  }
  useLayoutEffect(() => {
    const d = ref.current!;
    d.showModal();
    return () => d.close();
  }, []);
  return (
    <dialog
      className={className}
      ref={ref}
      aria-labelledby="dialog-title"
      onCancel={(event) => {
        event.preventDefault();
        dismiss();
      }}
      onClick={(e) => {
        if (e.target === ref.current) dismiss();
      }}
    >
      <div className="modal">
        <button className="icon close" aria-label="Close" onClick={dismiss}>
          <X />
        </button>
        {children}
      </div>
    </dialog>
  );
}
