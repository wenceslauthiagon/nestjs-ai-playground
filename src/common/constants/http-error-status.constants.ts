import { HttpStatus } from '@nestjs/common';

export const HTTP_ERROR_STATUS = {
  clientError: Number(HttpStatus.BAD_REQUEST),
  serverError: Number(HttpStatus.INTERNAL_SERVER_ERROR),
  serviceUnavailable: Number(HttpStatus.SERVICE_UNAVAILABLE),
  maxError: 599,
} as const;
