/**
 * LogicLock Pro — Propositional Logic Parser, AST & Evaluator
 * Supports: AND, OR, NOT, IMPLIES, BICONDITIONAL, parentheses, constants (TRUE/FALSE),
 * and propositional variables (e.g., L, U, D, N, S, P, R, SECURE).
 *
 * Works both in browser globals (window.LogicLock) and Node.js CommonJS (module.exports).
 */
(function (root) {
  'use strict';

  const POLICY_PROPOSITIONS = [
    {
      symbol: 'L',
      name: 'Length Requirement',
      description: 'Password length is at least 12 characters.',
      requiredValue: true
    },
    {
      symbol: 'U',
      name: 'Uppercase Letter',
      description: 'Contains at least one uppercase letter (A-Z).',
      requiredValue: true
    },
    {
      symbol: 'D',
      name: 'Lowercase Letter',
      description: 'Contains at least one lowercase letter (a-z).',
      requiredValue: true
    },
    {
      symbol: 'N',
      name: 'Numeric Digit',
      description: 'Contains at least one digit (0-9).',
      requiredValue: true
    },
    {
      symbol: 'S',
      name: 'Special Character',
      description: 'Contains at least one symbol / punctuation character.',
      requiredValue: true
    },
    {
      symbol: 'P',
      name: 'Predictable Pattern',
      description: 'Sequential, keyboard-walk, or common weak word detected.',
      requiredValue: false
    },
    {
      symbol: 'R',
      name: 'Excessive Repetition',
      description: 'Repeated runs (3+ identical chars) or low character diversity.',
      requiredValue: false
    }
  ];

  const POLICY_FORMULA = 'L AND U AND D AND N AND S AND NOT P AND NOT R';
  const POLICY_BICONDITIONAL = '(L AND U AND D AND N AND S AND NOT P AND NOT R) BICONDITIONAL SECURE';

  const TOKEN_TYPES = {
    LPAREN: 'LPAREN',
    RPAREN: 'RPAREN',
    NOT: 'NOT',
    AND: 'AND',
    OR: 'OR',
    IMPLIES: 'IMPLIES',
    BICONDITIONAL: 'BICONDITIONAL',
    CONST: 'CONST',
    VAR: 'VAR'
  };

  /**
   * Tokenize a propositional logic expression string.
   * @param {string} input
   * @returns {Array<{type: string, value: any, pos: number}>}
   */
  function tokenize(input) {
    if (typeof input !== 'string') {
      throw new Error('Formula must be a string.');
    }

    const tokens = [];
    let i = 0;
    const len = input.length;

    while (i < len) {
      const ch = input[i];

      if (/\s/.test(ch)) {
        i += 1;
        continue;
      }

      if (ch === '(') {
        tokens.push({ type: TOKEN_TYPES.LPAREN, value: '(', pos: i });
        i += 1;
        continue;
      }

      if (ch === ')') {
        tokens.push({ type: TOKEN_TYPES.RPAREN, value: ')', pos: i });
        i += 1;
        continue;
      }

      // Multi-char symbolic operators
      if (input.startsWith('<->', i) || input.startsWith('<=>', i)) {
        tokens.push({ type: TOKEN_TYPES.BICONDITIONAL, value: '↔', pos: i });
        i += 3;
        continue;
      }

      if (input.startsWith('->', i) || input.startsWith('=>', i)) {
        tokens.push({ type: TOKEN_TYPES.IMPLIES, value: '→', pos: i });
        i += 2;
        continue;
      }

      if (input.startsWith('&&', i)) {
        tokens.push({ type: TOKEN_TYPES.AND, value: '∧', pos: i });
        i += 2;
        continue;
      }

      if (input.startsWith('||', i)) {
        tokens.push({ type: TOKEN_TYPES.OR, value: '∨', pos: i });
        i += 2;
        continue;
      }

      // Single-char symbolic operators
      if (ch === '¬' || ch === '!' || ch === '~') {
        tokens.push({ type: TOKEN_TYPES.NOT, value: '¬', pos: i });
        i += 1;
        continue;
      }

      if (ch === '∧' || ch === '&' || ch === '^') {
        tokens.push({ type: TOKEN_TYPES.AND, value: '∧', pos: i });
        i += 1;
        continue;
      }

      if (ch === '∨' || ch === '|') {
        tokens.push({ type: TOKEN_TYPES.OR, value: '∨', pos: i });
        i += 1;
        continue;
      }

      if (ch === '→') {
        tokens.push({ type: TOKEN_TYPES.IMPLIES, value: '→', pos: i });
        i += 1;
        continue;
      }

      if (ch === '↔') {
        tokens.push({ type: TOKEN_TYPES.BICONDITIONAL, value: '↔', pos: i });
        i += 1;
        continue;
      }

      if (ch === '⊤' || ch === '1') {
        tokens.push({ type: TOKEN_TYPES.CONST, value: true, pos: i });
        i += 1;
        continue;
      }

      if (ch === '⊥' || ch === '0') {
        tokens.push({ type: TOKEN_TYPES.CONST, value: false, pos: i });
        i += 1;
        continue;
      }

      // Identifiers & keyword operators
      if (/[A-Za-z_]/.test(ch)) {
        const start = i;
        while (i < len && /[A-Za-z0-9_]/.test(input[i])) {
          i += 1;
        }
        const word = input.slice(start, i);
        const upper = word.toUpperCase();

        if (upper === 'NOT') {
          tokens.push({ type: TOKEN_TYPES.NOT, value: '¬', pos: start });
        } else if (upper === 'AND') {
          tokens.push({ type: TOKEN_TYPES.AND, value: '∧', pos: start });
        } else if (upper === 'OR') {
          tokens.push({ type: TOKEN_TYPES.OR, value: '∨', pos: start });
        } else if (upper === 'IMPLIES') {
          tokens.push({ type: TOKEN_TYPES.IMPLIES, value: '→', pos: start });
        } else if (upper === 'BICONDITIONAL' || upper === 'IFF') {
          tokens.push({ type: TOKEN_TYPES.BICONDITIONAL, value: '↔', pos: start });
        } else if (upper === 'TRUE') {
          tokens.push({ type: TOKEN_TYPES.CONST, value: true, pos: start });
        } else if (upper === 'FALSE') {
          tokens.push({ type: TOKEN_TYPES.CONST, value: false, pos: start });
        } else {
          tokens.push({ type: TOKEN_TYPES.VAR, value: word, pos: start });
        }
        continue;
      }

      throw new Error(`Unexpected character "${ch}" at position ${i + 1}.`);
    }

    if (tokens.length === 0) {
      throw new Error('Formula is empty.');
    }

    return tokens;
  }

  /**
   * Parse a propositional formula into an AST.
   * Precedence (lowest to highest):
   *   1. BICONDITIONAL (left-associative)
   *   2. IMPLIES (right-associative)
   *   3. OR (left-associative)
   *   4. AND (left-associative)
   *   5. NOT (unary prefix, right-associative)
   *   6. Primary (VAR | CONST | ( expr ))
   */
  function parse(input) {
    const tokens = tokenize(input);
    let cursor = 0;

    function peek() {
      return tokens[cursor] || null;
    }

    function consume() {
      const tok = tokens[cursor];
      cursor += 1;
      return tok;
    }

    function parseBiconditional() {
      let node = parseImplies();
      while (peek() && peek().type === TOKEN_TYPES.BICONDITIONAL) {
        consume();
        const right = parseImplies();
        node = { type: 'BICONDITIONAL', left: node, right };
      }
      return node;
    }

    function parseImplies() {
      const left = parseOr();
      if (peek() && peek().type === TOKEN_TYPES.IMPLIES) {
        consume();
        const right = parseImplies();
        return { type: 'IMPLIES', left, right };
      }
      return left;
    }

    function parseOr() {
      let node = parseAnd();
      while (peek() && peek().type === TOKEN_TYPES.OR) {
        consume();
        const right = parseAnd();
        node = { type: 'OR', left: node, right };
      }
      return node;
    }

    function parseAnd() {
      let node = parseNot();
      while (peek() && peek().type === TOKEN_TYPES.AND) {
        consume();
        const right = parseNot();
        node = { type: 'AND', left: node, right };
      }
      return node;
    }

    function parseNot() {
      if (peek() && peek().type === TOKEN_TYPES.NOT) {
        consume();
        const operand = parseNot();
        return { type: 'NOT', operand };
      }
      return parsePrimary();
    }

    function parsePrimary() {
      const tok = peek();
      if (!tok) {
        throw new Error('Unexpected end of formula.');
      }

      if (tok.type === TOKEN_TYPES.LPAREN) {
        consume();
        const inner = parseBiconditional();
        const close = peek();
        if (!close || close.type !== TOKEN_TYPES.RPAREN) {
          throw new Error('Missing closing parenthesis ")".');
        }
        consume();
        return inner;
      }

      if (tok.type === TOKEN_TYPES.VAR) {
        consume();
        return { type: 'VAR', name: tok.value };
      }

      if (tok.type === TOKEN_TYPES.CONST) {
        consume();
        return { type: 'CONST', value: tok.value };
      }

      throw new Error(`Unexpected token "${tok.value}" at position ${tok.pos + 1}.`);
    }

    const ast = parseBiconditional();
    if (cursor < tokens.length) {
      const extra = tokens[cursor];
      throw new Error(`Unexpected trailing token "${extra.value}" at position ${extra.pos + 1}.`);
    }

    return ast;
  }

  /**
   * Pretty-print an AST node in readable symbolic notation.
   */
  function formatAST(node, isRoot = true) {
    if (!node) return '';
    switch (node.type) {
      case 'VAR':
        return node.name;
      case 'CONST':
        return node.value ? 'TRUE' : 'FALSE';
      case 'NOT': {
        const inner = node.operand;
        if (inner.type === 'VAR' || inner.type === 'CONST' || inner.type === 'NOT') {
          return `¬${formatAST(inner, false)}`;
        }
        return `¬(${formatAST(inner, true)})`;
      }
      case 'AND': {
        const str = `${formatAST(node.left, false)} ∧ ${formatAST(node.right, false)}`;
        return isRoot ? str : `(${str})`;
      }
      case 'OR': {
        const str = `${formatAST(node.left, false)} ∨ ${formatAST(node.right, false)}`;
        return isRoot ? str : `(${str})`;
      }
      case 'IMPLIES': {
        const str = `${formatAST(node.left, false)} → ${formatAST(node.right, false)}`;
        return isRoot ? str : `(${str})`;
      }
      case 'BICONDITIONAL': {
        const str = `${formatAST(node.left, false)} ↔ ${formatAST(node.right, false)}`;
        return isRoot ? str : `(${str})`;
      }
      default:
        throw new Error(`Unknown AST node type: ${node.type}`);
    }
  }

  /**
   * Extract unique variable names in order of appearance.
   */
  function extractVariables(node, found = new Set()) {
    if (!node) return [];
    switch (node.type) {
      case 'VAR':
        found.add(node.name);
        break;
      case 'NOT':
        extractVariables(node.operand, found);
        break;
      case 'AND':
      case 'OR':
      case 'IMPLIES':
      case 'BICONDITIONAL':
        extractVariables(node.left, found);
        extractVariables(node.right, found);
        break;
      default:
        break;
    }
    return Array.from(found);
  }

  /**
   * Evaluate an AST under a given truth assignment map.
   * Optionally records step-by-step evaluation trace.
   */
  function evaluateAST(node, assignment = {}, trace = null) {
    let result;
    switch (node.type) {
      case 'CONST':
        result = Boolean(node.value);
        break;
      case 'VAR':
        if (!(node.name in assignment)) {
          throw new Error(`Missing truth value for proposition "${node.name}".`);
        }
        result = Boolean(assignment[node.name]);
        break;
      case 'NOT': {
        const operandVal = evaluateAST(node.operand, assignment, trace);
        result = !operandVal;
        if (trace) {
          trace.push({
            expression: formatAST(node, true),
            operator: 'NOT',
            value: result
          });
        }
        break;
      }
      case 'AND': {
        const leftVal = evaluateAST(node.left, assignment, trace);
        const rightVal = evaluateAST(node.right, assignment, trace);
        result = leftVal && rightVal;
        if (trace) {
          trace.push({
            expression: formatAST(node, true),
            operator: 'AND',
            value: result
          });
        }
        break;
      }
      case 'OR': {
        const leftVal = evaluateAST(node.left, assignment, trace);
        const rightVal = evaluateAST(node.right, assignment, trace);
        result = leftVal || rightVal;
        if (trace) {
          trace.push({
            expression: formatAST(node, true),
            operator: 'OR',
            value: result
          });
        }
        break;
      }
      case 'IMPLIES': {
        const leftVal = evaluateAST(node.left, assignment, trace);
        const rightVal = evaluateAST(node.right, assignment, trace);
        result = !leftVal || rightVal;
        if (trace) {
          trace.push({
            expression: formatAST(node, true),
            operator: 'IMPLIES',
            value: result
          });
        }
        break;
      }
      case 'BICONDITIONAL': {
        const leftVal = evaluateAST(node.left, assignment, trace);
        const rightVal = evaluateAST(node.right, assignment, trace);
        result = leftVal === rightVal;
        if (trace) {
          trace.push({
            expression: formatAST(node, true),
            operator: 'BICONDITIONAL',
            value: result
          });
        }
        break;
      }
      default:
        throw new Error(`Unsupported AST node type: ${node.type}`);
    }
    return result;
  }

  /**
   * Evaluate a formula string directly with detailed output.
   */
  function evaluateFormula(formula, assignment = {}) {
    const ast = parse(formula);
    const trace = [];
    const result = evaluateAST(ast, assignment, trace);
    return {
      formula,
      formatted: formatAST(ast, true),
      variables: extractVariables(ast),
      result,
      trace
    };
  }

  /**
   * Evaluate the canonical LogicLock Pro security policy for a proposition vector.
   * @param {{L:boolean, U:boolean, D:boolean, N:boolean, S:boolean, P:boolean, R:boolean}} props
   */
  function evaluateSecurityPolicy(props) {
    const assignment = {
      L: Boolean(props.L),
      U: Boolean(props.U),
      D: Boolean(props.D),
      N: Boolean(props.N),
      S: Boolean(props.S),
      P: Boolean(props.P),
      R: Boolean(props.R)
    };

    const evaluation = evaluateFormula(POLICY_FORMULA, assignment);

    const failedConditions = [];
    const passedConditions = [];

    POLICY_PROPOSITIONS.forEach((meta) => {
      const actual = assignment[meta.symbol];
      const satisfied = actual === meta.requiredValue;
      const item = {
        symbol: meta.symbol,
        name: meta.name,
        description: meta.description,
        actual,
        requiredValue: meta.requiredValue,
        satisfied,
        reason: satisfied
          ? `${meta.symbol} = ${actual ? 'TRUE' : 'FALSE'} (meets policy requirement ${meta.requiredValue ? 'TRUE' : 'FALSE'})`
          : `${meta.symbol} = ${actual ? 'TRUE' : 'FALSE'} (violates policy requirement: expected ${meta.requiredValue ? 'TRUE' : 'FALSE'})`
      };
      if (satisfied) {
        passedConditions.push(item);
      } else {
        failedConditions.push(item);
      }
    });

    const substitutedExpression =
      `${assignment.L} ∧ ${assignment.U} ∧ ${assignment.D} ∧ ${assignment.N} ∧ ${assignment.S} ∧ ¬(${assignment.P}) ∧ ¬(${assignment.R})`;

    return {
      assignment,
      formula: POLICY_FORMULA,
      formattedFormula: evaluation.formatted,
      biconditionalPolicy: POLICY_BICONDITIONAL,
      substitutedExpression,
      isSecure: evaluation.result,
      trace: evaluation.trace,
      passedConditions,
      failedConditions
    };
  }

  function cloneAST(node) {
    if (!node) return null;
    if (node.type === 'VAR') return { type: 'VAR', name: node.name };
    if (node.type === 'CONST') return { type: 'CONST', value: node.value };
    if (node.type === 'NOT') return { type: 'NOT', operand: cloneAST(node.operand) };
    return {
      type: node.type,
      left: cloneAST(node.left),
      right: cloneAST(node.right)
    };
  }

  const api = {
    POLICY_PROPOSITIONS,
    POLICY_FORMULA,
    POLICY_BICONDITIONAL,
    TOKEN_TYPES,
    tokenize,
    parse,
    formatAST,
    extractVariables,
    evaluateAST,
    evaluateFormula,
    evaluateSecurityPolicy,
    cloneAST
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.LogicLock = root.LogicLock || {};
    root.LogicLock.Logic = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
