import { applyDecorators } from '@nestjs/common';
import { ApiResponse } from '@nestjs/swagger';
import { API_ERROR_RESPONSES } from '../constants/api-error-responses.constants';
import type { ApiErrorKind } from '../interfaces/api-error-kind.type';

export function ApiErrorResponses(...kinds: ApiErrorKind[]) {
  return applyDecorators(
    ...kinds.map((kind) => {
      const { status, description, example } = API_ERROR_RESPONSES[kind];
      return ApiResponse({ status, description, schema: { example } });
    }),
  );
}
