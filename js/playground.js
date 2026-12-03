/**
 * LogicLock Pro — Interactive Logic Playground Controller
 * Allows manual TRUE/FALSE toggling of L, U, D, N, S, P, R and dynamically
 * updates logical evaluation, step-by-step trace, truth table neighborhood,
 * SVG logic gate flow, and live resolution refutation.
 */
(function (root) {
  'use strict';

  const DEFAULT_STATE = {
    L: true,
    U: true,
    D: true,
    N: true,
    S: true,
    P: false,
    R: false
  };

  const PRESETS = {
    allValid: { L: true, U: true, D: true, N: true, S: true, P: false, R: false },
    predictable: { L: true, U: true, D: true, N: true, S: true, P: true, R: false },
    repetitive: { L: true, U: true, D: true, N: true, S: true, P: false, R: true },
    tooShort: { L: false, U: true, D: true, N: true, S: true, P: false, R: false },
    allFalse: { L: false, U: false, D: false, N: false, S: false, P: true, R: true }
  };

  function initPlayground() {
    const Logic = root.LogicLock.Logic;
    const TruthTable = root.LogicLock.TruthTable;
    const Resolution = root.LogicLock.Resolution;
    const Charts = root.LogicLock.Charts;
    const UI = root.LogicLock.UI;

    const togglesEl = document.getElementById('pg-toggles');
    const summaryEl = document.getElementById('pg-summary');
    const traceEl = document.getElementById('pg-trace');
    const diagramEl = document.getElementById('pg-diagram');
    const truthEl = document.getElementById('pg-truth-row');
    const proofEl = document.getElementById('pg-resolution');
    const resetBtn = document.getElementById('pg-reset-btn');
    const presetButtons = document.querySelectorAll('[data-pg-preset]');

    if (!togglesEl) return;

    let state = { ...DEFAULT_STATE };

    function render() {
      // 1. Toggle controls
      togglesEl.innerHTML = Logic.POLICY_PROPOSITIONS.map((meta) => {
        const val = state[meta.symbol];
        const expectedText = meta.requiredValue ? 'Policy expects TRUE' : 'Policy expects FALSE';
        return `
          <div class="toggle-row">
            <div>
              <div class="flex-row" style="gap:8px;">
                <span class="prop-symbol" style="width:28px;height:28px;font-size:0.82rem;">${meta.symbol}</span>
                <strong style="font-size:0.9rem;">${UI.escapeHtml(meta.name)}</strong>
              </div>
              <div class="prop-desc" style="margin-top:4px;">${UI.escapeHtml(meta.description)} · ${expectedText}</div>
            </div>
            <button type="button" class="switch-btn ${val ? 'is-true' : 'is-false'}" data-prop="${meta.symbol}" aria-pressed="${val}">
              ${val ? 'TRUE' : 'FALSE'}
            </button>
          </div>
        `;
      }).join('');

      togglesEl.querySelectorAll('[data-prop]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const sym = btn.getAttribute('data-prop');
          state[sym] = !state[sym];
          render();
        });
      });

      // 2. Evaluate policy dynamically
      const evalResult = Logic.evaluateSecurityPolicy(state);
      const badgeCls = evalResult.isSecure ? 'badge-success' : 'badge-danger';
      const failedText =
        evalResult.failedConditions.length === 0
          ? 'None — all 7 logical conditions satisfied.'
          : evalResult.failedConditions.map((f) => `${f.symbol} (${f.name})`).join(', ');

      summaryEl.innerHTML = `
        <div class="flex-row" style="justify-content:space-between;margin-bottom:12px;">
          <span class="mono" style="font-size:0.86rem;color:var(--text-secondary);">SECURE ↔ ${UI.escapeHtml(evalResult.formattedFormula)}</span>
          <span class="badge ${badgeCls}">SECURE = ${evalResult.isSecure ? 'TRUE' : 'FALSE'}</span>
        </div>
        <div class="hero-formula-box">
          <div class="formula-label">Live Substituted Expression</div>
          <div class="formula-code">${UI.escapeHtml(evalResult.substitutedExpression)} = ${evalResult.isSecure ? 'TRUE' : 'FALSE'}</div>
        </div>
        <div class="callout ${evalResult.isSecure ? 'callout-success' : 'callout-danger'} mt-12">
          <div>
            <strong>${evalResult.isSecure ? 'Policy Satisfied:' : 'Violated Conditions:'}</strong>
            ${UI.escapeHtml(failedText)}
          </div>
        </div>
      `;

      // 3. Step-by-step evaluation trace
      traceEl.innerHTML = evalResult.trace
        .map(
          (step, idx) => `
          <tr>
            <td class="mono">${idx + 1}</td>
            <td class="mono">${UI.escapeHtml(step.operator)}</td>
            <td class="mono wrap-cell">${UI.escapeHtml(step.expression)}</td>
            <td><span class="badge ${step.value ? 'badge-success' : 'badge-danger'}">${step.value ? 'TRUE' : 'FALSE'}</span></td>
          </tr>
        `
        )
        .join('');

      // 4. Live SVG Logic Flow Diagram
      Charts.renderLogicFlowDiagram(diagramEl, evalResult);

      // 5. Truth table active row + neighboring context rows
      const tt = TruthTable.generateTruthTable(
        Logic.POLICY_FORMULA,
        ['L', 'U', 'D', 'N', 'S', 'P', 'R'],
        state
      );
      const activeIdx = tt.activeRowIndex;
      const start = Math.max(0, activeIdx - 2);
      const end = Math.min(tt.rows.length, activeIdx + 3);
      const slice = tt.rows.slice(start, end);

      truthEl.innerHTML = `
        <div class="card-subtitle mb-12">
          Active combination matches <strong>Row #${activeIdx + 1} of ${tt.totalRows}</strong> (only 1 of 128 rows satisfies SECURE = TRUE).
        </div>
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Row</th>
                ${tt.variables.map((v) => `<th>${v}</th>`).join('')}
                <th>SECURE</th>
              </tr>
            </thead>
            <tbody>
              ${slice
                .map(
                  (r) => `
                <tr class="${r.isActive ? 'row-highlight' : ''}">
                  <td class="mono">#${r.index}</td>
                  ${tt.variables
                    .map(
                      (v) =>
                        `<td class="mono" style="color:${r.assignment[v] ? '#34D399' : '#F87171'};">${r.assignment[v] ? 'T' : 'F'}</td>`
                    )
                    .join('')}
                  <td><span class="badge ${r.result ? 'badge-success' : 'badge-danger'}">${r.result ? 'TRUE' : 'FALSE'}</span></td>
                </tr>
              `
                )
                .join('')}
            </tbody>
          </table>
        </div>
      `;

      // 6. Fresh live resolution demonstration
      const resVerification = Resolution.verifyPasswordSecurityByResolution(state);
      const primaryHtml = UI.renderResolutionReport(
        resVerification.secureProof,
        'Prove SECURE (KB ∧ ¬SECURE)'
      );
      const secondaryHtml = resVerification.failureProof
        ? UI.renderResolutionReport(
            resVerification.failureProof,
            'Refutation of Security (KB ∧ SECURE)'
          )
        : '';
      proofEl.innerHTML = primaryHtml + secondaryHtml;
    }

    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        state = { ...DEFAULT_STATE };
        render();
      });
    }

    presetButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.getAttribute('data-pg-preset');
        if (PRESETS[key]) {
          state = { ...PRESETS[key] };
          render();
        }
      });
    });

    render();
  }

  root.LogicLock = root.LogicLock || {};
  root.LogicLock.Playground = { initPlayground };
})(typeof window !== 'undefined' ? window : globalThis);
