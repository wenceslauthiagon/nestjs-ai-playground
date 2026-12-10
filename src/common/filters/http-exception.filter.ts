import {
  Catch,
  ExceptionFilter,
  Injectable,
  ArgumentsHost,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { ErrorHandlerService } from '../services/error-handler.service';

@Catch()
@Injectable()
export class HttpExceptionFilter implements ExceptionFilter {
  constructor(private readonly errorHandler: ErrorHandlerService) {}

  catch(exception: unknown, host: ArgumentsHost): void {
    const context = host.switchToHttp();
    const response = context.getResponse<Response>();
    const request = context.getRequest<Request>();
    const body = this.errorHandler.handle(
      exception,
      request.path,
      request.method,
    );
    response.status(body.statusCode).json(body);
  }
}
