import * as React from "react";
import { cn } from "@/lib/utils";

export interface InputProps
  extends React.InputHTMLAttributes<HTMLInputElement> {}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type = "text", ...props }, ref) => (
    <input
      ref={ref}
      type={type}
      className={cn(
        "w-full rounded-xl border-pop border-line bg-surface px-4 py-2.5 text-sm font-medium text-ink transition-shadow placeholder:text-muted focus:shadow-pop focus:outline-none",
        className,
      )}
      {...props}
    />
  ),
);

Input.displayName = "Input";

