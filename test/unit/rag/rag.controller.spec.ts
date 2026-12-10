import { BadRequestException } from '@nestjs/common';
import { RagController } from '../../../src/rag/rag.controller';
import { RagService } from '../../../src/rag/rag.service';
import type { RagUploadedFile } from '../../../src/rag/interfaces/rag.service.interface';

describe('RagController', () => {
  let controller: RagController;
  let ragService: jest.Mocked<
    Pick<RagService, 'ingest' | 'listDocuments' | 'deleteDocument' | 'query'>
  >;

  const file: RagUploadedFile = {
    originalname: 'notes.txt',
    mimetype: 'text/plain',
    size: 3,
    buffer: Buffer.from('abc'),
  };

  beforeEach(() => {
    ragService = {
      ingest: jest.fn().mockResolvedValue({ documentId: 'doc-1' }),
      listDocuments: jest.fn().mockResolvedValue([]),
      deleteDocument: jest.fn().mockResolvedValue(undefined),
      query: jest.fn().mockResolvedValue({ answer: 'ok', sources: [] }),
    };

    controller = new RagController(ragService as unknown as RagService);
  });

  it('TC0001 - should require a file on ingestion', () => {
    expect(() => controller.ingest(undefined)).toThrow(BadRequestException);
  });

  it('TC0002 - should ingest an uploaded file', async () => {
    await expect(controller.ingest(file)).resolves.toEqual({
      documentId: 'doc-1',
    });
    expect(ragService.ingest).toHaveBeenCalledWith(file);
  });

  it('TC0003 - should list documents', async () => {
    await controller.listDocuments();

    expect(ragService.listDocuments).toHaveBeenCalled();
  });

  it('TC0004 - should delete a document', async () => {
    await controller.deleteDocument('doc-1');

    expect(ragService.deleteDocument).toHaveBeenCalledWith('doc-1');
  });

  it('TC0005 - should query the RAG service', async () => {
    await expect(controller.query({ question: 'hello' })).resolves.toEqual({
      answer: 'ok',
      sources: [],
    });
    expect(ragService.query).toHaveBeenCalledWith({ question: 'hello' });
  });
});
