import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

export const buttonStyles = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl border-pop border-line text-sm font-bold shadow-pop transition-[transform,box-shadow,background-color] duration-100 hover:-translate-x-px hover:-translate-y-px hover:shadow-pop-lg active:translate-x-[3px] active:translate-y-[3px] active:shadow-none focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-pop-yellow disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      variant: {
        default: "bg-primary text-pure-white",
        destructive: "bg-pop-red text-pure-white",
        outline: "bg-surface text-ink hover:bg-tint-yellow",
        secondary: "bg-tint-peach text-ink",
        ghost:
          "border-transparent bg-transparent text-ink/75 shadow-none hover:translate-x-0 hover:translate-y-0 hover:bg-ink/5 hover:text-ink hover:shadow-none active:translate-x-0 active:translate-y-0",
        link: "border-transparent bg-transparent text-accent underline-offset-4 shadow-none hover:translate-x-0 hover:translate-y-0 hover:underline hover:shadow-none active:translate-x-0 active:translate-y-0",
      },
      size: {
        default: "h-11 px-6 py-2",
        sm: "h-9 rounded-lg px-4",
        lg: "h-12 rounded-xl px-8 text-base",
        icon: "h-10 w-10",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
);

export type ButtonStylesProps = VariantProps<typeof buttonStyles>;

export { cn };
