const TOKEN_PATTERN = /\s*(\d+(?:\.\d+)?|[-+*/%^()])/y;

function tokenize(expression: string): string[] {
  const tokens: string[] = [];
  TOKEN_PATTERN.lastIndex = 0;
  while (TOKEN_PATTERN.lastIndex < expression.length) {
    const start = TOKEN_PATTERN.lastIndex;
    const match = TOKEN_PATTERN.exec(expression);
    if (!match) {
      if (expression.slice(start).trim() === '') break;
      throw new Error(`Unexpected character at position ${start + 1}`);
    }
    tokens.push(match[1] as string);
  }
  return tokens;
}

export function evaluateExpression(expression: string): number {
  const tokens = tokenize(expression);
  let position = 0;

  const peek = () => tokens[position];
  const next = () => tokens[position++];

  function parsePrimary(): number {
    const token = next();
    if (token === undefined) throw new Error('Unexpected end of expression');
    if (token === '(') {
      const value = parseAdditive();
      if (next() !== ')') throw new Error('Missing closing parenthesis');
      return value;
    }
    if (token === '-') return -parsePrimary();
    if (token === '+') return parsePrimary();
    const value = Number(token);
    if (Number.isNaN(value)) throw new Error(`Unexpected token "${token}"`);
    return value;
  }

  function parsePower(): number {
    const base = parsePrimary();
    if (peek() === '^') {
      next();
      return base ** parsePower();
    }
    return base;
  }

  function parseMultiplicative(): number {
    let value = parsePower();
    while (peek() === '*' || peek() === '/' || peek() === '%') {
      const operator = next();
      const right = parsePower();
      if ((operator === '/' || operator === '%') && right === 0) {
        throw new Error('Division by zero');
      }
      value =
        operator === '*' ? value * right : operator === '/' ? value / right : value % right;
    }
    return value;
  }

  function parseAdditive(): number {
    let value = parseMultiplicative();
    while (peek() === '+' || peek() === '-') {
      const operator = next();
      const right = parseMultiplicative();
      value = operator === '+' ? value + right : value - right;
    }
    return value;
  }

  const result = parseAdditive();
  if (position < tokens.length) {
    throw new Error(`Unexpected token "${tokens[position]}"`);
  }
  return result;
}
