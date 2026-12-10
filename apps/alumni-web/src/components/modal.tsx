"use client";
// The prototype's .modal / .mbox overlay (a bottom sheet on phones). Esc and the backdrop close it.
// Rendered into <body>: inside a card that moves on hover (transform), position:fixed would be
// relative to the card, and hovering the overlay would toggle that transform, so it flickered.
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Ic } from "./icons";

export function Modal({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: React.ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  useEffect(() => { closeRef.current = onClose; });
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement as HTMLElement | null;
    box.current?.querySelector<HTMLElement>("button,a,input")?.focus();
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") closeRef.current(); };
    document.addEventListener("keydown", k);
    return () => { document.removeEventListener("keydown", k); prev?.focus(); };
  }, [open]);
  if (!open || !mounted) return null;
  return createPortal(
    <div className="modal" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="mbox" role="dialog" aria-modal="true" aria-label={title} ref={box}>
        <div className="grab" />
        {children}
      </div>
    </div>,
    document.body,
  );
}
export const CloseBtn = ({ onClose }: { onClose: () => void }) => <button type="button" className="btn ghost sm" onClick={onClose} aria-label="ปิด"><Ic n="x" /></button>;
