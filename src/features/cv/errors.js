const messages = {
  invalidContact: 'Periksa format email atau nomor telepon.',
  invalidYear: 'Isi tahun yang valid dan tidak melebihi tahun ini.',
  invalidLink: 'Gunakan alamat HTTP atau HTTPS lengkap untuk setiap tautan.',
  invalidStartMonth: 'Isi bulan mulai untuk setiap pengalaman kerja.',
  invalidEndMonth: 'Periksa bulan selesai pada bagian Pengalaman.',
  missingCV: 'CV ini sudah tidak tersedia.',
  missingCopy: 'CV yang ingin disalin tidak tersedia.',
};

/** Stable codes localize in the UI while the default ID messages and validation stay compatible. */
export class CVError extends Error {
  constructor(code) {
    super(messages[code]);
    this.name = 'CVError';
    this.code = code;
  }
}

export function cvErrorCode(error) {
  if (!(error instanceof Error) || !('code' in error)) return undefined;
  const code = error.code;
  return typeof code === 'string' && code in messages ? code : undefined;
}
