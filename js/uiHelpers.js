/**
 * LogicLock Pro — Shared UI Rendering Helpers
 * Safely escapes text and renders reusable proposition, truth-table,
 * and resolution-proof UI fragments.
 */
(function (root) {
  'use strict';

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function renderBoolBadge(val, invertColors = false) {
    const isGood = invertColors ? !val : val;
    const cls = isGood ? 'badge-success' : 'badge-danger';
    return `<span class="badge ${cls}">${val ? 'TRUE' : 'FALSE'}</span>`;
  }

  function renderPropositionsGrid(propositions, Logic) {
    return Logic.POLICY_PROPOSITIONS.map((meta) => {
      const val = Boolean(propositions[meta.symbol]);
      const satisfied = val === meta.requiredValue;
      const stateCls = satisfied ? 'pass' : 'fail';
      const reqText = meta.requiredValue ? 'Required: TRUE' : 'Required: FALSE';
      return `
        <div class="prop-item ${stateCls}">
          <span class="prop-symbol">${escapeHtml(meta.symbol)}</span>
          <div class="prop-info">
            <div class="prop-name">${escapeHtml(meta.name)}</div>
            <div class="prop-desc">${escapeHtml(meta.description)} (${reqText})</div>
          </div>
          ${renderBoolBadge(val, !meta.requiredValue)}
        </div>
      `;
    }).join('');
  }

  /**
   * Render a complete Resolution Refutation report from a ResolutionEngine result.
   */
  function renderResolutionReport(result, titlePrefix = '') {
    if (!result) return '';

    const statusBadge = result.emptyClauseDerived
      ? '<span class="badge badge-success">UNSATISFIABLE (Empty Clause □ Derived)</span>'
      : result.status === 'SATISFIABLE'
        ? '<span class="badge badge-warning">SATISFIABLE (Saturated — No □)</span>'
        : '<span class="badge badge-danger">LIMIT REACHED</span>';

    const cnfHtml = (result.cnfTransformations || [])
      .map(
        (item) => `
        <div class="cnf-step-item">
          <div class="cnf-step-title">${escapeHtml(item.label)}: ${escapeHtml(item.original)}</div>
          <div class="cnf-step-expr">CNF: ${escapeHtml(item.cnfExpression)}</div>
        </div>
      `
      )
      .join('');

    const clausesHtml = (result.initialClauses || [])
      .map((c) => {
        const cls = c.source === 'Negated Goal' ? 'from-goal' : '';
        return `<span class="clause-chip ${cls}"><span class="clause-id">${escapeHtml(c.id)}</span> ${escapeHtml(c.formatted)}</span>`;
      })
      .join('');

    const proofSteps =
      result.minimalProof && result.minimalProof.proofSteps.length > 0
        ? result.minimalProof.proofSteps
        : [];

    const minimalProofHtml =
      proofSteps.length > 0
        ? `
        <div class="mt-16">
          <h4 class="mb-12" style="font-size:0.92rem;color:var(--accent-cyan);">Minimal Refutation Proof Path (${proofSteps.length} steps to □)</h4>
          <div class="proof-path-list">
            ${proofSteps
              .map(
                (s) => `
              <div class="proof-step-card ${s.status === 'empty' ? 'empty-derived' : ''}">
                <div class="flex-row" style="justify-content:space-between;">
                  <span class="mono" style="font-size:0.82rem;color:var(--accent-cyan);">Step #${s.stepNumber}: Resolve <strong>${escapeHtml(s.clauseA.id)}</strong> &amp; <strong>${escapeHtml(s.clauseB.id)}</strong> on <strong>${escapeHtml(s.complementaryLiteral)}</strong></span>
                  <span class="badge ${s.status === 'empty' ? 'badge-success' : 'badge-violet'}">${s.status === 'empty' ? 'EMPTY CLAUSE □' : escapeHtml(s.resolventId || '')}</span>
                </div>
                <div class="mono" style="font-size:0.82rem;color:var(--text-secondary);">
                  ${escapeHtml(s.clauseA.formatted)} + ${escapeHtml(s.clauseB.formatted)} ⊢ <strong style="color:var(--text-primary);">${escapeHtml(s.resolventFormatted)}</strong>
                </div>
              </div>
            `
              )
              .join('')}
          </div>
        </div>
      `
        : '';

    const fullStepsRows = (result.steps || [])
      .map((s) => {
        const badgeCls =
          s.status === 'empty'
            ? 'badge-success'
            : s.status === 'new'
              ? 'badge-cyan'
              : s.status === 'tautology'
                ? 'badge-warning'
                : 'badge-neutral';
        return `
          <tr>
            <td class="mono">${s.stepNumber}</td>
            <td class="mono">${escapeHtml(s.clauseA.id)}: ${escapeHtml(s.clauseA.formatted)}</td>
            <td class="mono">${escapeHtml(s.clauseB.id)}: ${escapeHtml(s.clauseB.formatted)}</td>
            <td class="mono">${escapeHtml(s.complementaryLiteral)}</td>
            <td class="mono">${s.resolventId ? `${escapeHtml(s.resolventId)}: ` : ''}${escapeHtml(s.resolventFormatted)}</td>
            <td><span class="badge ${badgeCls}">${escapeHtml(s.status)}</span></td>
          </tr>
        `;
      })
      .join('');

    return `
      <div class="card mt-16">
        <div class="card-header">
          <div>
            <div class="card-title">${escapeHtml(titlePrefix ? `${titlePrefix} — ` : '')}Resolution Verification Result</div>
            <div class="card-subtitle mono">Goal: ${escapeHtml(result.goal || '')} | Negated Goal: ${escapeHtml(result.negatedGoal || '')}</div>
          </div>
          ${statusBadge}
        </div>

        <div class="callout ${result.emptyClauseDerived ? 'callout-success' : 'callout-warning'} mb-16">
          <div>
            <strong>Conclusion:</strong> ${escapeHtml(result.conclusion)}
            <div class="mt-12 mono" style="font-size:0.78rem;opacity:0.9;">
              Initial Clauses: ${result.stats.initialClauseCount} | Total Clauses: ${result.stats.totalClauses} | Resolution Steps: ${result.stats.resolutionSteps} | Tautologies Pruned: ${result.stats.tautologiesPruned} | Duplicates Skipped: ${result.stats.duplicatesSkipped} | Subsumed Pruned: ${result.stats.subsumedPruned || 0}
            </div>
          </div>
        </div>

        <h4 class="mb-12" style="font-size:0.9rem;color:var(--text-secondary);">Initial CNF Clauses (KB &amp; Negated Goal)</h4>
        <div class="clause-chip-list mb-16">${clausesHtml}</div>

        ${minimalProofHtml}

        <details class="mt-16">
          <summary style="cursor:pointer;font-size:0.86rem;font-weight:600;color:var(--accent-cyan);">
            View Full CNF Conversion Breakdown (${(result.cnfTransformations || []).length} formulas)
          </summary>
          <div class="cnf-step-list mt-12">${cnfHtml}</div>
        </details>

        <details class="mt-12" ${proofSteps.length === 0 ? 'open' : ''}>
          <summary style="cursor:pointer;font-size:0.86rem;font-weight:600;color:var(--accent-cyan);">
            View Complete Resolution Trace Table (${(result.steps || []).length} steps)
          </summary>
          <div class="table-wrap mt-12">
            <table class="data-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Clause 1</th>
                  <th>Clause 2</th>
                  <th>Complementary</th>
                  <th>Resolvent</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                ${fullStepsRows || '<tr><td colspan="6" style="text-align:center;color:var(--text-muted);">No resolution steps needed.</td></tr>'}
              </tbody>
            </table>
          </div>
        </details>
      </div>
    `;
  }

  root.LogicLock = root.LogicLock || {};
  root.LogicLock.UI = {
    escapeHtml,
    renderBoolBadge,
    renderPropositionsGrid,
    renderResolutionReport
  };
})(typeof window !== 'undefined' ? window : globalThis);
