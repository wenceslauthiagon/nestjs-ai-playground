import { applyDecorators } from '@nestjs/common';
import { ApiResponse } from '@nestjs/swagger';
import { API_ERROR_RESPONSES } from '../constants/api-error-responses.constants';
import type { ApiErrorKind } from '../interfaces/api-error-kind.type';

export function ApiErrorResponses(...kinds: ApiErrorKind[]) {
  const kindsByStatus = kinds.reduce((grouped, kind) => {
    const { status } = API_ERROR_RESPONSES[kind];
    grouped.set(status, [...(grouped.get(status) ?? []), kind]);
    return grouped;
  }, new Map<number, ApiErrorKind[]>());

  return applyDecorators(
    ...[...kindsByStatus.entries()].map(([status, groupedKinds]) => {
      const description = groupedKinds
        .map((kind) => API_ERROR_RESPONSES[kind].description)
        .join(' ');

      if (groupedKinds.length === 1) {
        return ApiResponse({
          status,
          description,
          schema: { example: API_ERROR_RESPONSES[groupedKinds[0]].example },
        });
      }

      return ApiResponse({
        status,
        description,
        examples: Object.fromEntries(
          groupedKinds.map((kind) => [
            kind,
            {
              summary: API_ERROR_RESPONSES[kind].description,
              value: API_ERROR_RESPONSES[kind].example,
            },
          ]),
        ),
      });
    }),
  );
}
