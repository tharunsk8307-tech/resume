import mammoth from 'mammoth';
import { PDFParse } from 'pdf-parse';
import path from 'path';

export const MAX_RESUME_FILE_BYTES = 5 * 1024 * 1024; // 5 MB

const ALLOWED_EXTENSIONS = new Set(['.pdf', '.docx', '.txt']);

function isPdfBuffer(buf: Buffer): boolean {
  return buf.length >= 5 && buf.subarray(0, 5).toString('ascii') === '%PDF-';
}

function isZipBuffer(buf: Buffer): boolean {
  return (
    buf.length >= 4 &&
    buf[0] === 0x50 &&
    buf[1] === 0x4b &&
    buf[2] === 0x03 &&
    buf[3] === 0x04
  );
}

function stripPdfPageMarkers(raw: string): string {
  return raw
    .replace(/^[ \t]*[-–—]{1,3}[ \t]*\d+[ \t]+of[ \t]+\d+[ \t]*[-–—]{1,3}[ \t]*$/gim, '')
    .replace(/[ \t]*--[ \t]*\d+[ \t]+of[ \t]+\d+[ \t]*--[ \t]*/gi, '\n');
}

function normalizeExtractedText(raw: string): string {
  return raw
    .replace(/\r\n/g, '\n')
    .replace(/\u0000/g, '')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .slice(0, 30000);
}

export interface ExtractedResumeText {
  text: string;
  fileType: 'pdf' | 'docx' | 'txt';
  charCount: number;
  originalName: string;
}

export async function extractResumeFileText(
  buffer: Buffer,
  originalName: string,
  mimeType: string,
): Promise<ExtractedResumeText> {
  if (!buffer || buffer.length === 0) {
    throw new Error('Uploaded file is empty.');
  }
  if (buffer.length > MAX_RESUME_FILE_BYTES) {
    throw new Error('File is too large. Please upload a PDF, DOCX, or TXT file under 5 MB.');
  }

  const ext = path.extname(originalName || '').toLowerCase();
  const normalizedMime = (mimeType || '').toLowerCase();

  if (!ALLOWED_EXTENSIONS.has(ext)) {
    throw new Error('Unsupported file type. Please upload a .pdf, .docx, or .txt resume.');
  }

  let extracted = '';
  let fileType: 'pdf' | 'docx' | 'txt' = 'txt';

  if (ext === '.pdf' || normalizedMime === 'application/pdf') {
    fileType = 'pdf';
    if (!isPdfBuffer(buffer)) {
      throw new Error('Invalid PDF file. Please check the file and try again.');
    }
    const parser = new PDFParse({ data: buffer });
    try {
      const result = await parser.getText();
      extracted = stripPdfPageMarkers(result?.text ?? '');
    } finally {
      await parser.destroy().catch(() => {});
    }
  } else if (
    ext === '.docx' ||
    normalizedMime === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ) {
    fileType = 'docx';
    if (!isZipBuffer(buffer)) {
      throw new Error('Invalid DOCX file. Please upload a valid Microsoft Word (.docx) document.');
    }
    const result = await mammoth.extractRawText({ buffer });
    extracted = result?.value ?? '';
  } else {
    fileType = 'txt';
    extracted = buffer.toString('utf8');
  }

  const clean = normalizeExtractedText(extracted);
  if (clean.length < 40) {
    throw new Error(
      'Could not extract enough text from this file. If it is a scanned or image-only PDF, export a text-based PDF, DOCX, or paste the resume text directly.',
    );
  }

  return {
    text: clean,
    fileType,
    charCount: clean.length,
    originalName: path.basename(originalName || `resume.${fileType}`).slice(0, 120),
  };
}
