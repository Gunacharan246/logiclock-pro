/**
 * LogicLock Pro — Dynamic Truth Table Generator
 * Generates complete 2^n truth tables for arbitrary propositional formulas,
 * classifies formulas (Tautology / Contradiction / Contingency), and locates matching assignments.
 */
(function (root) {
  'use strict';

  const Logic =
    typeof module !== 'undefined' && module.exports
      ? require('./propositionalLogic.js')
      : root.LogicLock.Logic;

  const MAX_VARIABLES = 8; // 2^8 = 256 rows max for interactive responsiveness

  /**
   * Generate a full truth table for a propositional logic formula.
   * @param {string} formula
   * @param {Array<string>} [preferredVarOrder]
   * @param {Object} [highlightAssignment]
   */
  function generateTruthTable(formula, preferredVarOrder = null, highlightAssignment = null) {
    const ast = Logic.parse(formula);
    const extractedVars = Logic.extractVariables(ast);

    let variables;
    if (Array.isArray(preferredVarOrder) && preferredVarOrder.length > 0) {
      const set = new Set(extractedVars);
      const ordered = preferredVarOrder.filter((v) => set.has(v));
      const extras = extractedVars.filter((v) => !ordered.includes(v));
      variables = ordered.concat(extras);
    } else {
      variables = extractedVars;
    }

    if (variables.length > MAX_VARIABLES) {
      throw new Error(
        `Truth table supports up to ${MAX_VARIABLES} distinct variables (found ${variables.length}).`
      );
    }

    const totalRows = 1 << variables.length;
    const rows = [];
    let trueCount = 0;
    let activeRowIndex = -1;

    for (let mask = totalRows - 1; mask >= 0; mask -= 1) {
      const assignment = {};
      for (let bit = 0; bit < variables.length; bit += 1) {
        const shift = variables.length - 1 - bit;
        assignment[variables[bit]] = Boolean((mask >> shift) & 1);
      }

      const result = Logic.evaluateAST(ast, assignment);
      if (result) trueCount += 1;

      let isActive = false;
      if (highlightAssignment) {
        isActive = variables.every(
          (v) => v in highlightAssignment && Boolean(highlightAssignment[v]) === assignment[v]
        );
      }

      const rowIndex = rows.length;
      if (isActive) activeRowIndex = rowIndex;

      rows.push({
        index: rowIndex + 1,
        assignment,
        result,
        isActive
      });
    }

    let classification = 'Contingent (Satisfiable)';
    if (trueCount === totalRows) {
      classification = 'Tautology (Always TRUE)';
    } else if (trueCount === 0) {
      classification = 'Contradiction (Unsatisfiable)';
    }

    return {
      formula,
      formatted: Logic.formatAST(ast, true),
      variables,
      totalRows,
      trueCount,
      falseCount: totalRows - trueCount,
      classification,
      isTautology: trueCount === totalRows,
      isContradiction: trueCount === 0,
      isSatisfiable: trueCount > 0,
      activeRowIndex,
      rows
    };
  }

  const api = {
    MAX_VARIABLES,
    generateTruthTable
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.LogicLock = root.LogicLock || {};
    root.LogicLock.TruthTable = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
