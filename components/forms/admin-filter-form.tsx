"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";

export function AdminFilterForm({
  desktopClassName,
  activeCount = 0,
  children,
}: {
  desktopClassName: string;
  activeCount?: number;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const titleId = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const wasOpen = useRef(false);

  useEffect(() => {
    if (open) {
      wasOpen.current = true;
      const field = formRef.current?.querySelector<HTMLElement>(
        "input:not([type='hidden']), select, textarea",
      );
      field?.focus();
      const onKeyDown = (event: KeyboardEvent) => {
        if (event.key === "Escape") {
          setOpen(false);
        }
      };
      document.addEventListener("keydown", onKeyDown);
      return () => document.removeEventListener("keydown", onKeyDown);
    }

    if (wasOpen.current) {
      triggerRef.current?.focus();
    }
  }, [open]);

  const label = activeCount > 0 ? `Filters, ${activeCount} applied` : "Filters";

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        className={`admin-filter-open btn btn-soft${activeCount > 0 ? " is-active" : ""}`}
        aria-expanded={open}
        aria-controls={titleId}
        aria-label={label}
        onClick={() => setOpen((current) => !current)}
      >
        Filters
        {activeCount > 0 ? <span className="admin-filter-count">{activeCount}</span> : null}
      </button>
      {open ? (
        <button
          type="button"
          className="admin-filter-scrim"
          aria-label="Close filters"
          onClick={() => setOpen(false)}
        />
      ) : null}
      <form
        ref={formRef}
        id={titleId}
        method="get"
        className={`admin-filters ${desktopClassName}${open ? " is-open" : ""}`}
        role={open ? "dialog" : undefined}
        aria-modal={open ? true : undefined}
        aria-labelledby={open ? `${titleId}-title` : undefined}
      >
        <div className="admin-filter-head">
          <p id={`${titleId}-title`}>{label}</p>
          <button type="button" className="admin-filter-close" onClick={() => setOpen(false)}>
            Close
          </button>
        </div>
        {children}
      </form>
    </>
  );
}
