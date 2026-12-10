import { evaluateExpression } from '../../../src/agents/utils/safe-expression-evaluator';

describe('evaluateExpression', () => {
  it('TC0001 - should respect operator precedence', () => {
    expect(evaluateExpression('2+2*3')).toBe(8);
    expect(evaluateExpression('10 / 2 - 3')).toBe(2);
  });

  it('TC0002 - should evaluate parentheses and unary operators', () => {
    expect(evaluateExpression('(2+2)*3')).toBe(12);
    expect(evaluateExpression('-5 + 10')).toBe(5);
    expect(evaluateExpression('+5')).toBe(5);
  });

  it('TC0003 - should reject disallowed characters', () => {
    expect(() => evaluateExpression('2^3')).toThrow(/Caractere inválido/);
  });

  it('TC0004 - should reject empty expressions', () => {
    expect(() => evaluateExpression('   ')).toThrow(/vazia/);
  });

  it('TC0005 - should reject malformed numbers', () => {
    expect(() => evaluateExpression('1..2')).toThrow(/Número inválido/);
  });

  it('TC0006 - should reject incomplete expressions', () => {
    expect(() => evaluateExpression('1+')).toThrow(/incompleta/);
  });

  it('TC0007 - should reject unbalanced parentheses', () => {
    expect(() => evaluateExpression('(1+2')).toThrow(/balanceados/);
    expect(() => evaluateExpression('()')).toThrow(/inválida/);
  });

  it('TC0008 - should reject trailing tokens', () => {
    expect(() => evaluateExpression('1 2')).toThrow(/inválida/);
    expect(() => evaluateExpression('1)')).toThrow(/inválida/);
  });

  it('TC0009 - should reject division by zero', () => {
    expect(() => evaluateExpression('1/0')).toThrow(/Divisão por zero/);
  });

  it('TC0010 - should reject doubled operators', () => {
    expect(() => evaluateExpression('2**3')).toThrow(/inválida/);
  });
});
