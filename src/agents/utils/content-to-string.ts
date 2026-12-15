import type { MessageContent } from '@langchain/core/messages';
import { isRecord } from '../../common/utils/is-record';

export function contentToString(content: MessageContent): string {
  if (typeof content === 'string') return content;
  if (!Array.isArray(content)) return '';
  return content
    .map((part) => {
      if (typeof part === 'string') return part;
      return isRecord(part) && typeof part.text === 'string' ? part.text : '';
    })
    .join('');
}
