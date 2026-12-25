"use client";

import React, { useEffect, useRef } from "react";
import type { Shot } from "@/lib/projects";

interface LightboxProps {
  shots: Shot[];
  idx: number;
  onSelect: (idx: number) => void;
  onClose: () => void;
}

export function Lightbox({ shots, idx, onSelect, onClose }: LightboxProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const shot = shots[idx];

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    return () => {
      document.body.style.overflow = "";
      opener?.focus();
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        onSelect(Math.max(0, idx - 1));
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        onSelect(Math.min(shots.length - 1, idx + 1));
      } else if (e.key === "Tab" && dialogRef.current) {
        const buttons = dialogRef.current.querySelectorAll<HTMLElement>("button");
        const first = buttons[0];
        const last = buttons[buttons.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [idx, shots.length, onSelect, onClose]);

  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label={shot.alt}
      onClick={onClose}
      className="fixed inset-0 z-50 bg-[#04070e]/95 flex flex-col p-4 sm:p-8"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex items-center justify-between gap-4 text-[15px]"
      >
        <div className="flex flex-wrap gap-x-6 gap-y-1">
          {shots.map((s, i) => (
            <button
              key={s.id}
              type="button"
              aria-current={i === idx ? "true" : undefined}
              onClick={() => onSelect(i)}
              className={`py-1.5 border-b-2 transition-colors ${
                i === idx
                  ? "border-lantern text-ink"
                  : "border-transparent text-inkMuted hover:text-ink"
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>
        <button
          ref={closeRef}
          type="button"
          onClick={onClose}
          className="px-4 py-2 rounded-full border border-rule text-ink hover:border-inkMuted transition-colors"
        >
          Close
        </button>
      </div>
      <div className="flex-1 min-h-0 flex items-center justify-center py-5">
        <img
          key={shot.id}
          src={shot.src}
          alt={shot.alt}
          width={shot.width}
          height={shot.height}
          onClick={(e) => e.stopPropagation()}
          className="shot-enter max-w-full max-h-full w-auto h-auto object-contain rounded-[10px]"
        />
      </div>
      <p className="text-center text-[15px] text-inkMuted">{shot.caption}</p>
    </div>
  );
}
