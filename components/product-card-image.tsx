"use client";

import Image from "next/image";
import { useState } from "react";

export function ProductCardImage({ src, alt }: { src?: string | null; alt: string }) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div className="product-image-fallback" role="img" aria-label={failed ? `Image unavailable for ${alt}` : alt}>
        <span aria-hidden="true">R</span>
        <small>RYZORA</small>
      </div>
    );
  }

  return (
    <Image
      src={src}
      alt={alt}
      width={600}
      height={600}
      sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
      quality={75}
      loading="lazy"
      onError={() => setFailed(true)}
    />
  );
}
