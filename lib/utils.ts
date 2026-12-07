import { type ClassValue, clsx } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

// Escalas customizadas do tailwind.config: sem isso o twMerge acha que
// `border-pop` é cor e descarta a espessura ao combinar com `border-line`.
const twMerge = extendTailwindMerge({
  extend: {
    classGroups: {
      "border-w": [{ border: ["pop"] }],
      "border-w-x": [{ "border-x": ["pop"] }],
      "border-w-y": [{ "border-y": ["pop"] }],
      "border-w-t": [{ "border-t": ["pop"] }],
      "border-w-r": [{ "border-r": ["pop"] }],
      "border-w-b": [{ "border-b": ["pop"] }],
      "border-w-l": [{ "border-l": ["pop"] }],
      rounded: [{ rounded: ["pop"] }],
      shadow: [{ shadow: ["pop", "pop-sm", "pop-lg"] }],
    },
  },
});

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
