import { existsSync } from "node:fs";
import path from "node:path";
import { readMp4Duration } from "./mp4-duration";
import { featuredShowreel, type GalleryMedia } from "./projects";

export function hasPublicAsset(src: string) {
  return existsSync(path.join(process.cwd(), "public", src));
}

export function withMediaAvailability<T extends GalleryMedia>(item: T) {
  return {
    ...item,
    videoAvailable: Boolean(item.videoSrc && hasPublicAsset(item.videoSrc)),
    posterAvailable: hasPublicAsset(item.posterSrc),
  };
}

export function getShowreel() {
  return {
    ...withMediaAvailability(featuredShowreel),
    duration: readMp4Duration(featuredShowreel.videoSrc),
  };
}
