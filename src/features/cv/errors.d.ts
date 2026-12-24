export type CVErrorCode = 'invalidContact' | 'invalidYear' | 'invalidLink' | 'invalidStartMonth' | 'invalidEndMonth' | 'missingCV' | 'missingCopy';
export class CVError extends Error {
  readonly code: CVErrorCode;
  constructor(code: CVErrorCode);
}
export function cvErrorCode(error: unknown): CVErrorCode | undefined;
