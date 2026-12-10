import { Injectable } from '@nestjs/common';
import type { Pool } from 'pg';
import { DatabaseService } from '../database/database.service';
import type { RagDocumentRecord } from './rag-vector-store.interface';
import type { RagDocumentMetadataRepository } from './interfaces/rag-document-metadata-repository.interface';
import { RAG_LOCAL_CATALOG_MAX_ENTRIES } from './constants/rag-local-catalog.constants';

@Injectable()
export class RagDocumentMetadataRepositoryAdapter implements RagDocumentMetadataRepository {
  private readonly localDocuments = new Map<string, RagDocumentRecord>();
  private readonly pool: Pool | undefined;

  constructor(database: DatabaseService) {
    this.pool = database.pool;
  }

  async save(
    document: RagDocumentRecord,
    characterCount: number,
  ): Promise<void> {
    if (!this.pool) {
      this.localDocuments.set(document.documentId, document);
      if (this.localDocuments.size > RAG_LOCAL_CATALOG_MAX_ENTRIES) {
        const [oldestKey] = this.localDocuments.keys();
        this.localDocuments.delete(oldestKey);
      }
      return;
    }

    await this.pool.query(
      `INSERT INTO rag_documents
        (document_id, file_name, content_type, uploaded_at, chunk_count, character_count)
       VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT (document_id) DO UPDATE SET
        file_name = EXCLUDED.file_name,
        content_type = EXCLUDED.content_type,
        uploaded_at = EXCLUDED.uploaded_at,
        chunk_count = EXCLUDED.chunk_count,
        character_count = EXCLUDED.character_count`,
      [
        document.documentId,
        document.fileName,
        document.contentType,
        document.uploadedAt,
        document.chunkCount,
        characterCount,
      ],
    );
  }

  async list(): Promise<RagDocumentRecord[]> {
    if (!this.pool) {
      return [...this.localDocuments.values()].sort((left, right) =>
        right.uploadedAt.localeCompare(left.uploadedAt),
      );
    }

    const result = await this.pool.query<{
      document_id: string;
      file_name: string;
      content_type: string;
      uploaded_at: Date;
      chunk_count: number;
    }>(
      `SELECT document_id, file_name, content_type, uploaded_at, chunk_count
       FROM rag_documents ORDER BY uploaded_at DESC`,
    );

    return result.rows.map((row) => ({
      documentId: row.document_id,
      fileName: row.file_name,
      contentType: row.content_type,
      uploadedAt: row.uploaded_at.toISOString(),
      chunkCount: row.chunk_count,
    }));
  }

  async delete(documentId: string): Promise<boolean> {
    if (!this.pool) return this.localDocuments.delete(documentId);

    const result = await this.pool.query(
      'DELETE FROM rag_documents WHERE document_id = $1',
      [documentId],
    );
    return (result.rowCount ?? 0) > 0;
  }
}
