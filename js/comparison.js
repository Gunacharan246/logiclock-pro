/**
 * LogicLock Pro — Local Password Comparison Controller
 * Analyzes two sample passwords side-by-side completely in memory.
 * Never logs, transmits, or retains either password after clearing/reset.
 */
(function (root) {
  'use strict';

  function initComparison() {
    const Analyzer = root.LogicLock.Analyzer;
    const Logic = root.LogicLock.Logic;
    const Charts = root.LogicLock.Charts;
    const UI = root.LogicLock.UI;

    const inputA = document.getElementById('cmp-input-a');
    const inputB = document.getElementById('cmp-input-b');
    const toggleA = document.getElementById('cmp-toggle-a');
    const toggleB = document.getElementById('cmp-toggle-b');
    const compareBtn = document.getElementById('cmp-run-btn');
    const clearBtn = document.getElementById('cmp-clear-btn');
    const demoBtn = document.getElementById('cmp-demo-btn');
    const resultsWrap = document.getElementById('cmp-results');

    if (!inputA || !inputB || !resultsWrap) return;

    function wireVisibilityToggle(btn, input) {
      if (!btn) return;
      btn.addEventListener('click', () => {
        const isPass = input.type === 'password';
        input.type = isPass ? 'text' : 'password';
        btn.setAttribute('aria-label', isPass ? 'Hide password' : 'Show password');
        btn.innerHTML = root.LogicLock.Icons.svg(isPass ? 'eyeOff' : 'eye');
      });
    }

    wireVisibilityToggle(toggleA, inputA);
    wireVisibilityToggle(toggleB, inputB);

    function renderComparison() {
      const valA = inputA.value;
      const valB = inputB.value;

      if (!valA && !valB) {
        resultsWrap.innerHTML = `
          <div class="empty-state">
            ${root.LogicLock.Icons.svg('scale')}
            <h4>Enter Two Sample Passwords to Compare</h4>
            <p>Both passwords are evaluated locally in browser memory and immediately discarded when cleared.</p>
          </div>
        `;
        return;
      }

      const resA = Analyzer.analyzePassword(valA);
      const resB = Analyzer.analyzePassword(valB);

      const winnerText =
        resA.logicEvaluation.isSecure && !resB.logicEvaluation.isSecure
          ? 'Password A satisfies formal logical verification while Password B fails.'
          : !resA.logicEvaluation.isSecure && resB.logicEvaluation.isSecure
            ? 'Password B satisfies formal logical verification while Password A fails.'
            : resA.score > resB.score
              ? `Password A scores higher heuristically (${resA.score} vs ${resB.score}).`
              : resB.score > resA.score
                ? `Password B scores higher heuristically (${resB.score} vs ${resA.score}).`
                : `Both passwords achieved an equal heuristic score (${resA.score}/100).`;

      const propRows = Logic.POLICY_PROPOSITIONS.map((meta) => {
        const aVal = resA.propositions[meta.symbol];
        const bVal = resB.propositions[meta.symbol];
        return `
          <tr>
            <td class="mono"><strong>${meta.symbol}</strong></td>
            <td>${UI.escapeHtml(meta.name)}</td>
            <td>${UI.renderBoolBadge(aVal, !meta.requiredValue)}</td>
            <td>${UI.renderBoolBadge(bVal, !meta.requiredValue)}</td>
          </tr>
        `;
      }).join('');

      resultsWrap.innerHTML = `
        <div class="callout callout-info mb-16">
          ${root.LogicLock.Icons.svg('info')}
          <div><strong>Comparison Verdict:</strong> ${UI.escapeHtml(winnerText)}</div>
        </div>

        <div class="grid grid-2">
          <div class="card">
            <div class="card-header">
              <div class="card-title">Password A Summary</div>
              <span class="badge badge-${resA.classification.tier}">${resA.score}/100 · ${UI.escapeHtml(resA.classification.label)}</span>
            </div>
            <div class="flex-row mb-12">
              <span>Formal Policy (SECURE):</span>
              <span class="badge ${resA.logicEvaluation.isSecure ? 'badge-success' : 'badge-danger'}">${resA.logicEvaluation.isSecure ? 'TRUE (PASS)' : 'FALSE (FAIL)'}</span>
            </div>
            <p class="card-subtitle mb-12">Length: ${resA.length} chars · Unique: ${resA.counts.unique} · Classes: ${resA.counts.activeClasses}/4</p>
            <strong style="font-size:0.84rem;color:var(--text-secondary);">Recommendations:</strong>
            <ul class="rec-list mt-12">
              ${resA.recommendations.map((r) => `<li class="rec-item"><span>${UI.escapeHtml(r)}</span></li>`).join('')}
            </ul>
          </div>

          <div class="card">
            <div class="card-header">
              <div class="card-title">Password B Summary</div>
              <span class="badge badge-${resB.classification.tier}">${resB.score}/100 · ${UI.escapeHtml(resB.classification.label)}</span>
            </div>
            <div class="flex-row mb-12">
              <span>Formal Policy (SECURE):</span>
              <span class="badge ${resB.logicEvaluation.isSecure ? 'badge-success' : 'badge-danger'}">${resB.logicEvaluation.isSecure ? 'TRUE (PASS)' : 'FALSE (FAIL)'}</span>
            </div>
            <p class="card-subtitle mb-12">Length: ${resB.length} chars · Unique: ${resB.counts.unique} · Classes: ${resB.counts.activeClasses}/4</p>
            <strong style="font-size:0.84rem;color:var(--text-secondary);">Recommendations:</strong>
            <ul class="rec-list mt-12">
              ${resB.recommendations.map((r) => `<li class="rec-item"><span>${UI.escapeHtml(r)}</span></li>`).join('')}
            </ul>
          </div>
        </div>

        <div class="grid grid-2 mt-16">
          <div class="card">
            <div class="card-header">
              <div class="card-title">Metric Comparison Chart</div>
            </div>
            <div class="chart-box">
              <canvas id="cmp-chart-canvas"></canvas>
            </div>
          </div>

          <div class="card">
            <div class="card-header">
              <div class="card-title">Proposition Matrix (A vs B)</div>
            </div>
            <div class="table-wrap">
              <table class="data-table">
                <thead>
                  <tr>
                    <th>Prop</th>
                    <th>Condition</th>
                    <th>Password A</th>
                    <th>Password B</th>
                  </tr>
                </thead>
                <tbody>${propRows}</tbody>
              </table>
            </div>
          </div>
        </div>
      `;

      const canvas = document.getElementById('cmp-chart-canvas');
      Charts.drawComparisonChart(canvas, resA, resB);
    }

    if (compareBtn) compareBtn.addEventListener('click', renderComparison);
    inputA.addEventListener('input', renderComparison);
    inputB.addEventListener('input', renderComparison);

    if (clearBtn) {
      clearBtn.addEventListener('click', () => {
        inputA.value = '';
        inputB.value = '';
        inputA.type = 'password';
        inputB.type = 'password';
        if (toggleA) toggleA.innerHTML = root.LogicLock.Icons.svg('eye');
        if (toggleB) toggleB.innerHTML = root.LogicLock.Icons.svg('eye');
        renderComparison();
      });
    }

    if (demoBtn) {
      demoBtn.addEventListener('click', () => {
        inputA.value = 'Summer2026!';
        inputB.value = 'V9#kQ2!mT8$xR4@z';
        renderComparison();
      });
    }

    renderComparison();
  }

  root.LogicLock = root.LogicLock || {};
  root.LogicLock.Comparison = { initComparison };
})(typeof window !== 'undefined' ? window : globalThis);
