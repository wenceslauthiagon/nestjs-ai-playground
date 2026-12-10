import { Module } from '@nestjs/common';
import { DatabaseModule } from '../database/database.module';
import { LlmModule } from '../llm/llm.module';
import { RagDocumentMetadataRepositoryAdapter } from './rag-document-metadata.repository';
import { RAG_DOCUMENT_METADATA_REPOSITORY } from './interfaces/rag-document-metadata-repository.interface';
import { QdrantRagVectorStore } from './qdrant-rag-vector-store';
import { RAG_VECTOR_STORE } from './rag-vector-store.interface';
import { RagController } from './rag.controller';
import { RagService } from './rag.service';
import { RagUploadInterceptor } from './rag-upload.interceptor';

@Module({
  imports: [LlmModule, DatabaseModule],
  controllers: [RagController],
  providers: [
    RagService,
    RagDocumentMetadataRepositoryAdapter,
    {
      provide: RAG_DOCUMENT_METADATA_REPOSITORY,
      useExisting: RagDocumentMetadataRepositoryAdapter,
    },
    RagUploadInterceptor,
    QdrantRagVectorStore,
    { provide: RAG_VECTOR_STORE, useExisting: QdrantRagVectorStore },
  ],
  exports: [RagService, RAG_VECTOR_STORE],
})
export class RagModule {}
