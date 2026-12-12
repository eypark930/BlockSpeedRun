/* eslint-disable @next/next/no-img-element -- block art comes from uploads and imported Base44 URLs */
export function BlockImage({ src, name, size = 48 }: { src: string | null; name: string; size?: number }) {
  if (!src) return <div style={{ width: size, height: size }} aria-hidden className="card" />;
  return <img src={src} alt={name} width={size} height={size} style={{ imageRendering: "pixelated" }} />;
}
