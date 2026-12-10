import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { FileInterceptor } from '@nestjs/platform-express';
import { Observable } from 'rxjs';

@Injectable()
export class RagUploadInterceptor implements NestInterceptor {
  private readonly delegate: NestInterceptor;

  constructor(config: ConfigService) {
    const maxFileSizeMb = config.getOrThrow<number>('RAG_MAX_FILE_SIZE_MB');
    const FileUploadInterceptor = FileInterceptor('file', {
      limits: { fileSize: maxFileSizeMb * 1024 * 1024 },
    });
    this.delegate = new FileUploadInterceptor();
  }

  intercept(
    context: ExecutionContext,
    next: CallHandler,
  ): Observable<unknown> | Promise<Observable<unknown>> {
    return this.delegate.intercept(context, next);
  }
}
