// Leaf module: LIMITS first, and the only import is pdfMessages, which never imports this file back.
const MiB = 1024 * 1024;
export const LIMITS = {
  files: 12, fileBytes: 25 * MiB, inputBytes: 50 * MiB,
  pages: 300, splitFiles: 20, outputBytes: 60 * MiB,
  rasterPages: 60, rasterFileBytes: 15 * MiB,
  rasterPixels: 4_000_000, rasterDimension: 4096, rasterTotalPixels: 120_000_000,
  rasterInternalBytes: 16 * MiB, rasterEncodedBytes: 32 * MiB,
} as const;

import { pdfMessage } from './pdfMessages';

export type Preset = 'sharp' | 'balanced' | 'small';
export type PdfJob =
  | { kind: 'inspect'; files: File[] }
  | { kind: 'merge'; files: File[] }
  | { kind: 'extract'; files: File[]; selection: string; order?:number[] }
  | { kind: 'split'; files: File[]; selection: string; groups?:number[][] }
  | { kind: 'compress'; files: File[]; preset: Preset };
export type PdfOutput = { name: string; bytes: Uint8Array<ArrayBuffer> };
export type PdfInput = { name: string; pages: number };
export type PdfResult = {type:'complete';outputs:PdfOutput[];preview?:{page:number;image:Blob}[]} | {type:'inspected';inputs:PdfInput[]};
export type Report = (message: string) => void;

export function validateFiles(files: readonly { size: number }[]) {
  if (!files.length || files.length > LIMITS.files) throw new Error(pdfMessage('fileCount', { files: LIMITS.files }));
  let total = 0;
  for (const { size } of files) {
    if (size <= 0) throw new Error(pdfMessage('emptyFile'));
    if (size > LIMITS.fileBytes) throw new Error(pdfMessage('fileTooLarge', { size: LIMITS.fileBytes / MiB }));
    total += size;
  }
  if (total > LIMITS.inputBytes) throw new Error(pdfMessage('totalTooLarge', { size: LIMITS.inputBytes / MiB }));
}
