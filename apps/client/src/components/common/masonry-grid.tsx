"use client";

import { Children, type ReactNode, useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

/** Keeps source and keyboard order while packing naturally sized cards into rows. */
export function MasonryGrid({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  const gridRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const grid = gridRef.current;
    if (!grid) return;
    const contents = Array.from(
      grid.children,
      (item) => item.firstElementChild as HTMLElement
    );
    const measure = (items: HTMLElement[]) => {
      const gap = parseFloat(getComputedStyle(grid).columnGap) || 0;
      const spans = items.map((content) => ({
        item: content.parentElement,
        span: `span ${Math.max(1, Math.ceil(content.getBoundingClientRect().height + gap))}`,
      }));
      for (const { item, span } of spans) {
        if (item && item.style.gridRowEnd !== span)
          item.style.gridRowEnd = span;
      }
    };

    const observer = new ResizeObserver((entries) => {
      measure(entries.map((entry) => entry.target as HTMLElement));
    });
    contents.forEach((content) => {
      observer.observe(content);
    });
    measure(contents);
    grid.style.gridAutoRows = "1px";
    return () => observer.disconnect();
  }, [children]);

  return (
    <div
      ref={gridRef}
      className={cn(
        "grid grid-cols-2 items-start gap-x-4 sm:gap-x-5 md:grid-cols-3 xl:grid-cols-4",
        className
      )}
    >
      {Children.map(children, (child) => (
        <div className="min-w-0">
          <div>{child}</div>
        </div>
      ))}
    </div>
  );
}
