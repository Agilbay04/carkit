// Interface-ready limit values, derived from the real LIMITS and the real target so the help text cannot drift from the code.
import { formatLimitText } from './pdfMessages';
import { LIMITS } from './pdfPolicy';
import { TARGET_BYTES } from './pdfRasterPolicy';

export const LIMIT_TEXT = formatLimitText(LIMITS, TARGET_BYTES);
