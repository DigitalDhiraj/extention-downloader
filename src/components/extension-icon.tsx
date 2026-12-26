"use client";

import Image from "next/image";
import { useState } from "react";

type Props = {
  src: string | null;
  name: string;
  size: number;
  /** Fill the parent's width instead of using a fixed size. */
  fluid?: boolean;
};

/** The store's icon, or the first letter of the name when there isn't one. */
export function ExtensionIcon({ src, name, size, fluid = false }: Props) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  const box = fluid ? { width: "100%", height: "auto", aspectRatio: 1 } : { width: size, height: size };

  if (!src || src === failedSrc) {
    return (
      <span
        aria-hidden="true"
        className="grid shrink-0 place-items-center rounded-lg bg-mint font-display font-bold text-ink"
        style={{ ...box, fontSize: size * 0.48 }}
      >
        {name.trim().charAt(0).toUpperCase() || "?"}
      </span>
    );
  }
  return (
    <Image
      src={src}
      alt=""
      width={size}
      height={size}
      unoptimized
      referrerPolicy="no-referrer"
      onError={() => setFailedSrc(src)}
      className="shrink-0 object-contain"
      style={box}
    />
  );
}
