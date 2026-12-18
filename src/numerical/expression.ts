import { LatexInputError, normalizeLatexInput } from './latexInput';
import { NumericalError } from './types';

export class ExpressionError extends NumericalError {
  constructor(message: string) {
    super(message);
    this.name = 'ExpressionError';
  }
}

export type Node =
  | { type: 'number'; value: number }
  | { type: 'constant'; name: 'pi' | 'e' | 'tau'; value: number }
  | { type: 'variable'; name: string }
  | { type: 'unary'; operator: '+' | '-'; operand: Node }
  | {
      type: 'binary';
      operator: '+' | '-' | '*' | '/' | '^';
      left: Node;
      right: Node;
    }
  | { type: 'call'; name: string; args: Node[] };

type TokenType =
  'number' | 'identifier' | 'operator' | 'lparen' | 'rparen' | 'comma' | 'eof';

interface Token {
  type: TokenType;
  value: string;
  position: number;
}

interface FunctionDefinition {
  minArgs: number;
  maxArgs: number;
  evaluate: (args: number[]) => number;
}

const MAX_EXPRESSION_LENGTH = 1000;
const MAX_TOKENS = 600;
const MAX_PARSE_DEPTH = 48;

const CONSTANTS: Record<string, number> = {
  pi: Math.PI,
  e: Math.E,
  tau: Math.PI * 2,
};

const FUNCTIONS: Record<string, FunctionDefinition> = {
  sin: { minArgs: 1, maxArgs: 1, evaluate: ([x]) => Math.sin(x) },
  cos: { minArgs: 1, maxArgs: 1, evaluate: ([x]) => Math.cos(x) },
  tan: { minArgs: 1, maxArgs: 1, evaluate: ([x]) => Math.tan(x) },
  sec: { minArgs: 1, maxArgs: 1, evaluate: ([x]) => 1 / Math.cos(x) },
  csc: { minArgs: 1, maxArgs: 1, evaluate: ([x]) => 1 / Math.sin(x) },
  cot: { minArgs: 1, maxArgs: 1, evaluate: ([x]) => Math.cos(x) / Math.sin(x) },
  asin: { minArgs: 1, maxArgs: 1, evaluate: ([x]) => Math.asin(x) },
  acos: { minArgs: 1, maxArgs: 1, evaluate: ([x]) => Math.acos(x) },
  atan: { minArgs: 1, maxArgs: 1, evaluate: ([x]) => Math.atan(x) },
  sinh: { minArgs: 1, maxArgs: 1, evaluate: ([x]) => Math.sinh(x) },
  cosh: { minArgs: 1, maxArgs: 1, evaluate: ([x]) => Math.cosh(x) },
  tanh: { minArgs: 1, maxArgs: 1, evaluate: ([x]) => Math.tanh(x) },
  asinh: { minArgs: 1, maxArgs: 1, evaluate: ([x]) => Math.asinh(x) },
  acosh: { minArgs: 1, maxArgs: 1, evaluate: ([x]) => Math.acosh(x) },
  atanh: { minArgs: 1, maxArgs: 1, evaluate: ([x]) => Math.atanh(x) },
  exp: { minArgs: 1, maxArgs: 1, evaluate: ([x]) => Math.exp(x) },
  log: { minArgs: 1, maxArgs: 1, evaluate: ([x]) => Math.log(x) },
  log10: { minArgs: 1, maxArgs: 1, evaluate: ([x]) => Math.log10(x) },
  log2: { minArgs: 1, maxArgs: 1, evaluate: ([x]) => Math.log2(x) },
  sqrt: { minArgs: 1, maxArgs: 1, evaluate: ([x]) => Math.sqrt(x) },
  cbrt: { minArgs: 1, maxArgs: 1, evaluate: ([x]) => Math.cbrt(x) },
  abs: { minArgs: 1, maxArgs: 1, evaluate: ([x]) => Math.abs(x) },
  sign: { minArgs: 1, maxArgs: 1, evaluate: ([x]) => Math.sign(x) },
  floor: { minArgs: 1, maxArgs: 1, evaluate: ([x]) => Math.floor(x) },
  ceil: { minArgs: 1, maxArgs: 1, evaluate: ([x]) => Math.ceil(x) },
  round: { minArgs: 1, maxArgs: 1, evaluate: ([x]) => Math.round(x) },
  pow: { minArgs: 2, maxArgs: 2, evaluate: ([x, y]) => Math.pow(x, y) },
  atan2: { minArgs: 2, maxArgs: 2, evaluate: ([y, x]) => Math.atan2(y, x) },
  hypot: {
    minArgs: 2,
    maxArgs: Infinity,
    evaluate: (args) => Math.hypot(...args),
  },
  min: {
    minArgs: 2,
    maxArgs: Infinity,
    evaluate: (args) => Math.min(...args),
  },
  max: {
    minArgs: 2,
    maxArgs: Infinity,
    evaluate: (args) => Math.max(...args),
  },
};

const FUNCTION_ALIASES: Record<string, string> = {
  arcsin: 'asin',
  arccos: 'acos',
  arctan: 'atan',
  ln: 'log',
};

const canonicalFunctionName = (name: string): string =>
  FUNCTION_ALIASES[name] ?? name;

const getFunctionDefinition = (name: string): FunctionDefinition | undefined =>
  FUNCTIONS[canonicalFunctionName(name)];

const tokenize = (source: string): Token[] => {
  const tokens: Token[] = [];
  let index = 0;

  while (index < source.length) {
    const character = source[index];

    if (/\s/.test(character)) {
      index += 1;
      continue;
    }

    const rest = source.slice(index);

    const numberMatch = rest.match(/^(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/);
    if (numberMatch) {
      const literal = numberMatch[0];
      const value = Number(literal);

      if (!Number.isFinite(value)) {
        throw new ExpressionError(
          `Number literal "${literal}" at position ${index} is not finite.`,
        );
      }

      tokens.push({ type: 'number', value: literal, position: index });
      index += literal.length;
    } else {
      const identifierMatch = rest.match(/^[A-Za-z_][A-Za-z0-9_]*/);
      if (identifierMatch) {
        const identifier = identifierMatch[0];
        tokens.push({
          type: 'identifier',
          value: identifier.toLowerCase(),
          position: index,
        });
        index += identifier.length;
      } else if ('+-*/^'.includes(character)) {
        tokens.push({ type: 'operator', value: character, position: index });
        index += 1;
      } else if (character === '(') {
        tokens.push({ type: 'lparen', value: character, position: index });
        index += 1;
      } else if (character === ')') {
        tokens.push({ type: 'rparen', value: character, position: index });
        index += 1;
      } else if (character === ',') {
        tokens.push({ type: 'comma', value: character, position: index });
        index += 1;
      } else {
        throw new ExpressionError(
          `Unexpected character "${character}" at position ${index}.`,
        );
      }
    }

    if (tokens.length > MAX_TOKENS) {
      throw new ExpressionError(
        `Expression is too complex (more than ${MAX_TOKENS} tokens).`,
      );
    }
  }

  tokens.push({ type: 'eof', value: '', position: source.length });
  return tokens;
};

class Parser {
  private readonly tokens: Token[];
  private readonly variables: Set<string>;
  private position = 0;
  private depth = 0;

  constructor(source: string, variables: string[]) {
    this.tokens = tokenize(source);
    this.variables = new Set(variables.map((name) => name.toLowerCase()));
  }

  parse(): Node {
    const node = this.parseExpression();
    const token = this.peek();

    if (token.type !== 'eof') {
      throw new ExpressionError(
        `Unexpected token "${token.value}" at position ${token.position}.`,
      );
    }

    return node;
  }

  private peek(): Token {
    return this.tokens[this.position];
  }

  private consume(): Token {
    const token = this.tokens[this.position];
    if (token.type !== 'eof') {
      this.position += 1;
    }
    return token;
  }

  private enter(): void {
    this.depth += 1;
    if (this.depth > MAX_PARSE_DEPTH) {
      throw new ExpressionError(
        `Expression is nested too deeply (more than ${MAX_PARSE_DEPTH} levels).`,
      );
    }
  }

  private leave(): void {
    this.depth -= 1;
  }

  private parseExpression(): Node {
    this.enter();
    try {
      let node = this.parseTerm();
      while (true) {
        const token = this.peek();
        if (
          token.type === 'operator' &&
          (token.value === '+' || token.value === '-')
        ) {
          this.consume();
          node = {
            type: 'binary',
            operator: token.value as '+' | '-',
            left: node,
            right: this.parseTerm(),
          };
        } else {
          break;
        }
      }
      return node;
    } finally {
      this.leave();
    }
  }

  private parseTerm(): Node {
    let node = this.parseUnary();

    while (true) {
      const token = this.peek();

      if (
        token.type === 'operator' &&
        (token.value === '*' || token.value === '/')
      ) {
        this.consume();
        node = {
          type: 'binary',
          operator: token.value as '*' | '/',
          left: node,
          right: this.parseUnary(),
        };
      } else if (token.type === 'identifier' || token.type === 'lparen') {
        // Implicit multiplication: 2x, 3sin(x), (x+1)(x-1), x(x+1).
        node = {
          type: 'binary',
          operator: '*',
          left: node,
          right: this.parseUnary(),
        };
      } else {
        break;
      }
    }

    return node;
  }

  private parseUnary(): Node {
    const token = this.peek();

    if (
      token.type === 'operator' &&
      (token.value === '+' || token.value === '-')
    ) {
      this.consume();
      this.enter();
      try {
        return {
          type: 'unary',
          operator: token.value as '+' | '-',
          operand: this.parseUnary(),
        };
      } finally {
        this.leave();
      }
    }

    return this.parsePower();
  }

  private parsePower(): Node {
    const base = this.parsePrimary();
    const token = this.peek();

    if (token.type === 'operator' && token.value === '^') {
      this.consume();
      this.enter();
      try {
        return {
          type: 'binary',
          operator: '^',
          left: base,
          right: this.parseUnary(),
        };
      } finally {
        this.leave();
      }
    }

    return base;
  }

  private parsePrimary(): Node {
    const token = this.peek();

    if (token.type === 'number') {
      this.consume();
      return { type: 'number', value: Number(token.value) };
    }

    if (token.type === 'identifier') {
      this.consume();
      const name = token.value;
      const definition = getFunctionDefinition(name);

      if (definition) {
        if (this.peek().type !== 'lparen') {
          throw new ExpressionError(
            `Function "${name}" requires parentheses, e.g. ${name}(x).`,
          );
        }

        this.consume();
        const args: Node[] = [];

        if (this.peek().type === 'rparen') {
          this.consume();
        } else {
          while (true) {
            args.push(this.parseExpression());
            const separator = this.peek();

            if (separator.type === 'comma') {
              this.consume();
              continue;
            }

            if (separator.type === 'rparen') {
              this.consume();
              break;
            }

            throw new ExpressionError(
              `Expected "," or ")" in call to ${name} at position ${separator.position}.`,
            );
          }
        }

        if (
          args.length < definition.minArgs ||
          args.length > definition.maxArgs
        ) {
          const expected =
            definition.minArgs === definition.maxArgs
              ? `${definition.minArgs}`
              : `${definition.minArgs} or more`;
          throw new ExpressionError(
            `Function "${name}" expects ${expected} argument(s), received ${args.length}.`,
          );
        }

        return { type: 'call', name: canonicalFunctionName(name), args };
      }

      if (Object.prototype.hasOwnProperty.call(CONSTANTS, name)) {
        return {
          type: 'constant',
          name: name as 'pi' | 'e' | 'tau',
          value: CONSTANTS[name],
        };
      }

      if (this.variables.has(name)) {
        return { type: 'variable', name };
      }

      throw new ExpressionError(
        `Unknown identifier "${name}" at position ${token.position}. Allowed variables: ${
          [...this.variables].join(', ') || 'none'
        }.`,
      );
    }

    if (token.type === 'lparen') {
      this.consume();
      const node = this.parseExpression();
      const closing = this.peek();

      if (closing.type !== 'rparen') {
        throw new ExpressionError(
          `Expected ")" at position ${closing.position}.`,
        );
      }

      this.consume();
      return node;
    }

    throw new ExpressionError(
      `Unexpected token "${token.value || 'end of expression'}" at position ${token.position}.`,
    );
  }
}

const num = (value: number): Node => ({ type: 'number', value });

const isNumberNode = (node: Node): node is { type: 'number'; value: number } =>
  node.type === 'number';

const isZero = (node: Node): boolean => isNumberNode(node) && node.value === 0;

const isOne = (node: Node): boolean => isNumberNode(node) && node.value === 1;

const simplify = (node: Node): Node => {
  switch (node.type) {
    case 'number':
    case 'constant':
    case 'variable':
      return node;
    case 'unary': {
      const operand = simplify(node.operand);
      if (isNumberNode(operand)) {
        return num(node.operator === '-' ? -operand.value : operand.value);
      }
      if (node.operator === '+') {
        return operand;
      }
      return { type: 'unary', operator: '-', operand };
    }
    case 'call':
      return {
        type: 'call',
        name: node.name,
        args: node.args.map(simplify),
      };
    case 'binary': {
      const left = simplify(node.left);
      const right = simplify(node.right);
      const operator = node.operator;

      if (operator === '+') {
        if (isZero(left)) return right;
        if (isZero(right)) return left;
        if (isNumberNode(left) && isNumberNode(right)) {
          return num(left.value + right.value);
        }
      } else if (operator === '-') {
        if (isZero(right)) return left;
        if (isNumberNode(left) && isNumberNode(right)) {
          return num(left.value - right.value);
        }
      } else if (operator === '*') {
        if (isZero(left) || isZero(right)) return num(0);
        if (isOne(left)) return right;
        if (isOne(right)) return left;
        if (isNumberNode(left) && isNumberNode(right)) {
          return num(left.value * right.value);
        }
      } else if (operator === '/') {
        if (isZero(left) && !isZero(right)) return num(0);
        if (isOne(right)) return left;
        if (isNumberNode(left) && isNumberNode(right) && right.value !== 0) {
          return num(left.value / right.value);
        }
      } else if (operator === '^') {
        if (isNumberNode(right)) {
          if (right.value === 0) return num(1);
          if (right.value === 1) return left;
        }
        if (isNumberNode(left) && isNumberNode(right)) {
          const folded = Math.pow(left.value, right.value);
          if (Number.isFinite(folded)) {
            return num(folded);
          }
        }
      }

      return { type: 'binary', operator, left, right };
    }
  }
};

const binaryNode = (
  operator: '+' | '-' | '*' | '/' | '^',
  left: Node,
  right: Node,
): Node => simplify({ type: 'binary', operator, left, right });

const callNode = (name: string, args: Node[]): Node =>
  simplify({ type: 'call', name, args });

const unaryMinus = (operand: Node): Node =>
  simplify({ type: 'unary', operator: '-', operand });

const differentiate = (node: Node, variable: string): Node => {
  switch (node.type) {
    case 'number':
      return num(0);
    case 'constant':
      return num(0);
    case 'variable':
      return num(node.name === variable ? 1 : 0);
    case 'unary':
      return {
        type: 'unary',
        operator: node.operator,
        operand: differentiate(node.operand, variable),
      };
    case 'binary': {
      const derivativeLeft = differentiate(node.left, variable);
      const derivativeRight = differentiate(node.right, variable);

      switch (node.operator) {
        case '+':
          return binaryNode('+', derivativeLeft, derivativeRight);
        case '-':
          return binaryNode('-', derivativeLeft, derivativeRight);
        case '*':
          return binaryNode(
            '+',
            binaryNode('*', derivativeLeft, node.right),
            binaryNode('*', node.left, derivativeRight),
          );
        case '/':
          return binaryNode(
            '/',
            binaryNode(
              '-',
              binaryNode('*', derivativeLeft, node.right),
              binaryNode('*', node.left, derivativeRight),
            ),
            binaryNode('^', node.right, num(2)),
          );
        case '^': {
          if (isNumberNode(node.right)) {
            const exponent = node.right.value;
            return binaryNode(
              '*',
              binaryNode(
                '*',
                num(exponent),
                binaryNode('^', node.left, num(exponent - 1)),
              ),
              derivativeLeft,
            );
          }

          // d/dx u^v = u^v * (v' * ln(u) + v * u' / u)
          return binaryNode(
            '*',
            binaryNode('^', node.left, node.right),
            binaryNode(
              '+',
              binaryNode('*', derivativeRight, callNode('log', [node.left])),
              binaryNode(
                '*',
                node.right,
                binaryNode('/', derivativeLeft, node.left),
              ),
            ),
          );
        }
      }
    }
    // falls through only if an invalid operator is supplied at runtime
    case 'call': {
      if (node.args.length !== 1) {
        throw new ExpressionError(
          `Cannot differentiate function "${node.name}" automatically. Provide the derivative explicitly.`,
        );
      }

      const [argument] = node.args;
      const derivativeArgument = differentiate(argument, variable);
      const chain = (outer: Node): Node =>
        binaryNode('*', outer, derivativeArgument);

      switch (node.name) {
        case 'sin':
          return chain(callNode('cos', [argument]));
        case 'cos':
          return chain(unaryMinus(callNode('sin', [argument])));
        case 'tan':
          return chain(
            binaryNode(
              '/',
              num(1),
              binaryNode('^', callNode('cos', [argument]), num(2)),
            ),
          );
        case 'sec':
          return chain(
            binaryNode(
              '*',
              callNode('sec', [argument]),
              callNode('tan', [argument]),
            ),
          );
        case 'csc':
          return chain(
            unaryMinus(
              binaryNode(
                '*',
                callNode('csc', [argument]),
                callNode('cot', [argument]),
              ),
            ),
          );
        case 'cot':
          return chain(
            unaryMinus(binaryNode('^', callNode('csc', [argument]), num(2))),
          );
        case 'asin':
          return chain(
            binaryNode(
              '/',
              num(1),
              callNode('sqrt', [
                binaryNode('-', num(1), binaryNode('^', argument, num(2))),
              ]),
            ),
          );
        case 'acos':
          return chain(
            unaryMinus(
              binaryNode(
                '/',
                num(1),
                callNode('sqrt', [
                  binaryNode('-', num(1), binaryNode('^', argument, num(2))),
                ]),
              ),
            ),
          );
        case 'atan':
          return chain(
            binaryNode(
              '/',
              num(1),
              binaryNode('+', num(1), binaryNode('^', argument, num(2))),
            ),
          );
        case 'sinh':
          return chain(callNode('cosh', [argument]));
        case 'cosh':
          return chain(callNode('sinh', [argument]));
        case 'tanh':
          return chain(
            binaryNode(
              '-',
              num(1),
              binaryNode('^', callNode('tanh', [argument]), num(2)),
            ),
          );
        case 'asinh':
          return chain(
            binaryNode(
              '/',
              num(1),
              callNode('sqrt', [
                binaryNode('+', binaryNode('^', argument, num(2)), num(1)),
              ]),
            ),
          );
        case 'acosh':
          return chain(
            binaryNode(
              '/',
              num(1),
              callNode('sqrt', [
                binaryNode('-', binaryNode('^', argument, num(2)), num(1)),
              ]),
            ),
          );
        case 'atanh':
          return chain(
            binaryNode(
              '/',
              num(1),
              binaryNode('-', num(1), binaryNode('^', argument, num(2))),
            ),
          );
        case 'exp':
          return chain(callNode('exp', [argument]));
        case 'log':
          return binaryNode('/', derivativeArgument, argument);
        case 'log10':
          return binaryNode(
            '/',
            derivativeArgument,
            binaryNode('*', argument, num(Math.LN10)),
          );
        case 'log2':
          return binaryNode(
            '/',
            derivativeArgument,
            binaryNode('*', argument, num(Math.LN2)),
          );
        case 'sqrt':
          return binaryNode(
            '/',
            derivativeArgument,
            binaryNode('*', num(2), callNode('sqrt', [argument])),
          );
        case 'cbrt':
          return binaryNode(
            '/',
            derivativeArgument,
            binaryNode(
              '*',
              num(3),
              binaryNode('^', callNode('cbrt', [argument]), num(2)),
            ),
          );
        case 'abs':
          return chain(callNode('sign', [argument]));
        case 'sign':
        case 'floor':
        case 'ceil':
        case 'round':
          return num(0);
        default:
          throw new ExpressionError(
            `Cannot differentiate function "${node.name}" automatically. Provide the derivative explicitly.`,
          );
      }
    }
  }
};

export const differentiateAst = (node: Node, variable: string): Node =>
  simplify(differentiate(node, variable.toLowerCase()));

const evaluateNode = (node: Node, scope: Record<string, number>): number => {
  switch (node.type) {
    case 'number':
      return node.value;
    case 'constant':
      return node.value;
    case 'variable': {
      const value = scope[node.name];
      if (typeof value !== 'number' || !Number.isFinite(value)) {
        throw new ExpressionError(
          `Variable "${node.name}" requires a finite value.`,
        );
      }
      return value;
    }
    case 'unary': {
      const operand = evaluateNode(node.operand, scope);
      return node.operator === '-' ? -operand : operand;
    }
    case 'binary': {
      const left = evaluateNode(node.left, scope);
      const right = evaluateNode(node.right, scope);

      switch (node.operator) {
        case '+':
          return left + right;
        case '-':
          return left - right;
        case '*':
          return left * right;
        case '/':
          return left / right;
        case '^':
          return Math.pow(left, right);
      }
    }
    // falls through (every binary operator returns above)
    case 'call': {
      const definition = getFunctionDefinition(node.name);
      if (!definition) {
        throw new ExpressionError(`Unknown function "${node.name}".`);
      }
      return definition.evaluate(
        node.args.map((argument) => evaluateNode(argument, scope)),
      );
    }
  }
};

export interface CompiledExpression {
  readonly source: string;
  readonly variables: string[];
  evaluate(scope?: Record<string, number>): number;
  derivative(variable: string): CompiledExpression;
}

const compileNode = (
  source: string,
  root: Node,
  variables: string[],
): CompiledExpression => ({
  source,
  variables: [...variables],
  evaluate(scope = {}) {
    const value = evaluateNode(root, scope);

    if (!Number.isFinite(value)) {
      throw new ExpressionError(
        `Expression "${source}" evaluated to a non-finite value (${String(value)}). Check the domain of the function and its inputs.`,
      );
    }

    return value;
  },
  derivative(variable: string) {
    const normalizedVariable = variable.toLowerCase();

    if (!variables.includes(normalizedVariable)) {
      throw new ExpressionError(
        `Cannot differentiate with respect to "${variable}"; allowed variables: ${variables.join(', ')}.`,
      );
    }

    const derivedRoot = differentiate(root, normalizedVariable);
    return compileNode(`${source} (derivative)`, derivedRoot, variables);
  },
});

const normalizeSource = (source: string): string => {
  return source
    .replace(/π/g, 'pi')
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/−/g, '-')
    .replace(/\*\*/g, '^');
};

const prepareSource = (rawSource: string): string => {
  if (typeof rawSource !== 'string' || !rawSource.trim()) {
    throw new ExpressionError('Expression is required.');
  }

  const trimmed = rawSource.trim();

  if (trimmed.length > MAX_EXPRESSION_LENGTH) {
    throw new ExpressionError(
      `Expression is too long (maximum ${MAX_EXPRESSION_LENGTH} characters).`,
    );
  }

  try {
    return normalizeSource(normalizeLatexInput(trimmed));
  } catch (error) {
    if (error instanceof LatexInputError) {
      throw new ExpressionError(error.message);
    }
    throw error;
  }
};

const normalizeVariables = (variables: string[]): string[] => {
  const normalizedVariables = Array.from(
    new Set(variables.map((name) => name.toLowerCase())),
  );

  if (normalizedVariables.length === 0) {
    throw new ExpressionError('At least one variable name is required.');
  }

  return normalizedVariables;
};

export const parseExpressionAst = (
  rawSource: string,
  variables: string[] = ['x'],
): Node => {
  const source = prepareSource(rawSource);
  const normalizedVariables = normalizeVariables(variables);
  return new Parser(source, normalizedVariables).parse();
};

export const compileExpression = (
  rawSource: string,
  variables: string[] = ['x'],
): CompiledExpression => {
  const source = prepareSource(rawSource);
  const normalizedVariables = normalizeVariables(variables);
  const root = new Parser(source, normalizedVariables).parse();
  return compileNode(source, root, normalizedVariables);
};

export const evaluateExpression = (
  source: string,
  scope: Record<string, number>,
  variables: string[] = Object.keys(scope).length ? Object.keys(scope) : ['x'],
): number => compileExpression(source, variables).evaluate(scope);
