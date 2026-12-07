import * as React from "react";
import { cn } from "@/lib/utils";

type Variant = "primary" | "secondary" | "ghost" | "outline";
type Size = "default" | "sm" | "lg" | "icon";

const baseClasses =
  "inline-flex items-center justify-center gap-2 rounded-xl border-pop border-line font-bold transition-[transform,box-shadow,background-color] duration-100 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-pop-yellow disabled:pointer-events-none disabled:opacity-60";

const pressClasses =
  "shadow-pop hover:-translate-x-px hover:-translate-y-px hover:shadow-pop-lg active:translate-x-[3px] active:translate-y-[3px] active:shadow-none";

const variantClasses: Record<Variant, string> = {
  primary: `bg-primary text-pure-white ${pressClasses}`,
  secondary: `bg-tint-peach text-ink ${pressClasses}`,
  ghost: "border-transparent bg-transparent text-ink hover:bg-ink/5",
  outline: `bg-surface text-ink hover:bg-tint-yellow ${pressClasses}`,
};

const sizeClasses: Record<Size, string> = {
  default: "px-5 py-2.5 text-sm",
  sm: "px-4 py-2 text-xs",
  lg: "px-7 py-3 text-base",
  icon: "h-11 w-11",
};

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  asChild?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    { className, variant = "primary", size = "default", asChild, ...props },
    ref,
  ) => {
    const classes = cn(
      baseClasses,
      variantClasses[variant],
      sizeClasses[size],
      className,
    );

    if (asChild && React.isValidElement(props.children)) {
      return React.cloneElement(props.children, {
        className: cn(classes, props.children.props.className),
      });
    }

    return (
      <button ref={ref} className={classes} {...props}>
        {props.children}
      </button>
    );
  },
);

Button.displayName = "Button";

export function buttonStyles({
  variant = "primary",
  size = "default",
  className,
}: {
  variant?: Variant;
  size?: Size;
  className?: string;
} = {}) {
  return cn(
    baseClasses,
    variantClasses[variant],
    sizeClasses[size],
    className,
  );
}

