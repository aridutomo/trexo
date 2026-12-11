"use client";

import { createContext, useContext, useEffect, useLayoutEffect, useRef } from "react";
import Link from "next/link";
import { ChevronRight, Home } from "lucide-react";
import { cn } from "@/lib/utils";

export interface Crumb {
  label: string;
  href?: string;
  home?: boolean;
}

/** Halaman bisa menyetel label crumb terakhir (mis. judul review yang dimuat dari API). */
export const CrumbLabelContext = createContext<(label: string | undefined) => void>(() => {});

export function useCrumbLabel(label: string | undefined) {
  const set = useContext(CrumbLabelContext);
  useEffect(() => {
    set(label);
    return () => set(undefined);
  }, [label, set]);
}

export function Breadcrumbs({ items, className }: { items: Crumb[]; className?: string }) {
  const ref = useRef<HTMLOListElement>(null);
  // Di HP jejak bisa lebih panjang dari layar: geser ke ujung agar halaman aktif terlihat.
  useLayoutEffect(() => {
    const el = ref.current;
    if (el) el.scrollLeft = el.scrollWidth;
  }, [items]);

  return (
    <nav aria-label="Breadcrumb" className={className}>
      <ol ref={ref} className="no-scrollbar flex items-center gap-0.5 overflow-x-auto whitespace-nowrap">
        {items.map((c, i) => {
          const last = i === items.length - 1;
          return (
            <li key={`${i}-${c.label}`} className="flex min-w-0 shrink-0 items-center gap-0.5">
              {i > 0 && <ChevronRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground/50" aria-hidden />}
              {c.href && !last ? (
                <Link
                  href={c.href}
                  className="flex h-8 max-w-[11rem] items-center gap-1.5 rounded-md px-1.5 text-[13px] font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground lg:h-6 lg:max-w-[16rem]"
                >
                  {c.home && <Home className="h-3.5 w-3.5 shrink-0" aria-hidden />}
                  <span className={cn("truncate", c.home && "sr-only sm:not-sr-only")}>{c.label}</span>
                </Link>
              ) : (
                <span
                  aria-current="page"
                  className="flex h-8 max-w-[14rem] items-center gap-1.5 px-1.5 text-[13px] font-semibold text-foreground lg:h-6 lg:max-w-[22rem]"
                >
                  {c.home && <Home className="h-3.5 w-3.5 shrink-0" aria-hidden />}
                  <span className="truncate">{c.label}</span>
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
