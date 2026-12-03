/**
 * LogicLock Pro — Unit Tests for CNF Converter and Resolution Refutation Engine
 * Run with: node tests/resolution.test.js
 */
'use strict';

const assert = require('assert');
const CNF = require('../js/cnfConverter.js');
const Resolution = require('../js/resolutionEngine.js');

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    passed += 1;
    console.log(`PASS: ${name}`);
  } catch (err) {
    failed += 1;
    console.error(`FAIL: ${name}\n  -> ${err.message}`);
  }
}

// CNF Conversion Tests
test('CNF: Eliminates implications and biconditionals & applies De Morgan', () => {
  const cnf1 = CNF.convertToCNF('NOT (A AND B)');
  assert.strictEqual(cnf1.clauses.length, 1);
  assert.strictEqual(cnf1.formattedClauses[0], '(¬A ∨ ¬B)');

  const cnf2 = CNF.convertToCNF('NOT (A OR B)');
  assert.strictEqual(cnf2.clauses.length, 2);
  assert.deepStrictEqual(cnf2.formattedClauses, ['¬A', '¬B']);

  const cnf3 = CNF.convertToCNF('(A AND B) IMPLIES C');
  assert.strictEqual(cnf3.clauses.length, 1);
  assert.strictEqual(cnf3.formattedClauses[0], '(¬A ∨ ¬B ∨ C)');

  const cnf4 = CNF.convertToCNF('A BICONDITIONAL B');
  assert.strictEqual(cnf4.clauses.length, 2);
  assert.deepStrictEqual(cnf4.formattedClauses, ['(¬A ∨ B)', '(A ∨ ¬B)']);
});

test('CNF: Distributes OR over AND and prunes tautological clauses', () => {
  const cnf = CNF.convertToCNF('(A AND B) OR (C AND D)');
  // (A v C) ^ (A v D) ^ (B v C) ^ (B v D)
  assert.strictEqual(cnf.clauses.length, 4);

  const tautCnf = CNF.convertToCNF('A OR NOT A');
  assert.strictEqual(tautCnf.clauses.length, 0);
  assert.strictEqual(tautCnf.tautologiesRemoved, 1);
});

// 12. Satisfiable resolution example (Goal NOT entailed -> saturates without empty clause)
test('Test 12: Satisfiable resolution example saturates without deriving empty clause', () => {
  const res = Resolution.proveEntailment(['L OR U', 'U IMPLIES N'], 'N');
  assert.strictEqual(res.status, 'SATISFIABLE');
  assert.strictEqual(res.entailed, false);
  assert.strictEqual(res.emptyClauseDerived, false);
});

// 13. Unsatisfiable resolution example (Goal IS entailed -> KB ∧ ¬Goal is UNSATISFIABLE)
test('Test 13: Unsatisfiable resolution example proves entailment (Modus Ponens & Hypothetical Syllogism)', () => {
  const res = Resolution.proveEntailment(['A IMPLIES B', 'B IMPLIES C', 'A'], 'C');
  assert.strictEqual(res.status, 'UNSATISFIABLE');
  assert.strictEqual(res.entailed, true);
  assert.strictEqual(res.emptyClauseDerived, true);
  assert.ok(res.minimalProof.proofSteps.length >= 2);
});

// 14. Resolution producing an empty clause on LogicLock Pro security verification
test('Test 14a: Valid password propositions derive empty clause □ for KB ∧ ¬SECURE', () => {
  const res = Resolution.verifyPasswordSecurityByResolution({
    L: true,
    U: true,
    D: true,
    N: true,
    S: true,
    P: false,
    R: false
  });
  assert.strictEqual(res.isSecure, true);
  assert.strictEqual(res.secureProof.status, 'UNSATISFIABLE');
  assert.strictEqual(res.secureProof.emptyClauseDerived, true);
  assert.strictEqual(res.failureProof, null);
  const lastStep = res.secureProof.minimalProof.proofSteps.slice(-1)[0];
  assert.strictEqual(lastStep.status, 'empty');
});

test('Test 14b: Invalid password propositions saturate on KB ∧ ¬SECURE and derive □ on KB ∧ SECURE', () => {
  const res = Resolution.verifyPasswordSecurityByResolution({
    L: true,
    U: true,
    D: true,
    N: true,
    S: true,
    P: true, // Predictable pattern detected!
    R: false
  });
  assert.strictEqual(res.isSecure, false);
  assert.strictEqual(res.secureProof.status, 'SATISFIABLE');
  assert.strictEqual(res.secureProof.emptyClauseDerived, false);
  assert.ok(res.failureProof !== null);
  assert.strictEqual(res.failureProof.status, 'UNSATISFIABLE');
  assert.strictEqual(res.failureProof.emptyClauseDerived, true);
});

test('Resolution: Duplicate literals deduplicated and tautological resolvents handled safely', () => {
  const res = Resolution.resolveClauses([
    { literals: [{ name: 'A', negated: false }, { name: 'B', negated: false }], source: 'KB' },
    { literals: [{ name: 'A', negated: true }, { name: 'B', negated: true }], source: 'KB' }
  ]);
  // Resolving {A, B} and {¬A, ¬B} on A yields {B, ¬B} (tautology), pruned!
  assert.strictEqual(res.status, 'SATISFIABLE');
  assert.strictEqual(res.emptyClauseDerived, false);
  assert.ok(res.stats.tautologiesPruned >= 1);
});

console.log(`\nResolution Test Summary: ${passed} passed, ${failed} failed.`);
if (failed > 0) process.exit(1);
