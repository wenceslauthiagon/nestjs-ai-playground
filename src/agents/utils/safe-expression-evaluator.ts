import type { ExpressionToken } from '../interfaces/expression-token.type';
import { tokenizeExpression } from './tokenize-expression';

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
  const tokens = tokenizeExpression(expression);
  if (tokens.length === 0) {
    throw new Error('Expressão vazia');
  }

  return new ExpressionParser(tokens).parse();
}
