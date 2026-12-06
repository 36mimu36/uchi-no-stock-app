/** Cheap guards so we do not call Vision on tiny / blank-looking uploads. */

export const RECEIPT_MIN_BYTES = 4_096;
export const RECEIPT_MIN_EDGE = 200;

export type ReceiptImageGuard =
  | { ok: true }
  | { ok: false; error: string };

const TOO_SMALL =
  "画像が小さすぎるか、レシートとして読めません。明るい場所でもう一度はっきり撮ってください。";

/** Read width/height from JPEG SOF0/SOF2 without dependencies. */
export function jpegDimensions(buffer: Buffer): { width: number; height: number } | null {
  if (buffer.length < 4 || buffer[0] !== 0xff || buffer[1] !== 0xd8) return null;
  let i = 2;
  while (i + 9 < buffer.length) {
    if (buffer[i] !== 0xff) {
      i += 1;
      continue;
    }
    const marker = buffer[i + 1]!;
    if (marker === 0xd9 || marker === 0xda) break;
    const len = buffer.readUInt16BE(i + 2);
    if (len < 2 || i + 2 + len > buffer.length) return null;
    // SOF0 / SOF2 baseline & progressive
    if (marker === 0xc0 || marker === 0xc2) {
      const height = buffer.readUInt16BE(i + 5);
      const width = buffer.readUInt16BE(i + 7);
      if (width > 0 && height > 0) return { width, height };
      return null;
    }
    i += 2 + len;
  }
  return null;
}

/** IHDR width/height for PNG. */
export function pngDimensions(buffer: Buffer): { width: number; height: number } | null {
  if (buffer.length < 24) return null;
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  if (!buffer.subarray(0, 8).equals(sig)) return null;
  if (buffer.toString("ascii", 12, 16) !== "IHDR") return null;
  const width = buffer.readUInt32BE(16);
  const height = buffer.readUInt32BE(20);
  if (width > 0 && height > 0) return { width, height };
  return null;
}

export function guardReceiptImage(input: {
  mediaType: string;
  buffer: Buffer;
}): ReceiptImageGuard {
  if (input.buffer.length === 0) {
    return { ok: false, error: "画像を読み取れませんでした。もう一度撮影してください。" };
  }
  if (input.buffer.length < RECEIPT_MIN_BYTES) {
    return { ok: false, error: TOO_SMALL };
  }

  const mt = input.mediaType.toLowerCase().split(";")[0]?.trim() ?? "";
  const dims =
    mt === "image/jpeg" || mt === "image/jpg"
      ? jpegDimensions(input.buffer)
      : mt === "image/png"
        ? pngDimensions(input.buffer)
        : null;

  if (dims && (dims.width < RECEIPT_MIN_EDGE || dims.height < RECEIPT_MIN_EDGE)) {
    return { ok: false, error: TOO_SMALL };
  }

  return { ok: true };
}
