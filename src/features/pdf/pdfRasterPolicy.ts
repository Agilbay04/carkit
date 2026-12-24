import { pdfMessage } from './pdfMessages';
import { LIMITS, type Preset } from './pdfPolicy';

export const TARGET_BYTES = 500_000;
export const PRESETS = {
  sharp: { label: 'Tajam', dpi: 144, quality: .82 },
  balanced: { label: 'Seimbang', dpi: 108, quality: .68 },
  small: { label: 'Kecil', dpi: 72, quality: .48 },
} satisfies Record<Preset, { label: string; dpi: number; quality: number }>;

export function compressionResult(inputBytes: number, outputBytes: number) {
  return { underTarget: outputBytes < TARGET_BYTES, smaller: outputBytes < inputBytes };
}

export function rasterScale(width: number, height: number, preset: { dpi: number }) {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    throw new Error(pdfMessage('badDimensions'));
  }
  const scale = Math.min(
    preset.dpi / 72,
    LIMITS.rasterDimension / Math.max(width, height),
    Math.sqrt((LIMITS.rasterPixels - 2 * LIMITS.rasterDimension) / width / height),
  );
  if (!Number.isFinite(scale) || scale <= 0 || width * scale < 1 || height * scale < 1) {
    throw new Error(pdfMessage('badProportions'));
  }
  return scale;
}
export function rasterSize(width:number,height:number,preset:{dpi:number;quality:number}){
 const base=rasterScale(width,height,preset);
 const w=Math.max(1,Math.round(width*base)),h=Math.max(1,Math.round(height*base));
 const shrink=Math.min(1,4096/Math.max(w,h),Math.sqrt((4_000_000-8192)/(w*h)));
 return {width:Math.max(1,Math.floor(w*shrink)),height:Math.max(1,Math.floor(h*shrink))};
}