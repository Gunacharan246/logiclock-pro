/**
 * LogicLock Pro — Conjunctive Normal Form (CNF) Converter
 * Implements true AST-based CNF transformation:
 *   1. Eliminate BICONDITIONAL (<->)
 *   2. Eliminate IMPLIES (->)
 *   3. Push NOT inward via Double Negation & De Morgan's Laws (NNF)
 *   4. Distribute OR over AND
 *   5. Flatten into canonical clauses, deduplicate literals, remove tautologies
 */
(function (root) {
  'use strict';

  const Logic =
    typeof module !== 'undefined' && module.exports
      ? require('./propositionalLogic.js')
      : root.LogicLock.Logic;

  const MAX_CLAUSES = 512;

  function eliminateBiconditionals(node) {
    if (!node) return node;
    switch (node.type) {
      case 'VAR':
      case 'CONST':
        return Logic.cloneAST(node);
      case 'NOT':
        return { type: 'NOT', operand: eliminateBiconditionals(node.operand) };
      case 'AND':
      case 'OR':
      case 'IMPLIES':
        return {
          type: node.type,
          left: eliminateBiconditionals(node.left),
          right: eliminateBiconditionals(node.right)
        };
      case 'BICONDITIONAL': {
        const a = eliminateBiconditionals(node.left);
        const b = eliminateBiconditionals(node.right);
        return {
          type: 'AND',
          left: { type: 'IMPLIES', left: a, right: b },
          right: { type: 'IMPLIES', left: Logic.cloneAST(b), right: Logic.cloneAST(a) }
        };
      }
      default:
        throw new Error(`Unsupported node type: ${node.type}`);
    }
  }

  function eliminateImplications(node) {
    if (!node) return node;
    switch (node.type) {
      case 'VAR':
      case 'CONST':
        return Logic.cloneAST(node);
      case 'NOT':
        return { type: 'NOT', operand: eliminateImplications(node.operand) };
      case 'AND':
      case 'OR':
        return {
          type: node.type,
          left: eliminateImplications(node.left),
          right: eliminateImplications(node.right)
        };
      case 'IMPLIES': {
        const a = eliminateImplications(node.left);
        const b = eliminateImplications(node.right);
        return {
          type: 'OR',
          left: { type: 'NOT', operand: a },
          right: b
        };
      }
      default:
        throw new Error(`Unexpected node type after biconditional elimination: ${node.type}`);
    }
  }

  function toNNF(node) {
    if (!node) return node;
    switch (node.type) {
      case 'VAR':
      case 'CONST':
        return Logic.cloneAST(node);
      case 'AND':
      case 'OR':
        return {
          type: node.type,
          left: toNNF(node.left),
          right: toNNF(node.right)
        };
      case 'NOT': {
        const inner = node.operand;
        if (inner.type === 'CONST') {
          return { type: 'CONST', value: !inner.value };
        }
        if (inner.type === 'VAR') {
          return { type: 'NOT', operand: { type: 'VAR', name: inner.name } };
        }
        if (inner.type === 'NOT') {
          // Double negation: ¬(¬A) -> A
          return toNNF(inner.operand);
        }
        if (inner.type === 'AND') {
          // De Morgan: ¬(A ∧ B) -> ¬A ∨ ¬B
          return {
            type: 'OR',
            left: toNNF({ type: 'NOT', operand: inner.left }),
            right: toNNF({ type: 'NOT', operand: inner.right })
          };
        }
        if (inner.type === 'OR') {
          // De Morgan: ¬(A ∨ B) -> ¬A ∧ ¬B
          return {
            type: 'AND',
            left: toNNF({ type: 'NOT', operand: inner.left }),
            right: toNNF({ type: 'NOT', operand: inner.right })
          };
        }
        throw new Error(`Unexpected inner node type in NNF: ${inner.type}`);
      }
      default:
        throw new Error(`Unexpected node type in NNF: ${node.type}`);
    }
  }

  function distributeOrOverAnd(node, depth = 0) {
    if (depth > 200) {
      throw new Error('CNF distribution exceeded maximum recursion depth.');
    }
    if (!node) return node;
    if (node.type === 'VAR' || node.type === 'CONST' || node.type === 'NOT') {
      return Logic.cloneAST(node);
    }
    if (node.type === 'AND') {
      return {
        type: 'AND',
        left: distributeOrOverAnd(node.left, depth + 1),
        right: distributeOrOverAnd(node.right, depth + 1)
      };
    }
    if (node.type === 'OR') {
      const left = distributeOrOverAnd(node.left, depth + 1);
      const right = distributeOrOverAnd(node.right, depth + 1);

      // A ∨ (B ∧ C) -> (A ∨ B) ∧ (A ∨ C)
      if (right.type === 'AND') {
        return {
          type: 'AND',
          left: distributeOrOverAnd({ type: 'OR', left: Logic.cloneAST(left), right: right.left }, depth + 1),
          right: distributeOrOverAnd({ type: 'OR', left: Logic.cloneAST(left), right: right.right }, depth + 1)
        };
      }

      // (A ∧ B) ∨ C -> (A ∨ C) ∧ (B ∨ C)
      if (left.type === 'AND') {
        return {
          type: 'AND',
          left: distributeOrOverAnd({ type: 'OR', left: left.left, right: Logic.cloneAST(right) }, depth + 1),
          right: distributeOrOverAnd({ type: 'OR', left: left.right, right: Logic.cloneAST(right) }, depth + 1)
        };
      }

      return { type: 'OR', left, right };
    }
    throw new Error(`Unexpected node type during distribution: ${node.type}`);
  }

  function literalToString(lit) {
    return lit.negated ? `¬${lit.name}` : lit.name;
  }

  function sortLiterals(literals) {
    return literals.slice().sort((a, b) => {
      const cmp = a.name.localeCompare(b.name);
      if (cmp !== 0) return cmp;
      return (a.negated ? 1 : 0) - (b.negated ? 1 : 0);
    });
  }

  function clauseKey(literals) {
    return sortLiterals(literals).map(literalToString).join('|');
  }

  function formatClause(literals) {
    if (!literals || literals.length === 0) return '□ (Empty Clause)';
    if (literals.length === 1) return literalToString(literals[0]);
    return `(${literals.map(literalToString).join(' ∨ ')})`;
  }

  function isTautologyClause(literals) {
    const map = new Map();
    for (const lit of literals) {
      const prev = map.get(lit.name);
      if (prev !== undefined && prev !== lit.negated) {
        return true;
      }
      map.set(lit.name, lit.negated);
    }
    return false;
  }

  function deduplicateLiterals(literals) {
    const seen = new Set();
    const result = [];
    for (const lit of sortLiterals(literals)) {
      const k = literalToString(lit);
      if (!seen.has(k)) {
        seen.add(k);
        result.push({ name: lit.name, negated: Boolean(lit.negated) });
      }
    }
    return result;
  }

  function collectConjuncts(node, list = []) {
    if (node.type === 'AND') {
      collectConjuncts(node.left, list);
      collectConjuncts(node.right, list);
    } else {
      list.push(node);
    }
    return list;
  }

  function collectDisjuncts(node, list = []) {
    if (node.type === 'OR') {
      collectDisjuncts(node.left, list);
      collectDisjuncts(node.right, list);
    } else {
      list.push(node);
    }
    return list;
  }

  /**
   * Convert a formula string (or AST) into Conjunctive Normal Form (CNF)
   * with full step-by-step transformation history.
   * @param {string|Object} formulaOrAst
   */
  function convertToCNF(formulaOrAst) {
    const ast =
      typeof formulaOrAst === 'string' ? Logic.parse(formulaOrAst) : Logic.cloneAST(formulaOrAst);

    const steps = [];
    const originalStr = Logic.formatAST(ast, true);
    steps.push({ step: 'Original Formula', expression: originalStr });

    const step1 = eliminateBiconditionals(ast);
    const step1Str = Logic.formatAST(step1, true);
    steps.push({
      step: '1. Eliminate Biconditionals (A ↔ B ≡ (A → B) ∧ (B → A))',
      expression: step1Str,
      changed: step1Str !== originalStr
    });

    const step2 = eliminateImplications(step1);
    const step2Str = Logic.formatAST(step2, true);
    steps.push({
      step: '2. Eliminate Implications (A → B ≡ ¬A ∨ B)',
      expression: step2Str,
      changed: step2Str !== step1Str
    });

    const step3 = toNNF(step2);
    const step3Str = Logic.formatAST(step3, true);
    steps.push({
      step: "3. Negation Normal Form (Double Negation & De Morgan's Laws)",
      expression: step3Str,
      changed: step3Str !== step2Str
    });

    const step4 = distributeOrOverAnd(step3);
    const step4Str = Logic.formatAST(step4, true);
    steps.push({
      step: '4. Distribute OR over AND',
      expression: step4Str,
      changed: step4Str !== step3Str
    });

    const rawConjuncts = collectConjuncts(step4);
    if (rawConjuncts.length > MAX_CLAUSES) {
      throw new Error(`CNF conversion produced ${rawConjuncts.length} clauses (limit ${MAX_CLAUSES}).`);
    }

    const clauses = [];
    const seenClauseKeys = new Set();
    let tautologiesRemoved = 0;

    for (const conj of rawConjuncts) {
      const disjuncts = collectDisjuncts(conj);
      let isTautologicalConst = false;
      const rawLiterals = [];

      for (const d of disjuncts) {
        if (d.type === 'CONST') {
          if (d.value === true) {
            isTautologicalConst = true;
            break;
          }
          // FALSE inside a disjunction drops out; if all were FALSE, rawLiterals stays empty -> □
          continue;
        }
        if (d.type === 'VAR') {
          rawLiterals.push({ name: d.name, negated: false });
        } else if (d.type === 'NOT' && d.operand.type === 'VAR') {
          rawLiterals.push({ name: d.operand.name, negated: true });
        } else {
          throw new Error(`Unexpected node in clause extraction: ${d.type}`);
        }
      }

      if (isTautologicalConst) {
        tautologiesRemoved += 1;
        continue;
      }

      const cleanLiterals = deduplicateLiterals(rawLiterals);
      if (isTautologyClause(cleanLiterals)) {
        tautologiesRemoved += 1;
        continue;
      }

      const key = clauseKey(cleanLiterals);
      if (!seenClauseKeys.has(key)) {
        seenClauseKeys.add(key);
        clauses.push(cleanLiterals);
      }
    }

    const cnfExpression =
      clauses.length === 0
        ? 'TRUE (No constraining clauses)'
        : clauses.map(formatClause).join(' ∧ ');

    steps.push({
      step: '5. Extract & Normalize Clauses',
      expression: cnfExpression,
      changed: true
    });

    return {
      original: originalStr,
      cnfAst: step4,
      cnfExpression,
      clauses,
      formattedClauses: clauses.map(formatClause),
      tautologiesRemoved,
      steps
    };
  }

  const api = {
    literalToString,
    sortLiterals,
    clauseKey,
    formatClause,
    isTautologyClause,
    deduplicateLiterals,
    convertToCNF
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.LogicLock = root.LogicLock || {};
    root.LogicLock.CNF = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
