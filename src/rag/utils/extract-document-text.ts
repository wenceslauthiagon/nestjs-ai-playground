import { PDFParse } from 'pdf-parse';
import type { RagUploadedFile } from '../interfaces/rag.service.interface';

export async function extractDocumentText(
  file: RagUploadedFile,
  extension: string,
): Promise<string> {
  if (extension !== 'pdf') return file.buffer.toString('utf8');

  const parser = new PDFParse({ data: file.buffer });
  try {
    return (await parser.getText()).text;
  } finally {
    await parser.destroy();
  }
}
