"use client";

import { InfoIcon } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

// A small "i" button that opens a short explanation.
export function Info({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <Popover>
      <PopoverTrigger
        aria-label={label}
        className="inline-flex size-6 items-center justify-center rounded-full text-neutral-500 outline-none hover:text-neutral-950 focus-visible:ring-2 focus-visible:ring-neutral-400"
      >
        <InfoIcon className="size-4" />
      </PopoverTrigger>
      <PopoverContent align="start" className="w-64 text-sm leading-relaxed text-neutral-700">
        {children}
      </PopoverContent>
    </Popover>
  );
}
