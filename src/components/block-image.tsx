/* eslint-disable @next/next/no-img-element -- tiny pixel-art icons; next/image would blur and resize them */
import { Box } from "lucide-react";
import { blockArt } from "@/lib/sprites";

type Size = "sm" | "md" | "base" | "lg";

/** An item's icon in an inventory-style slot. */
export function BlockImage({
  src,
  name,
  size = "base",
}: {
  src: string | null;
  name: string;
  size?: Size;
}) {
  const art = blockArt({ name, imageUrl: src });
  const cls = `slot${size === "base" ? "" : ` slot-${size}`}`;
  return (
    <span className={art ? cls : `${cls} slot-empty`}>
      {art ? <img src={art} alt="" loading="lazy" decoding="async" /> : <Box aria-hidden size={20} />}
    </span>
  );
}
