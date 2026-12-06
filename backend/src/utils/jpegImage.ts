const START_OF_IMAGE = 0xd8;
const END_OF_IMAGE = 0xd9;
const START_OF_SCAN = 0xda;
/** Frame headers that carry the image size (SOF0-SOF15 without DHT, JPG and DAC). */
const isStartOfFrame = (marker: number) => marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc;
/** EXIF and XMP (APP1), IPTC (APP13) and comments: camera, location and author data, never needed to show a photo. */
const isPersonalMetadata = (marker: number) => marker === 0xe1 || marker === 0xed || marker === 0xfe;

export type InspectedJpeg = { width: number; height: number; stripped: Buffer };

/**
 * Checks that the bytes are a whole JPEG (start and end markers, well-formed segments up to the
 * scan, a frame header) and returns its size and a copy without personal metadata. Null for
 * anything else, whatever the first bytes claim (L-4).
 */
export function inspectJpeg(bytes: Buffer): InspectedJpeg | null {
  const length = bytes.length;
  if (length < 4 || bytes[0] !== 0xff || bytes[1] !== START_OF_IMAGE || bytes[length - 2] !== 0xff || bytes[length - 1] !== END_OF_IMAGE) return null;
  const kept: Buffer[] = [bytes.subarray(0, 2)];
  let size: { width: number; height: number } | null = null;
  let offset = 2;
  while (offset + 4 <= length) {
    if (bytes[offset] !== 0xff) return null;
    const marker = bytes[offset + 1];
    if (marker === 0xff) {
      offset += 1;
      continue;
    }
    if (marker === START_OF_SCAN) {
      if (!size) return null;
      kept.push(bytes.subarray(offset));
      return { ...size, stripped: Buffer.concat(kept) };
    }
    const segmentLength = bytes.readUInt16BE(offset + 2);
    if (segmentLength < 2 || offset + 2 + segmentLength > length) return null;
    if (isStartOfFrame(marker)) {
      if (segmentLength < 7) return null;
      size = { height: bytes.readUInt16BE(offset + 5), width: bytes.readUInt16BE(offset + 7) };
    }
    if (!isPersonalMetadata(marker)) kept.push(bytes.subarray(offset, offset + 2 + segmentLength));
    offset += 2 + segmentLength;
  }
  return null;
}
