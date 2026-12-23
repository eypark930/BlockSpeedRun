import { SHARE_IMAGE_SIZE, shareImage } from "@/lib/share-image";

export const alt = "BlockSpeedRun: Minecraft speedruns for every item and advancement";
export const size = SHARE_IMAGE_SIZE;
export const contentType = "image/png";

/** The share image for every page that doesn't have its own. */
export default function Image() {
  return shareImage({
    item: { name: "Golden Apple", imageUrl: null },
    label: "Any item. Any advancement.",
    title: "Race to get it fastest",
    footer: "Set a world record",
  });
}
