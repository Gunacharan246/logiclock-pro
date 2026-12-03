/**
 * LogicLock Pro — Propositional Resolution & Refutation Engine
 * Implements genuine propositional resolution:
 *   - Converts premises & negated goal into CNF clauses
 *   - Detects complementary literals
 *   - Applies the resolution rule using unit-preference + BFS ordering
 *   - Removes duplicate literals, prunes tautologies & duplicate clauses
 *   - Detects empty clause □ (contradiction) or saturation (satisfiability)
 *   - Extracts the minimal derivation proof path back from □
 */
(function (root) {
  'use strict';

  const Logic =
    typeof module !== 'undefined' && module.exports
      ? require('./propositionalLogic.js')
      : root.LogicLock.Logic;

  const CNF =
    typeof module !== 'undefined' && module.exports
      ? require('./cnfConverter.js')
      : root.LogicLock.CNF;

  const DEFAULT_MAX_STEPS = 400;
  const DEFAULT_MAX_CLAUSES = 300;

  /**
   * Find all complementary atoms between two clauses.
   * Returns array of atom names where one clause has `atom` and the other has `¬atom`.
   */
  function findComplementaryAtoms(litsA, litsB) {
    const mapA = new Map();
    for (const lit of litsA) {
      mapA.set(lit.name, lit.negated);
    }
    const complements = [];
    for (const lit of litsB) {
      if (mapA.has(lit.name) && mapA.get(lit.name) !== lit.negated) {
        complements.push(lit.name);
      }
    }
    return complements;
  }

  /**
   * Resolve two literal arrays on a specific complementary atom.
   */
  function resolvePairOnAtom(litsA, litsB, atom) {
    const combined = [];
    for (const lit of litsA) {
      if (lit.name !== atom) combined.push(lit);
    }
    for (const lit of litsB) {
      if (lit.name !== atom) combined.push(lit);
    }
    return CNF.deduplicateLiterals(combined);
  }

  /**
   * Check whether clause literals A is a subset of clause literals B (A subsumes B).
   */
  function isSubsetClause(litsA, litsB) {
    if (litsA.length > litsB.length) return false;
    const setB = new Set(litsB.map(CNF.literalToString));
    return litsA.every((lit) => setB.has(CNF.literalToString(lit)));
  }

  /**
   * Backtrack from the empty clause to extract only the clauses and steps
   * that directly participate in the refutation proof.
   */
  function extractMinimalProof(clauses, steps, emptyClauseId) {
    const clauseMap = new Map(clauses.map((c) => [c.id, c]));
    const stepByResultId = new Map();
    for (const s of steps) {
      if (s.resolventId) stepByResultId.set(s.resolventId, s);
    }

    const usedClauseIds = new Set();
    const queue = [emptyClauseId];
    while (queue.length > 0) {
      const id = queue.shift();
      if (usedClauseIds.has(id)) continue;
      usedClauseIds.add(id);
      const clause = clauseMap.get(id);
      if (clause && Array.isArray(clause.parents)) {
        for (const pId of clause.parents) {
          queue.push(pId);
        }
      }
    }

    const proofSteps = [];
    for (const id of Array.from(usedClauseIds)) {
      const s = stepByResultId.get(id);
      if (s) proofSteps.push(s);
    }
    proofSteps.sort((a, b) => a.stepNumber - b.stepNumber);

    return {
      usedClauseIds: Array.from(usedClauseIds),
      proofSteps
    };
  }

  /**
   * Run propositional resolution on an array of initial clause objects:
   *   [{ literals: [{name, negated}], source: 'KB' | 'Negated Goal' }]
   *
   * @param {Array} initialClauseSpecs
   * @param {Object} [options]
   */
  function resolveClauses(initialClauseSpecs, options = {}) {
    const maxSteps = options.maxSteps || DEFAULT_MAX_STEPS;
    const maxClauses = options.maxClauses || DEFAULT_MAX_CLAUSES;

    const clauses = [];
    const knownKeys = new Set();
    let nextIdNum = 1;

    function addClause(literals, source, parents = null, resolvedOn = null) {
      const clean = CNF.deduplicateLiterals(literals);
      if (CNF.isTautologyClause(clean)) {
        return { added: false, reason: 'tautology' };
      }
      const key = CNF.clauseKey(clean);
      if (knownKeys.has(key)) {
        return { added: false, reason: 'duplicate' };
      }
      const id = `C${nextIdNum}`;
      nextIdNum += 1;
      const clause = {
        id,
        literals: clean,
        formatted: CNF.formatClause(clean),
        key,
        source,
        parents,
        resolvedOn,
        isEmpty: clean.length === 0,
        subsumed: false
      };
      clauses.push(clause);
      knownKeys.add(key);
      return { added: true, clause };
    }

    let initialTautologies = 0;
    let initialDuplicates = 0;
    let subsumedPruned = 0;
    let immediateEmptyClause = null;

    for (const spec of initialClauseSpecs) {
      const res = addClause(spec.literals, spec.source || 'KB', null, null);
      if (!res.added) {
        if (res.reason === 'tautology') initialTautologies += 1;
        else if (res.reason === 'duplicate') initialDuplicates += 1;
      } else if (res.clause.isEmpty) {
        immediateEmptyClause = res.clause;
      }
    }

    // Mark any initial clause strictly subsumed by another initial clause as inactive for search
    for (let i = 0; i < clauses.length; i += 1) {
      if (clauses[i].subsumed) continue;
      for (let j = 0; j < clauses.length; j += 1) {
        if (i === j || clauses[j].subsumed) continue;
        if (isSubsetClause(clauses[i].literals, clauses[j].literals)) {
          clauses[j].subsumed = true;
          subsumedPruned += 1;
        }
      }
    }

    const initialClauses = clauses.slice();
    const steps = [];
    let tautologiesPruned = initialTautologies;
    let duplicatesSkipped = initialDuplicates;

    if (immediateEmptyClause) {
      return {
        status: 'UNSATISFIABLE',
        entailed: true,
        emptyClauseDerived: true,
        emptyClauseId: immediateEmptyClause.id,
        conclusion: 'Empty clause □ was already present in CNF clauses (direct contradiction).',
        initialClauses,
        allClauses: clauses,
        steps,
        minimalProof: extractMinimalProof(clauses, steps, immediateEmptyClause.id),
        stats: {
          initialClauseCount: initialClauses.length,
          totalClauses: clauses.length,
          resolutionSteps: 0,
          tautologiesPruned,
          duplicatesSkipped,
          subsumedPruned
        }
      };
    }

    const attemptedPairs = new Set();
    let stepNumber = 0;
    let emptyClause = null;

    while (!emptyClause && stepNumber < maxSteps && clauses.length < maxClauses) {
      // Collect candidate active pairs (i < j) that haven't been attempted and share complementary literals
      let bestPair = null;

      for (let i = 0; i < clauses.length; i += 1) {
        if (clauses[i].subsumed) continue;
        for (let j = i + 1; j < clauses.length; j += 1) {
          if (clauses[j].subsumed) continue;
          const pairKey = `${clauses[i].id}|${clauses[j].id}`;
          if (attemptedPairs.has(pairKey)) continue;

          const complements = findComplementaryAtoms(clauses[i].literals, clauses[j].literals);
          if (complements.length === 0) {
            attemptedPairs.add(pairKey);
            continue;
          }

          // Score pair: lower is better (unit preference + shortest clauses + goal relevance)
          const lenScore = clauses[i].literals.length + clauses[j].literals.length;
          const goalBonus =
            clauses[i].source === 'Negated Goal' || clauses[j].source === 'Negated Goal' ? -0.5 : 0;
          const score = lenScore + goalBonus;

          if (!bestPair || score < bestPair.score) {
            bestPair = { i, j, pairKey, complements, score };
          }
        }
      }

      if (!bestPair) {
        // Saturation reached: no unresolved complementary pairs remain
        break;
      }

      attemptedPairs.add(bestPair.pairKey);
      const ci = clauses[bestPair.i];
      const cj = clauses[bestPair.j];

      for (const atom of bestPair.complements) {
        const resolventLits = resolvePairOnAtom(ci.literals, cj.literals, atom);
        const resolventFormatted = CNF.formatClause(resolventLits);
        const isTaut = CNF.isTautologyClause(resolventLits);

        stepNumber += 1;

        if (isTaut) {
          tautologiesPruned += 1;
          steps.push({
            stepNumber,
            clauseA: { id: ci.id, formatted: ci.formatted },
            clauseB: { id: cj.id, formatted: cj.formatted },
            complementaryLiteral: `${atom} / ¬${atom}`,
            resolventId: null,
            resolventFormatted,
            status: 'tautology',
            note: 'Tautological resolvent pruned (contains complementary literals).'
          });
          continue;
        }

        // Forward subsumption check: skip if an existing active clause is already a subset of resolventLits
        if (resolventLits.length > 0 && clauses.some((c) => !c.subsumed && isSubsetClause(c.literals, resolventLits))) {
          const isExactDup = knownKeys.has(CNF.clauseKey(resolventLits));
          if (isExactDup) {
            duplicatesSkipped += 1;
          } else {
            subsumedPruned += 1;
          }
          steps.push({
            stepNumber,
            clauseA: { id: ci.id, formatted: ci.formatted },
            clauseB: { id: cj.id, formatted: cj.formatted },
            complementaryLiteral: `${atom} / ¬${atom}`,
            resolventId: null,
            resolventFormatted,
            status: isExactDup ? 'duplicate' : 'subsumed',
            note: isExactDup
              ? 'Duplicate clause already exists in knowledge base.'
              : 'Subsumed by a stronger existing clause.'
          });
          continue;
        }

        const addRes = addClause(resolventLits, 'Derived', [ci.id, cj.id], atom);
        if (!addRes.added && addRes.reason === 'duplicate') {
          duplicatesSkipped += 1;
          steps.push({
            stepNumber,
            clauseA: { id: ci.id, formatted: ci.formatted },
            clauseB: { id: cj.id, formatted: cj.formatted },
            complementaryLiteral: `${atom} / ¬${atom}`,
            resolventId: null,
            resolventFormatted,
            status: 'duplicate',
            note: 'Duplicate clause already exists in knowledge base.'
          });
          continue;
        }

        const newClause = addRes.clause;

        // Backward subsumption: mark strictly larger existing clauses as subsumed
        if (!newClause.isEmpty) {
          for (const existing of clauses) {
            if (existing.id !== newClause.id && !existing.subsumed) {
              if (isSubsetClause(newClause.literals, existing.literals)) {
                existing.subsumed = true;
                subsumedPruned += 1;
              }
            }
          }
        }

        steps.push({
          stepNumber,
          clauseA: { id: ci.id, formatted: ci.formatted },
          clauseB: { id: cj.id, formatted: cj.formatted },
          complementaryLiteral: `${atom} / ¬${atom}`,
          resolventId: newClause.id,
          resolventFormatted: newClause.formatted,
          status: newClause.isEmpty ? 'empty' : 'new',
          note: newClause.isEmpty
            ? 'CONTRADICTION! Empty clause □ derived.'
            : `Added new resolvent ${newClause.id}.`
        });

        if (newClause.isEmpty) {
          emptyClause = newClause;
          break;
        }
      }
    }

    if (emptyClause) {
      return {
        status: 'UNSATISFIABLE',
        entailed: true,
        emptyClauseDerived: true,
        emptyClauseId: emptyClause.id,
        conclusion: `Empty clause □ (${emptyClause.id}) derived! KB ∧ ¬Goal is UNSATISFIABLE, therefore KB entails the goal.`,
        initialClauses,
        allClauses: clauses,
        steps,
        minimalProof: extractMinimalProof(clauses, steps, emptyClause.id),
        stats: {
          initialClauseCount: initialClauses.length,
          totalClauses: clauses.length,
          resolutionSteps: steps.length,
          tautologiesPruned,
          duplicatesSkipped,
          subsumedPruned
        }
      };
    }

    const hitLimit = stepNumber >= maxSteps || clauses.length >= maxClauses;
    return {
      status: hitLimit ? 'LIMIT_REACHED' : 'SATISFIABLE',
      entailed: false,
      emptyClauseDerived: false,
      emptyClauseId: null,
      conclusion: hitLimit
        ? 'Search limit reached before deriving empty clause □.'
        : 'Clause set saturated with no empty clause □ derived. KB ∧ ¬Goal is SATISFIABLE, so the goal is NOT entailed.',
      initialClauses,
      allClauses: clauses,
      steps,
      minimalProof: { usedClauseIds: [], proofSteps: [] },
      stats: {
        initialClauseCount: initialClauses.length,
        totalClauses: clauses.length,
        resolutionSteps: steps.length,
        tautologiesPruned,
        duplicatesSkipped,
        subsumedPruned
      }
    };
  }

  /**
   * High-level theorem prover: takes an array of premise formulas and a goal formula,
   * converts premises and NOT(goal) to CNF, and runs resolution refutation.
   *
   * @param {Array<string>} premises
   * @param {string} goalFormula
   * @param {Object} [options]
   */
  function proveEntailment(premises, goalFormula, options = {}) {
    const cleanPremises = (premises || [])
      .map((p) => (typeof p === 'string' ? p.trim() : ''))
      .filter(Boolean);

    if (cleanPremises.length === 0) {
      throw new Error('At least one premise is required for resolution.');
    }
    if (!goalFormula || !goalFormula.trim()) {
      throw new Error('A goal formula is required for resolution refutation.');
    }

    const cnfTransformations = [];
    const clauseSpecs = [];

    cleanPremises.forEach((premise, idx) => {
      const cnf = CNF.convertToCNF(premise);
      cnfTransformations.push({
        label: `Premise ${idx + 1}`,
        source: 'KB',
        ...cnf
      });
      for (const cl of cnf.clauses) {
        clauseSpecs.push({ literals: cl, source: 'KB' });
      }
    });

    const negatedGoalExpr = `NOT (${goalFormula.trim()})`;
    const goalCnf = CNF.convertToCNF(negatedGoalExpr);
    cnfTransformations.push({
      label: 'Negated Goal ¬(Goal)',
      source: 'Negated Goal',
      ...goalCnf
    });
    for (const cl of goalCnf.clauses) {
      clauseSpecs.push({ literals: cl, source: 'Negated Goal' });
    }

    const resolution = resolveClauses(clauseSpecs, options);

    return {
      premises: cleanPremises,
      goal: goalFormula.trim(),
      negatedGoal: negatedGoalExpr,
      cnfTransformations,
      ...resolution
    };
  }

  /**
   * Build the LogicLock Pro password knowledge base from proposition truth values
   * and verify SECURE via genuine CNF conversion + resolution refutation.
   * Also proves ¬SECURE via refutation when the password fails policy.
   */
  function verifyPasswordSecurityByResolution(propositions) {
    const facts = [
      propositions.L ? 'L' : 'NOT L',
      propositions.U ? 'U' : 'NOT U',
      propositions.D ? 'D' : 'NOT D',
      propositions.N ? 'N' : 'NOT N',
      propositions.S ? 'S' : 'NOT S',
      propositions.P ? 'P' : 'NOT P',
      propositions.R ? 'R' : 'NOT R'
    ];

    const policyPremise = Logic.POLICY_BICONDITIONAL;
    const premises = [...facts, policyPremise];

    const secureProof = proveEntailment(premises, 'SECURE');
    let failureProof = null;

    if (!secureProof.entailed) {
      failureProof = proveEntailment(premises, 'NOT SECURE');
    }

    return {
      facts,
      policyPremise,
      secureProof,
      failureProof,
      isSecure: secureProof.entailed
    };
  }

  const api = {
    findComplementaryAtoms,
    resolvePairOnAtom,
    resolveClauses,
    proveEntailment,
    verifyPasswordSecurityByResolution
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.LogicLock = root.LogicLock || {};
    root.LogicLock.Resolution = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
