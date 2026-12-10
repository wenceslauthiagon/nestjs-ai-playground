import { EXPRESSION_OPERATORS } from '../constants/expression-operators.constants';
import { EXPRESSION_PATTERNS } from '../constants/expression-patterns.constants';
import type { ExpressionToken } from '../interfaces/expression-token.type';

function tokenize(expression: string): ExpressionToken[] {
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

class ExpressionParser {
  private index = 0;

  constructor(private readonly tokens: ExpressionToken[]) {}

  parse(): number {
    const value = this.parseExpression();
    if (this.index !== this.tokens.length) {
      throw new Error('Expressão inválida');
    }
    return value;
  }

  private parseExpression(): number {
    let value = this.parseTerm();
    let operator = this.peekOperator();
    while (operator === '+' || operator === '-') {
      this.index += 1;
      const right = this.parseTerm();
      value = operator === '+' ? value + right : value - right;
      operator = this.peekOperator();
    }
    return value;
  }

  private parseTerm(): number {
    let value = this.parseFactor();
    let operator = this.peekOperator();
    while (operator === '*' || operator === '/') {
      this.index += 1;
      const right = this.parseFactor();
      if (operator === '*') {
        value *= right;
      } else {
        if (right === 0) {
          throw new Error('Divisão por zero');
        }
        value /= right;
      }
      operator = this.peekOperator();
    }
    return value;
  }

  private parseFactor(): number {
    const token = this.tokens[this.index];
    if (!token) {
      throw new Error('Expressão incompleta');
    }

    if (token.type === 'number') {
      this.index += 1;
      return token.value;
    }

    if (token.value === '+') {
      this.index += 1;
      return this.parseFactor();
    }

    if (token.value === '-') {
      this.index += 1;
      return -this.parseFactor();
    }

    if (token.value === '(') {
      this.index += 1;
      const value = this.parseExpression();
      const closing = this.tokens[this.index];
      if (!closing || closing.type !== 'operator' || closing.value !== ')') {
        throw new Error('Parênteses não balanceados');
      }
      this.index += 1;
      return value;
    }

    throw new Error('Expressão inválida');
  }

  private peekOperator(): string | undefined {
    const token = this.tokens[this.index];
    return token?.type === 'operator' ? token.value : undefined;
  }
}

export function evaluateExpression(expression: string): number {
  const tokens = tokenize(expression);
  if (tokens.length === 0) {
    throw new Error('Expressão vazia');
  }

  return new ExpressionParser(tokens).parse();
}
