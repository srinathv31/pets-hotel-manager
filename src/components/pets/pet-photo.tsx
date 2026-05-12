"use client";

import Image from "next/image";

export function PetPhoto({
  src,
  alt,
  fallbackInitials,
}: {
  src: string | null;
  alt: string;
  fallbackInitials: string;
}) {
  if (!src) {
    return (
      <div
        role="img"
        aria-label={alt}
        className="bg-secondary text-muted-foreground flex aspect-square w-full items-center justify-center rounded-md font-serif text-3xl"
      >
        {fallbackInitials}
      </div>
    );
  }
  return (
    <Image
      src={src}
      alt={alt}
      width={400}
      height={400}
      className="aspect-square w-full rounded-md object-cover"
      unoptimized
    />
  );
}
