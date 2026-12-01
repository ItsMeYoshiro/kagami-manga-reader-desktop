export type CaptureRegion = { x: number; y: number; width: number; height: number }

/** Only a reasonable visible rectangle inside the reader can be captured. */
export function isValidCaptureRegion(rect: CaptureRegion | null, width: number, height: number): boolean {
  return !!rect && Object.values(rect).every((value) => Number.isInteger(value)) &&
    rect.x >= 0 && rect.y >= 0 && rect.width >= 50 && rect.height >= 50 &&
    rect.width <= 4096 && rect.height <= 4096 &&
    rect.x + rect.width <= width && rect.y + rect.height <= height
}
