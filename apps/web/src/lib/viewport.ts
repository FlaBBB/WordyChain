import { MIN_DESKTOP_HEIGHT, MIN_DESKTOP_WIDTH } from "@wordychainid/shared";

export function isSupportedDesktopViewport(width: number, height: number): boolean {
  return width >= MIN_DESKTOP_WIDTH && height >= MIN_DESKTOP_HEIGHT;
}
