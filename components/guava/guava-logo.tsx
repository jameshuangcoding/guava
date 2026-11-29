import Image from "next/image";

import { cn } from "@/lib/utils";

/** The guava fruit logo (public/guava-logo.png, made from app/icon.png). */
export function GuavaLogo({ className }: { className?: string }) {
  return (
    <Image
      src="/guava-logo.png"
      alt=""
      width={128}
      height={128}
      priority
      className={cn("size-7 object-contain", className)}
    />
  );
}
