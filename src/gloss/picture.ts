import {
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  RGBAFormat,
  UnsignedByteType,
} from "three/webgpu";

export type Pen = CanvasRenderingContext2D;

export function mapOf(
  data: Uint8Array | Uint8ClampedArray,
  wide: number,
  high = wide,
): DataTexture {
  const map = new DataTexture(data, wide, high, RGBAFormat, UnsignedByteType);
  map.magFilter = LinearFilter;
  map.minFilter = LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.anisotropy = 4;
  map.needsUpdate = true;
  return map;
}

export function pictured(wide: number, high: number, draw: (pen: Pen) => void): DataTexture {
  const canvas = document.createElement("canvas");
  canvas.width = wide;
  canvas.height = high;
  const pen = canvas.getContext("2d", { willReadFrequently: true })!;
  draw(pen);
  const map = mapOf(pen.getImageData(0, 0, wide, high).data, wide, high);
  map.colorSpace = "srgb";
  return map;
}
