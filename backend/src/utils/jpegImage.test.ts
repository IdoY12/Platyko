import { describe, expect, it } from "vitest";
import { inspectJpeg } from "./jpegImage.js";

const segment = (marker: number, payload: number[]) => [0xff, marker, (payload.length + 2) >> 8, (payload.length + 2) & 0xff, ...payload];
const startOfFrame = (width: number, height: number) => segment(0xc0, [8, height >> 8, height & 0xff, width >> 8, width & 0xff, 1, 1, 0x11, 0]);
const exif = segment(0xe1, [0x45, 0x78, 0x69, 0x66, 0, 0, 1, 2, 3]);
const jfif = segment(0xe0, [0x4a, 0x46, 0x49, 0x46, 0, 1, 1, 0, 0, 1, 0, 1, 0, 0]);
const scan = [...segment(0xda, [1, 1, 0, 0, 0x3f, 0]), 0x12, 0x34, 0x56];
const jpeg = (...parts: number[][]) => Buffer.from([0xff, 0xd8, ...parts.flat(), 0xff, 0xd9]);

describe("inspectJpeg", () => {
  it("reads the size and drops the EXIF block (location and camera data)", () => {
    const inspected = inspectJpeg(jpeg(jfif, exif, startOfFrame(640, 480), scan));
    expect(inspected).toMatchObject({ width: 640, height: 480 });
    expect(inspected?.stripped).toEqual(jpeg(jfif, startOfFrame(640, 480), scan));
  });

  it("refuses bytes that only start like a JPEG", () => {
    expect(inspectJpeg(Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00]))).toBeNull();
    expect(inspectJpeg(jpeg(jfif, scan))).toBeNull();
    expect(inspectJpeg(Buffer.from([0xff, 0xd8, ...jfif, ...startOfFrame(10, 10), ...scan]))).toBeNull();
    expect(inspectJpeg(Buffer.from("<svg></svg>"))).toBeNull();
  });

  it("refuses a segment that claims more bytes than the file holds", () => {
    expect(inspectJpeg(jpeg([0xff, 0xe0, 0x7f, 0xff, 1, 2], startOfFrame(10, 10), scan))).toBeNull();
  });
});
