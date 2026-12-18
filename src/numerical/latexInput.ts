export class LatexInputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'LatexInputError';
  }
}

const FUNCTION_COMMANDS: Record<string, string> = {
  sin: 'sin',
  cos: 'cos',
  tan: 'tan',
  sec: 'sec',
  csc: 'csc',
  cot: 'cot',
  arcsin: 'asin',
  arccos: 'acos',
  arctan: 'atan',
  asin: 'asin',
  acos: 'acos',
  atan: 'atan',
  sinh: 'sinh',
  cosh: 'cosh',
  tanh: 'tanh',
  asinh: 'asinh',
  acosh: 'acosh',
  atanh: 'atanh',
  exp: 'exp',
  ln: 'ln',
  min: 'min',
  max: 'max',
  abs: 'abs',
  floor: 'floor',
  ceil: 'ceil',
  round: 'round',
  sign: 'sign',
  hypot: 'hypot',
  atan2: 'atan2',
  pow: 'pow',
};

const OPERATOR_ALIASES: Record<string, string> = {
  arsinh: 'asinh',
  arcosh: 'acosh',
  artanh: 'atanh',
  arcsin: 'asin',
  arccos: 'acos',
  arctan: 'atan',
};

const stripMathDelimiters = (source: string): string => {
  let text = source.trim();

  for (;;) {
    if (text.length >= 4 && text.startsWith('$$') && text.endsWith('$$')) {
      text = text.slice(2, -2).trim();
    } else if (text.length >= 2 && text.startsWith('$') && text.endsWith('$')) {
      text = text.slice(1, -1).trim();
    } else if (
      text.length >= 4 &&
      text.startsWith('\\(') &&
      text.endsWith('\\)')
    ) {
      text = text.slice(2, -2).trim();
    } else if (
      text.length >= 4 &&
      text.startsWith('\\[') &&
      text.endsWith('\\]')
    ) {
      text = text.slice(2, -2).trim();
    } else {
      return text;
    }
  }
};

class LatexNormalizer {
  private index = 0;

  constructor(private readonly source: string) {}

  normalize(): string {
    return this.parseSequence();
  }

  private parseSequence(stop?: '}'): string {
    let result = '';

    while (this.index < this.source.length) {
      const character = this.source[this.index];

      if (character === stop) {
        this.index += 1;
        return result;
      }

      if (character === '}') {
        throw new LatexInputError('Unexpected "}" in LaTeX expression.');
      }

      if (character === '$') {
        throw new LatexInputError(
          'Remove or close the "$" math delimiters in the expression.',
        );
      }

      if (character === '{') {
        this.index += 1;
        const inner = this.parseSequence('}');
        result += `(${inner})`;
        continue;
      }

      if (character === '\\') {
        result += this.parseCommand();
        continue;
      }

      if (character === '^') {
        this.index += 1;
        let lookahead = this.index;
        while (
          lookahead < this.source.length &&
          /\s/.test(this.source[lookahead])
        ) {
          lookahead += 1;
        }

        if (this.source[lookahead] === '{') {
          this.index = lookahead + 1;
          const exponent = this.parseSequence('}');
          result += `^(${exponent})`;
        } else if (this.source[lookahead] === '\\') {
          this.index = lookahead;
          result += `^(${this.parseCommand()})`;
        } else {
          result += '^';
        }
        continue;
      }

      if (character === '[') {
        this.index += 1;
        const inner = this.parseBracketedSequence();
        result += `(${inner})`;
        continue;
      }

      if (character === ']') {
        throw new LatexInputError('Unexpected "]" in LaTeX expression.');
      }

      result += character;
      this.index += 1;
    }

    if (stop) {
      throw new LatexInputError(`Missing "${stop}" in LaTeX expression.`);
    }

    return result;
  }

  private parseBracketedSequence(): string {
    let result = '';

    while (this.index < this.source.length) {
      const character = this.source[this.index];

      if (character === ']') {
        this.index += 1;
        return result;
      }

      if (character === '{') {
        this.index += 1;
        result += `(${this.parseSequence('}')})`;
        continue;
      }

      if (character === '\\') {
        result += this.parseCommand();
        continue;
      }

      result += character;
      this.index += 1;
    }

    throw new LatexInputError('Missing "]" in LaTeX expression.');
  }

  private skipSpaces(): void {
    while (
      this.index < this.source.length &&
      /\s/.test(this.source[this.index])
    ) {
      this.index += 1;
    }
  }

  private readArgument(command: string): string {
    this.skipSpaces();
    const character = this.source[this.index];

    if (character === undefined) {
      throw new LatexInputError(
        `LaTeX command "\\${command}" is missing an argument.`,
      );
    }

    if (character === '{') {
      this.index += 1;
      return this.parseSequence('}');
    }

    if (character === '\\') {
      return this.parseCommand();
    }

    this.index += 1;
    return character;
  }

  private readRawBracketContent(command: string): string {
    this.skipSpaces();

    if (this.source[this.index] !== '[') {
      throw new LatexInputError(`Expected "[" after \\${command}.`);
    }

    this.index += 1;
    const start = this.index;
    let depth = 1;

    while (this.index < this.source.length && depth > 0) {
      const character = this.source[this.index];

      if (character === '[') {
        depth += 1;
      } else if (character === ']') {
        depth -= 1;
        if (depth === 0) {
          const content = this.source.slice(start, this.index);
          this.index += 1;
          return content;
        }
      }

      this.index += 1;
    }

    throw new LatexInputError(`Missing "]" in \\${command}[...].`);
  }

  private readDelimiter(command: string): string {
    this.skipSpaces();
    const character = this.source[this.index];

    if (character === undefined) {
      throw new LatexInputError(`Expected a delimiter after \\${command}.`);
    }

    this.index += 1;

    switch (character) {
      case '(':
      case '[':
        return '(';
      case ')':
      case ']':
        return ')';
      case '.':
        return '';
      case '|':
        return '|';
      default:
        throw new LatexInputError(
          `Unsupported delimiter "${character}" after \\${command}.`,
        );
    }
  }

  private parseLogCommand(): string {
    const savedIndex = this.index;
    this.skipSpaces();

    if (
      this.source[this.index] === '_' &&
      this.source[this.index + 1] === '{'
    ) {
      this.index += 2;
      const base = this.parseSequence('}').trim();

      if (base === '10') return 'log10';
      if (base === '2') return 'log2';

      throw new LatexInputError(
        `Unsupported logarithm base "${base}". Use log10(x), log2(x), or ln(x).`,
      );
    }

    this.index = savedIndex;
    return 'log';
  }

  private parseCommand(): string {
    this.index += 1;

    if (this.index >= this.source.length) {
      throw new LatexInputError(
        'Incomplete LaTeX command at end of expression.',
      );
    }

    const nextCharacter = this.source[this.index];

    if (!/[A-Za-z]/.test(nextCharacter)) {
      this.index += 1;

      if ([',', ';', ':', '!', ' '].includes(nextCharacter)) {
        return ' ';
      }

      if (nextCharacter === '(' || nextCharacter === '[') return '(';
      if (nextCharacter === ')' || nextCharacter === ']') return ')';

      throw new LatexInputError(
        `Unsupported LaTeX command "\\${nextCharacter}".`,
      );
    }

    const match = /^[A-Za-z]+/.exec(this.source.slice(this.index));
    if (!match) {
      throw new LatexInputError('Invalid LaTeX command.');
    }

    const name = match[0];
    this.index += name.length;

    if (name === 'frac' || name === 'dfrac' || name === 'tfrac') {
      const numerator = this.readArgument(name);
      const denominator = this.readArgument(name);
      return `((${numerator})/(${denominator}))`;
    }

    if (name === 'sqrt') {
      const savedIndex = this.index;
      this.skipSpaces();
      let rootIndex: string | undefined;

      if (this.source[this.index] === '[') {
        const rawIndex = this.readRawBracketContent('sqrt');
        rootIndex = normalizeLatexInput(rawIndex).trim();
      } else {
        this.index = savedIndex;
      }

      const radicand = this.readArgument('sqrt');

      if (rootIndex === undefined || rootIndex === '2') {
        return `sqrt(${radicand})`;
      }
      if (rootIndex === '3') {
        return `cbrt(${radicand})`;
      }

      return `pow(${radicand},(1)/(${rootIndex}))`;
    }

    if (name === 'left' || name === 'right') {
      return this.readDelimiter(name);
    }

    if (name === 'cdot' || name === 'times' || name === 'ast') return '*';
    if (name === 'div') return '/';
    if (name === 'pi') return 'pi';
    if (name === 'tau') return 'tau';
    if (name === 'quad' || name === 'qquad') return ' ';

    if (name === 'log') {
      return this.parseLogCommand();
    }

    if (name === 'lg') return 'log10';

    if (FUNCTION_COMMANDS[name]) {
      return FUNCTION_COMMANDS[name];
    }

    if (name === 'operatorname' || name === 'mathrm' || name === 'text') {
      const content = this.readArgument(name).trim();
      if (FUNCTION_COMMANDS[content]) return FUNCTION_COMMANDS[content];
      if (OPERATOR_ALIASES[content]) return OPERATOR_ALIASES[content];
      if (content === 'log10' || content === 'log2' || content === 'log') {
        return content;
      }
      return content;
    }

    throw new LatexInputError(
      `Unsupported LaTeX command "\\${name}". Supported examples include \\frac{a}{b}, \\sqrt{x}, \\sqrt[3]{x}, \\sin(x), \\ln(x), \\pi, \\cdot, and \\left( ... \\right).`,
    );
  }
}

/**
 * Converts common LaTeX math notation into the plain expression syntax used by
 * the evaluator. Plain expressions pass through unchanged, apart from harmless
 * normalisation of braced groups and superscripts.
 */
export const normalizeLatexInput = (source: string): string => {
  const text = stripMathDelimiters(source);
  return new LatexNormalizer(text).normalize();
};
