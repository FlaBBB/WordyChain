import { MIN_DESKTOP_HEIGHT, MIN_DESKTOP_WIDTH } from "@wordychainid/shared";

export function isSupportedDesktopViewport(width: number, height: number): boolean {
  return width >= MIN_DESKTOP_WIDTH && height >= MIN_DESKTOP_HEIGHT;
}

interface MobileDeviceSignal {
  hasCoarsePointer: boolean;
  hasHover: boolean;
  maxTouchPoints: number;
  userAgent: string;
}

export function isBlockedMobileDevice(input: MobileDeviceSignal): boolean {
  const matchesMobileUserAgent = /android|iphone|ipad|ipod|mobile/i.test(input.userAgent);
  const isTouchFirstDevice = input.hasCoarsePointer && !input.hasHover && input.maxTouchPoints > 0;

  return matchesMobileUserAgent || isTouchFirstDevice;
}
