import { describe, expect, it } from 'vitest';
import { evaluateExpression } from './calculator.js';

describe('evaluateExpression', () => {
  it.each([
    ['2 + 3 * 4', 14],
    ['(2 + 3) * 4', 20],
    ['2 ^ 3 ^ 2', 512],
    ['-5 + 2', -3],
    ['10 % 4', 2],
    ['340 * 15 / 100', 51],
  ])('evaluates %s', (expression, expected) => {
    expect(evaluateExpression(expression)).toBe(expected);
  });

  it('rejects division by zero', () => {
    expect(() => evaluateExpression('1 / 0')).toThrow('Division by zero');
  });

  it('rejects unsafe input', () => {
    expect(() => evaluateExpression('process.exit()')).toThrow();
  });

  it('rejects unbalanced parentheses', () => {
    expect(() => evaluateExpression('(1 + 2')).toThrow();
  });
});
