import { EXPRESSION_OPERATORS } from '../constants/expression-operators.constants';
import { EXPRESSION_PATTERNS } from '../constants/expression-patterns.constants';
import type { ExpressionToken } from '../interfaces/expression-token.type';

export function tokenizeExpression(expression: string): ExpressionToken[] {
  const tokens: ExpressionToken[] = [];
  let index = 0;

  while (index < expression.length) {
    const character = expression[index];

    if (EXPRESSION_PATTERNS.whitespace.test(character)) {
      index += 1;
      continue;
    }

    if (EXPRESSION_PATTERNS.numberCharacter.test(character)) {
      let rawNumber = '';
      while (
        index < expression.length &&
        EXPRESSION_PATTERNS.numberCharacter.test(expression[index])
      ) {
        rawNumber += expression[index];
        index += 1;
      }
      const value = Number(rawNumber);
      if (!Number.isFinite(value)) {
        throw new Error('Número inválido na expressão');
      }
      tokens.push({ type: 'number', value });
      continue;
    }

    if (EXPRESSION_OPERATORS.includes(character)) {
      tokens.push({ type: 'operator', value: character });
      index += 1;
      continue;
    }

    throw new Error('Caractere inválido na expressão');
  }

  return tokens;
}
