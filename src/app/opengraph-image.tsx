import { SHARE_IMAGE_SIZE, shareImage } from "@/lib/share-image";

export const alt = "BlockSpeedRun: Minecraft item speedruns";
export const size = SHARE_IMAGE_SIZE;
export const contentType = "image/png";

/** The share image for every page that doesn't have its own. */
export default function Image() {
  return shareImage({
    item: { name: "Golden Apple", imageUrl: null },
    label: "Any block. Any item.",
    title: "Race to get it fastest",
    footer: "Set a world record",
  });
}
