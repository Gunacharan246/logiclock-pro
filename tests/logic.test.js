/**
 * LogicLock Pro — Unit Tests for Password Analyzer, Propositional Logic Engine, and Truth Tables
 * Run with: node tests/logic.test.js
 */
'use strict';

const assert = require('assert');
const Logic = require('../js/propositionalLogic.js');
const TruthTable = require('../js/truthTable.js');
const Analyzer = require('../js/passwordAnalyzer.js');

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

// 1. Empty password
test('Test 1: Empty password yields Weak score 0 and SECURE = FALSE', () => {
  const res = Analyzer.analyzePassword('');
  assert.strictEqual(res.isEmpty, true);
  assert.strictEqual(res.score, 0);
  assert.strictEqual(res.classification.label, 'Weak');
  assert.strictEqual(res.propositions.L, false);
  assert.strictEqual(res.propositions.U, false);
  assert.strictEqual(res.propositions.D, false);
  assert.strictEqual(res.propositions.N, false);
  assert.strictEqual(res.propositions.S, false);
  assert.strictEqual(res.propositions.P, false);
  assert.strictEqual(res.propositions.R, false);
  assert.strictEqual(res.logicEvaluation.isSecure, false);
});

// 2. Short password
test('Test 2: Short password fails L (length < 12) and SECURE = FALSE', () => {
  const res = Analyzer.analyzePassword('A1!bC9@');
  assert.strictEqual(res.length, 7);
  assert.strictEqual(res.propositions.L, false);
  assert.strictEqual(res.propositions.U, true);
  assert.strictEqual(res.propositions.D, true);
  assert.strictEqual(res.propositions.N, true);
  assert.strictEqual(res.propositions.S, true);
  assert.strictEqual(res.logicEvaluation.isSecure, false);
});

// 3. Only lowercase characters
test('Test 3: Only lowercase characters sets only D=TRUE (with L if >=12) and fails U, N, S', () => {
  const res = Analyzer.analyzePassword('correcthorse');
  assert.strictEqual(res.propositions.L, true);
  assert.strictEqual(res.propositions.D, true);
  assert.strictEqual(res.propositions.U, false);
  assert.strictEqual(res.propositions.N, false);
  assert.strictEqual(res.propositions.S, false);
  assert.strictEqual(res.logicEvaluation.isSecure, false);
});

// 4. Uppercase and lowercase
test('Test 4: Uppercase and lowercase sets U=TRUE, D=TRUE while N=FALSE, S=FALSE', () => {
  const res = Analyzer.analyzePassword('SecurePhrase');
  assert.strictEqual(res.propositions.U, true);
  assert.strictEqual(res.propositions.D, true);
  assert.strictEqual(res.propositions.N, false);
  assert.strictEqual(res.propositions.S, false);
  assert.strictEqual(res.logicEvaluation.isSecure, false);
});

// 5. Numbers included
test('Test 5: Numbers included sets N=TRUE', () => {
  const res = Analyzer.analyzePassword('SecurePhrase29');
  assert.strictEqual(res.propositions.L, true);
  assert.strictEqual(res.propositions.U, true);
  assert.strictEqual(res.propositions.D, true);
  assert.strictEqual(res.propositions.N, true);
  assert.strictEqual(res.propositions.S, false);
  assert.strictEqual(res.logicEvaluation.isSecure, false);
});

// 6. Special characters included
test('Test 6: Special characters included sets S=TRUE', () => {
  const res = Analyzer.analyzePassword('Secure#Phrase29');
  assert.strictEqual(res.propositions.S, true);
  assert.strictEqual(res.counts.special, 1);
  assert.strictEqual(res.propositions.P, false);
  assert.strictEqual(res.propositions.R, false);
  assert.strictEqual(res.logicEvaluation.isSecure, true);
});

// 7. Repeated characters
test('Test 7: Repeated characters sets R=TRUE and fails SECURE', () => {
  const res = Analyzer.analyzePassword('Aaa111!!!Xyz9');
  assert.strictEqual(res.propositions.R, true);
  assert.strictEqual(res.repetitionInfo.hasConsecutiveRun, true);
  assert.strictEqual(res.logicEvaluation.isSecure, false);

  const blockRep = Analyzer.analyzePassword('Ab1!Ab1!Ab1!');
  assert.strictEqual(blockRep.propositions.R, true);
  assert.strictEqual(blockRep.repetitionInfo.hasRepeatedChunk, true);
});

// 8. Predictable sequences & dictionary patterns
test('Test 8: Predictable sequences and weak words set P=TRUE and fail SECURE', () => {
  const seqNum = Analyzer.analyzePassword('MyKey!123456Z');
  assert.strictEqual(seqNum.propositions.P, true);
  assert.strictEqual(seqNum.patternInfo.hasNumericSeq, true);
  assert.strictEqual(seqNum.logicEvaluation.isSecure, false);

  const seqAlpha = Analyzer.analyzePassword('MyKey!9Abc#Zx');
  assert.strictEqual(seqAlpha.propositions.P, true);
  assert.strictEqual(seqAlpha.patternInfo.hasAlphaSeq, true);

  const kbWalk = Analyzer.analyzePassword('Qwerty!982#Zx');
  assert.strictEqual(kbWalk.propositions.P, true);
  assert.strictEqual(kbWalk.patternInfo.hasKeyboardWalk, true);

  const dictWord = Analyzer.analyzePassword('P@ssword99#Kx');
  assert.strictEqual(dictWord.propositions.P, true);
  assert.strictEqual(dictWord.patternInfo.hasWeakTerm, true);
});

// 9. Strong sample password
test('Test 9: Strong sample password satisfies all propositions and scores Very Strong', () => {
  const res = Analyzer.analyzePassword('V9#kQ2!mT8$xR4@z');
  assert.strictEqual(res.propositions.L, true);
  assert.strictEqual(res.propositions.U, true);
  assert.strictEqual(res.propositions.D, true);
  assert.strictEqual(res.propositions.N, true);
  assert.strictEqual(res.propositions.S, true);
  assert.strictEqual(res.propositions.P, false);
  assert.strictEqual(res.propositions.R, false);
  assert.strictEqual(res.logicEvaluation.isSecure, true);
  assert.ok(res.score >= 85, `Expected score >= 85, got ${res.score}`);
  assert.strictEqual(res.classification.label, 'Very Strong');
});

// 10. All logical propositions in policy TRUE (L=T, U=T, D=T, N=T, S=T, P=F, R=F)
test('Test 10: All policy conditions satisfied yields SECURE = TRUE', () => {
  const ev = Logic.evaluateSecurityPolicy({
    L: true,
    U: true,
    D: true,
    N: true,
    S: true,
    P: false,
    R: false
  });
  assert.strictEqual(ev.isSecure, true);
  assert.strictEqual(ev.failedConditions.length, 0);
});

// 11. One logical proposition FALSE (each individual failure fails SECURE)
test('Test 11: Any single violated condition yields SECURE = FALSE with exact explanation', () => {
  const base = { L: true, U: true, D: true, N: true, S: true, P: false, R: false };
  for (const sym of ['L', 'U', 'D', 'N', 'S']) {
    const mutated = { ...base, [sym]: false };
    const ev = Logic.evaluateSecurityPolicy(mutated);
    assert.strictEqual(ev.isSecure, false);
    assert.strictEqual(ev.failedConditions.length, 1);
    assert.strictEqual(ev.failedConditions[0].symbol, sym);
  }
  for (const sym of ['P', 'R']) {
    const mutated = { ...base, [sym]: true };
    const ev = Logic.evaluateSecurityPolicy(mutated);
    assert.strictEqual(ev.isSecure, false);
    assert.strictEqual(ev.failedConditions.length, 1);
    assert.strictEqual(ev.failedConditions[0].symbol, sym);
  }
});

// Operator & Truth Table tests
test('Extra: All 5 propositional operators & truth table tautology/contradiction classification', () => {
  const taut = TruthTable.generateTruthTable('(A IMPLIES B) BICONDITIONAL (NOT A OR B)');
  assert.strictEqual(taut.totalRows, 4);
  assert.strictEqual(taut.trueCount, 4);
  assert.strictEqual(taut.isTautology, true);

  const contra = TruthTable.generateTruthTable('A AND NOT A');
  assert.strictEqual(contra.isContradiction, true);
  assert.strictEqual(contra.trueCount, 0);

  const policyTT = TruthTable.generateTruthTable(Logic.POLICY_FORMULA, ['L', 'U', 'D', 'N', 'S', 'P', 'R']);
  assert.strictEqual(policyTT.totalRows, 128);
  assert.strictEqual(policyTT.trueCount, 1);
  assert.strictEqual(policyTT.falseCount, 127);
});

console.log(`\nLogic Test Summary: ${passed} passed, ${failed} failed.`);
if (failed > 0) process.exit(1);
