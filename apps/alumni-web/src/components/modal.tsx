"use client";
// The prototype's .modal / .mbox overlay (a bottom sheet on phones). Esc and the backdrop close it.
import { useEffect, useRef } from "react";
import { Ic } from "./icons";

export function Modal({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: React.ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement as HTMLElement | null;
    box.current?.querySelector<HTMLElement>("button,a,input")?.focus();
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", k);
    return () => { document.removeEventListener("keydown", k); prev?.focus(); };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="modal" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="mbox" role="dialog" aria-modal="true" aria-label={title} ref={box}>
        <div className="grab" />
        {children}
      </div>
    </div>
  );
}
export const CloseBtn = ({ onClose }: { onClose: () => void }) => <button type="button" className="btn ghost sm" onClick={onClose} aria-label="ปิด"><Ic n="x" /></button>;
