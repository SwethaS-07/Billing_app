"use client";

import { useState } from "react";
import Image, { type ImageProps } from "next/image";

type Props = Omit<ImageProps, "onError" | "src" | "unoptimized"> & {
  src: string;
};

export function ProductImage({
  src,
  alt,
  className,
  fill,
  style,
  ...imageProps
}: Props) {
  const [failedSrc, setFailedSrc] = useState<string>();

  if (failedSrc === src) {
    return (
      <div
        role="img"
        aria-label={alt || "Product image unavailable"}
        className={className}
        style={{
          ...style,
          ...(fill ? { position: "absolute", inset: 0 } : {}),
          display: "grid",
          placeItems: "center",
          backgroundColor: "#f2f1ef",
        }}
      >
        <svg
          aria-hidden="true"
          width="32"
          height="32"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
        >
          <rect x="3" y="3" width="18" height="18" rx="2" />
          <circle cx="8.5" cy="8.5" r="1.5" />
          <path d="m21 15-5-5L5 21" />
        </svg>
      </div>
    );
  }

  return (
    <Image
      {...imageProps}
      src={src}
      alt={alt}
      className={className}
      fill={fill}
      style={style}
      unoptimized
      onError={() => setFailedSrc(src)}
    />
  );
}
