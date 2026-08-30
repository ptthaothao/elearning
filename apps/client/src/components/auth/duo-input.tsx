import type { InputHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

interface DuoInputProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
}

export function DuoInput({ label, id, className, ...props }: DuoInputProps) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="font-sans text-sm font-semibold text-foreground">
        {label}
      </label>
      <input
        id={id}
        className={cn(
          "rounded-xl border-2 border-border bg-white px-4 py-3 font-sans text-base outline-none transition-colors focus:border-brand",
          className,
        )}
        {...props}
      />
    </div>
  );
}
