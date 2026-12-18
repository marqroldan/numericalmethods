import { differentiateAst, parseExpressionAst } from './expression';
import type { Node } from './expression';

const LATEX_CONSTANTS: Record<string, string> = {
  pi: '\\pi',
  e: 'e',
  tau: '\\tau',
};

const LATEX_FUNCTIONS: Record<string, string> = {
  sin: '\\sin',
  cos: '\\cos',
  tan: '\\tan',
  sec: '\\sec',
  csc: '\\csc',
  cot: '\\cot',
  asin: '\\arcsin',
  acos: '\\arccos',
  atan: '\\arctan',
  sinh: '\\sinh',
  cosh: '\\cosh',
  tanh: '\\tanh',
  asinh: '\\operatorname{asinh}',
  acosh: '\\operatorname{acosh}',
  atanh: '\\operatorname{atanh}',
  exp: '\\exp',
  log: '\\ln',
  log10: '\\log_{10}',
  log2: '\\log_{2}',
};

const OPERATOR_FUNCTIONS = new Set([
  'sign',
  'round',
  'floor',
  'ceil',
  'hypot',
  'atan2',
]);

/** Format a number for use inside a LaTeX expression. */
export const formatLatexNumber = (value: number): string => {
  if (!Number.isFinite(value)) return '\\text{undefined}';
  if (Object.is(value, -0)) return '0';

  const absoluteValue = Math.abs(value);

  if (Number.isInteger(value) && absoluteValue < 1e12) {
    return String(value);
  }

  if (absoluteValue !== 0 && (absoluteValue < 1e-4 || absoluteValue >= 1e9)) {
    const [mantissa, exponent] = value
      .toExponential(8)
      .replace(/\.?0+e/, 'e')
      .split('e');
    const exponentValue = Number(exponent);
    const coefficient =
      mantissa === '1' ? '' : mantissa === '-1' ? '-' : `${mantissa}\\times `;

    return `${coefficient}10^{${exponentValue}}`;
  }

  return String(Number(value.toPrecision(10)));
};

const isNumericFactor = (node: Node): boolean => {
  if (node.type === 'number') return true;
  if (node.type === 'unary') return isNumericFactor(node.operand);
  return false;
};

const renderFunction = (node: Extract<Node, { type: 'call' }>): string => {
  const name = node.name;
  const args = node.args;

  if (name === 'sqrt' && args.length === 1) {
    return `\\sqrt{${latexNode(args[0])}}`;
  }

  if (name === 'cbrt' && args.length === 1) {
    return `\\sqrt[3]{${latexNode(args[0])}}`;
  }

  if (name === 'abs' && args.length === 1) {
    return `\\left|${latexNode(args[0])}\\right|`;
  }

  if (name === 'floor' && args.length === 1) {
    return `\\left\\lfloor ${latexNode(args[0])} \\right\\rfloor`;
  }

  if (name === 'ceil' && args.length === 1) {
    return `\\left\\lceil ${latexNode(args[0])} \\right\\rceil`;
  }

  if (name === 'pow' && args.length === 2) {
    return `${powerBase(args[0])}^{${latexNode(args[1])}}`;
  }

  const joined = args.map((argument) => latexNode(argument)).join(',\\, ');

  if (LATEX_FUNCTIONS[name]) {
    return `${LATEX_FUNCTIONS[name]}\\left(${joined}\\right)`;
  }

  if (name === 'min' || name === 'max') {
    return `\\${name}\\left(${joined}\\right)`;
  }

  if (OPERATOR_FUNCTIONS.has(name)) {
    return `\\operatorname{${name}}\\left(${joined}\\right)`;
  }

  return `\\operatorname{${name}}\\left(${joined}\\right)`;
};

const powerBase = (node: Node): string => {
  if (
    node.type === 'number' ||
    node.type === 'constant' ||
    node.type === 'variable'
  ) {
    const rendered = latexNode(node);
    return node.type === 'number' && node.value < 0
      ? `\\left(${rendered}\\right)`
      : rendered;
  }

  return `\\left(${latexNode(node)}\\right)`;
};

const renderUnary = (node: Extract<Node, { type: 'unary' }>): string => {
  const rendered = latexNode(node.operand);
  const operand = node.operand;

  if (node.operator === '+') {
    return rendered;
  }

  if (
    operand.type === 'unary' ||
    (operand.type === 'binary' &&
      (operand.operator === '+' || operand.operator === '-'))
  ) {
    return `-\\left(${rendered}\\right)`;
  }

  return `-${rendered}`;
};

const renderProduct = (node: Extract<Node, { type: 'binary' }>): string => {
  const leftNode = node.left;
  const rightNode = node.right;
  const leftRendered =
    leftNode.type === 'binary' &&
    (leftNode.operator === '+' || leftNode.operator === '-')
      ? `\\left(${latexNode(leftNode)}\\right)`
      : latexNode(leftNode);
  let rightRendered = latexNode(rightNode);

  if (rightNode.type === 'binary') {
    const rightPrecedence =
      rightNode.operator === '+' || rightNode.operator === '-'
        ? 'additive'
        : rightNode.operator === '^'
          ? 'power'
          : 'other';
    if (rightPrecedence === 'additive') {
      rightRendered = `\\left(${rightRendered}\\right)`;
    }
  } else if (rightNode.type === 'unary' && rightNode.operator === '-') {
    rightRendered = `\\left(${rightRendered}\\right)`;
  }

  const separator = isNumericFactor(leftNode) ? '' : '\\,';
  return `${leftRendered}${separator}${rightRendered}`;
};

const renderBinary = (node: Extract<Node, { type: 'binary' }>): string => {
  const operator = node.operator;

  if (operator === '/') {
    const numerator = latexNode(node.left);
    const denominator = latexNode(node.right);

    if (numerator.startsWith('-')) {
      return `-\\frac{${numerator.slice(1)}}{${denominator}}`;
    }

    return `\\frac{${numerator}}{${denominator}}`;
  }

  if (operator === '^') {
    return `${powerBase(node.left)}^{${latexNode(node.right)}}`;
  }

  if (operator === '*') {
    return renderProduct(node);
  }

  const left = latexNode(node.left);

  let right = latexNode(node.right);

  if (operator === '+' && right.startsWith('-')) {
    return `${left} - ${right.slice(1)}`;
  }

  if (operator === '-' && right.startsWith('-')) {
    return `${left} + ${right.slice(1)}`;
  }

  const rightNeedsParens =
    node.right.type === 'binary' &&
    (node.right.operator === '+' || node.right.operator === '-');

  if (rightNeedsParens) {
    right = `\\left(${right}\\right)`;
  }

  return `${left} ${operator} ${right}`;
};

const latexNode = (node: Node): string => {
  switch (node.type) {
    case 'number':
      return formatLatexNumber(node.value);
    case 'constant':
      return LATEX_CONSTANTS[node.name] ?? node.name;
    case 'variable':
      return node.name === 'yp' ? "y'" : node.name;
    case 'unary':
      return renderUnary(node);
    case 'binary':
      return renderBinary(node);
    case 'call':
      return renderFunction(node);
  }
};

/** Convert a plain or LaTeX-style expression into a LaTeX math string. */
export const expressionToLatex = (
  rawSource: string,
  variables: string[] = ['x'],
): string => latexNode(parseExpressionAst(rawSource, variables));

/** Convert the symbolic derivative of an expression into a LaTeX math string. */
export const derivativeToLatex = (
  rawSource: string,
  variable = 'x',
  variables: string[] = ['x'],
): string => {
  const root = parseExpressionAst(rawSource, variables);
  const derived = differentiateAst(root, variable);
  return latexNode(derived);
};

/** Convert polynomial coefficients in ascending order into a LaTeX polynomial. */
export const polynomialToLatex = (
  coefficientsAscending: number[],
  variable = 'x',
): string => {
  const terms: string[] = [];

  for (let index = coefficientsAscending.length - 1; index >= 0; index -= 1) {
    const raw = coefficientsAscending[index];
    if (!Number.isFinite(raw)) continue;
    const coefficient = Number(raw.toPrecision(12));
    if (coefficient === 0) continue;

    const absoluteValue = Math.abs(coefficient);
    const magnitude =
      absoluteValue === 1 && index > 0 ? '' : formatLatexNumber(absoluteValue);
    const variableText =
      index === 0 ? '' : index === 1 ? variable : `${variable}^{${index}}`;
    const body = `${magnitude}${variableText}`;
    const negative = coefficient < 0;

    if (terms.length === 0) {
      terms.push(`${negative ? '-' : ''}${body}`);
    } else {
      terms.push(` ${negative ? '-' : '+'} ${body}`);
    }
  }

  return terms.length ? terms.join('') : '0';
};
