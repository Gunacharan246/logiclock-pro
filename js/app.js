/**
 * LogicLock Pro — Main Application Controller
 * Coordinates navigation, Dashboard, Password Analyzer, Logic Engine,
 * Resolution Proof Prover, Educational Center, and About views.
 *
 * PRIVACY GUARANTEE:
 * Raw passwords exist only inside the HTML input element during active inspection
 * and are never stored in shared state, localStorage, URLs, or console logs.
 */
(function (root) {
  'use strict';

  const appState = {
    activeSection: 'dashboard',
    currentAnalysis: null, // sanitized analysis result without raw password
    truthTableFilter: 'all',
    truthTablePage: 1,
    truthTablePageSize: 16
  };

  function getActivePropositions() {
    if (appState.currentAnalysis) {
      return { ...appState.currentAnalysis.propositions };
    }
    return { L: false, U: false, D: false, N: false, S: false, P: false, R: false };
  }

  function initNavigation() {
    const sidebar = document.getElementById('sidebar');
    const backdrop = document.getElementById('sidebar-backdrop');
    const openBtn = document.getElementById('mobile-menu-btn');
    const closeBtn = document.getElementById('sidebar-close-btn');
    const navButtons = document.querySelectorAll('[data-nav-target]');
    const sections = document.querySelectorAll('.page-section');
    const topbarTitle = document.getElementById('desktop-section-title');

    const TITLES = {
      dashboard: 'Security Overview Dashboard',
      analyzer: 'Password Analyzer',
      logic: 'Propositional Logic Engine',
      resolution: 'Resolution Refutation Engine',
      playground: 'Interactive Logic Playground',
      comparison: 'Password Comparison',
      education: 'Educational Center',
      about: 'About LogicLock Pro'
    };

    function closeDrawer() {
      sidebar.classList.remove('open');
      backdrop.classList.remove('open');
      if (openBtn) openBtn.setAttribute('aria-expanded', 'false');
    }

    function openDrawer() {
      sidebar.classList.add('open');
      backdrop.classList.add('open');
      if (openBtn) openBtn.setAttribute('aria-expanded', 'true');
    }

    function navigateTo(targetId) {
      if (!TITLES[targetId]) return;
      appState.activeSection = targetId;

      sections.forEach((sec) => {
        sec.classList.toggle('active', sec.id === `section-${targetId}`);
      });

      document.querySelectorAll('.nav-item-btn[data-nav-target]').forEach((btn) => {
        btn.classList.toggle('active', btn.getAttribute('data-nav-target') === targetId);
      });

      if (topbarTitle) {
        topbarTitle.textContent = TITLES[targetId];
      }

      closeDrawer();
      window.scrollTo({ top: 0, behavior: 'smooth' });

      // Refresh dynamic views when navigated to
      if (targetId === 'dashboard') renderDashboard();
      if (targetId === 'logic') renderLogicEngineView();
      if (targetId === 'resolution') renderResolutionPolicyView();
      if (targetId === 'analyzer' && appState.currentAnalysis) {
        drawAnalyzerVisuals(appState.currentAnalysis);
      }
    }

    navButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = btn.getAttribute('data-nav-target');
        navigateTo(target);
      });
    });

    if (openBtn) openBtn.addEventListener('click', openDrawer);
    if (closeBtn) closeBtn.addEventListener('click', closeDrawer);
    if (backdrop) backdrop.addEventListener('click', closeDrawer);

    return { navigateTo };
  }

  /* ========================================================================
     SECTION 1: DASHBOARD
     ======================================================================== */
  function renderDashboard() {
    const Logic = root.LogicLock.Logic;
    const UI = root.LogicLock.UI;

    const statusBadge = document.getElementById('dash-analysis-status');
    const verifyStatusEl = document.getElementById('dash-verify-status');
    const verifyMetaEl = document.getElementById('dash-verify-meta');
    const scoreEl = document.getElementById('dash-score-val');
    const scoreMetaEl = document.getElementById('dash-score-meta');
    const overviewPropsEl = document.getElementById('dash-props-overview');

    const analysis = appState.currentAnalysis;

    if (!analysis) {
      if (statusBadge) statusBadge.textContent = 'Awaiting Input';
      if (verifyStatusEl) {
        verifyStatusEl.textContent = 'Not Evaluated';
        verifyStatusEl.style.color = 'var(--text-secondary)';
      }
      if (verifyMetaEl) verifyMetaEl.textContent = 'Run Password Analyzer to evaluate SECURE.';
      if (scoreEl) scoreEl.textContent = '-- / 100';
      if (scoreMetaEl) scoreMetaEl.textContent = 'No active session password analyzed.';
    } else {
      if (statusBadge) {
        statusBadge.textContent = analysis.isEmpty ? 'Empty Input' : 'Analyzed Locally';
      }
      if (verifyStatusEl) {
        verifyStatusEl.textContent = analysis.logicEvaluation.isSecure ? 'SECURE (TRUE)' : 'FAILED (FALSE)';
        verifyStatusEl.style.color = analysis.logicEvaluation.isSecure
          ? 'var(--status-success)'
          : 'var(--status-danger)';
      }
      if (verifyMetaEl) {
        const failedCount = analysis.logicEvaluation.failedConditions.length;
        verifyMetaEl.textContent =
          failedCount === 0
            ? 'All 7 propositional policy conditions hold.'
            : `${failedCount} policy condition(s) violated.`;
      }
      if (scoreEl) scoreEl.textContent = `${analysis.score} / 100`;
      if (scoreMetaEl) {
        scoreMetaEl.textContent = `Heuristic Tier: ${analysis.classification.label} (${analysis.length} chars)`;
      }
    }

    if (overviewPropsEl) {
      const props = getActivePropositions();
      if (!analysis) {
        overviewPropsEl.innerHTML = Logic.POLICY_PROPOSITIONS.map(
          (meta) => `
          <div class="prop-item">
            <span class="prop-symbol">${meta.symbol}</span>
            <div class="prop-info">
              <div class="prop-name">${UI.escapeHtml(meta.name)}</div>
              <div class="prop-desc">${UI.escapeHtml(meta.description)}</div>
            </div>
            <span class="badge badge-neutral">Pending</span>
          </div>
        `
        ).join('');
      } else {
        overviewPropsEl.innerHTML = UI.renderPropositionsGrid(props, Logic);
      }
    }
  }

  /* ========================================================================
     SECTION 2: PASSWORD ANALYZER
     ======================================================================== */
  function drawAnalyzerVisuals(analysis) {
    const Charts = root.LogicLock.Charts;
    const gaugeCanvas = document.getElementById('az-gauge-canvas');
    const breakdownCanvas = document.getElementById('az-breakdown-canvas');
    Charts.drawScoreGauge(gaugeCanvas, analysis.score, analysis.classification.tier);
    Charts.drawScoreBreakdownChart(breakdownCanvas, analysis);
  }

  function initAnalyzer(navigateTo) {
    const Analyzer = root.LogicLock.Analyzer;
    const Logic = root.LogicLock.Logic;
    const UI = root.LogicLock.UI;
    const Icons = root.LogicLock.Icons;

    const input = document.getElementById('az-password-input');
    const toggleBtn = document.getElementById('az-toggle-vis');
    const resetBtn = document.getElementById('az-reset-btn');
    const sampleBtns = document.querySelectorAll('[data-az-sample]');

    const scoreNumEl = document.getElementById('az-score-num');
    const classBadgeEl = document.getElementById('az-class-badge');
    const formalBadgeEl = document.getElementById('az-formal-badge');
    const progressEl = document.getElementById('az-progress-fill');
    const metricsEl = document.getElementById('az-metrics-grid');
    const propsEl = document.getElementById('az-props-grid');
    const formulaDistEl = document.getElementById('az-formula-distinction');
    const recsEl = document.getElementById('az-recommendations');
    const gotoProofBtn = document.getElementById('az-goto-proof');

    if (!input) return;

    function updateAnalyzer() {
      const val = input.value;
      if (val.length === 0) {
        appState.currentAnalysis = null;
      }
      const analysis = Analyzer.analyzePassword(val);
      if (val.length > 0) {
        appState.currentAnalysis = analysis;
      }

      if (scoreNumEl) scoreNumEl.textContent = String(analysis.score);
      if (classBadgeEl) {
        classBadgeEl.className = `badge badge-${analysis.classification.tier}`;
        classBadgeEl.textContent = analysis.isEmpty ? 'Awaiting Input' : analysis.classification.label;
      }

      if (formalBadgeEl) {
        if (analysis.isEmpty) {
          formalBadgeEl.className = 'badge badge-neutral';
          formalBadgeEl.textContent = 'SECURE: NOT EVALUATED';
        } else {
          formalBadgeEl.className = `badge ${analysis.logicEvaluation.isSecure ? 'badge-success' : 'badge-danger'}`;
          formalBadgeEl.textContent = `SECURE: ${analysis.logicEvaluation.isSecure ? 'TRUE' : 'FALSE'}`;
        }
      }

      if (progressEl) {
        progressEl.style.width = `${analysis.score}%`;
        const colorMap = {
          success: '#10B981',
          cyan: '#00D4FF',
          warning: '#F59E0B',
          danger: '#EF4444'
        };
        progressEl.style.background = colorMap[analysis.classification.tier] || '#EF4444';
      }

      if (metricsEl) {
        metricsEl.innerHTML = `
          <div class="prop-item"><span class="prop-name">Length</span><span class="mono"><strong>${analysis.length}</strong> (min ${analysis.minLengthRequired})</span></div>
          <div class="prop-item"><span class="prop-name">Uppercase (A-Z)</span><span class="mono"><strong>${analysis.counts.uppercase}</strong></span></div>
          <div class="prop-item"><span class="prop-name">Lowercase (a-z)</span><span class="mono"><strong>${analysis.counts.lowercase}</strong></span></div>
          <div class="prop-item"><span class="prop-name">Digits (0-9)</span><span class="mono"><strong>${analysis.counts.digits}</strong></span></div>
          <div class="prop-item"><span class="prop-name">Special Chars</span><span class="mono"><strong>${analysis.counts.special}</strong></span></div>
          <div class="prop-item"><span class="prop-name">Unique Chars</span><span class="mono"><strong>${analysis.counts.unique}</strong></span></div>
        `;
      }

      if (propsEl) {
        propsEl.innerHTML = UI.renderPropositionsGrid(analysis.propositions, Logic);
      }

      if (formulaDistEl) {
        const b = analysis.scoreBreakdown;
        const patternReasons = analysis.patternInfo.reasons.length
          ? analysis.patternInfo.reasons.join(' ')
          : 'No sequential or common predictable pattern detected.';
        const repReasons = analysis.repetitionInfo.reasons.length
          ? analysis.repetitionInfo.reasons.join(' ')
          : 'No excessive repetition detected.';
        formulaDistEl.innerHTML = `
          <div><strong>Transparent Heuristic Formula:</strong>
            <span class="mono">Score = clamp(Length(${b.lengthPoints}) + Classes(${b.diversityPoints}) + Variety(${b.varietyBonus}) + Pattern(${b.patternPenalty}) + Repetition(${b.repetitionPenalty}) + SingleClass(${b.singleClassPenalty}), 0, 100) = ${b.finalScore}</span>
          </div>
          <div class="mt-12"><strong>Heuristic vs. Formal Logic:</strong>
            Heuristic scoring rates relative complexity (0–100), whereas Propositional Logic strictly evaluates <span class="mono">SECURE ↔ L ∧ U ∧ D ∧ N ∧ S ∧ ¬P ∧ ¬R</span> (${analysis.logicEvaluation.isSecure ? 'TRUE' : 'FALSE'}).
          </div>
          <div class="mt-12" style="font-size:0.82rem;color:var(--text-secondary);">
            <strong>Pattern Check (P):</strong> ${UI.escapeHtml(patternReasons)}<br/>
            <strong>Repetition Check (R):</strong> ${UI.escapeHtml(repReasons)}
          </div>
        `;
      }

      if (recsEl) {
        recsEl.innerHTML = analysis.recommendations
          .map(
            (rec) => `
          <li class="rec-item">
            ${Icons.svg(analysis.logicEvaluation.isSecure ? 'check' : 'alertTriangle')}
            <span>${UI.escapeHtml(rec)}</span>
          </li>
        `
          )
          .join('');
      }

      drawAnalyzerVisuals(analysis);
      renderDashboard();
    }

    input.addEventListener('input', updateAnalyzer);

    if (toggleBtn) {
      toggleBtn.addEventListener('click', () => {
        const isPass = input.type === 'password';
        input.type = isPass ? 'text' : 'password';
        toggleBtn.setAttribute('aria-label', isPass ? 'Hide password' : 'Show password');
        toggleBtn.innerHTML = Icons.svg(isPass ? 'eyeOff' : 'eye');
      });
    }

    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        input.value = '';
        input.type = 'password';
        if (toggleBtn) toggleBtn.innerHTML = Icons.svg('eye');
        appState.currentAnalysis = null;
        updateAnalyzer();
      });
    }

    sampleBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        input.value = btn.getAttribute('data-az-sample') || '';
        updateAnalyzer();
      });
    });

    if (gotoProofBtn) {
      gotoProofBtn.addEventListener('click', () => navigateTo('resolution'));
    }

    updateAnalyzer();
  }

  /* ========================================================================
     SECTION 3: PROPOSITIONAL LOGIC ENGINE & TRUTH TABLE
     ======================================================================== */
  function renderLogicEngineView() {
    const Logic = root.LogicLock.Logic;
    const TruthTable = root.LogicLock.TruthTable;
    const Charts = root.LogicLock.Charts;
    const UI = root.LogicLock.UI;

    const props = getActivePropositions();
    const evalResult = Logic.evaluateSecurityPolicy(props);

    const statusBox = document.getElementById('le-policy-status');
    const exprBox = document.getElementById('le-expression-box');
    const failedBox = document.getElementById('le-failed-box');
    const diagramBox = document.getElementById('le-flow-diagram');
    const ttWrap = document.getElementById('le-truth-table-wrap');
    const ttMeta = document.getElementById('le-tt-meta');
    const ttPagination = document.getElementById('le-tt-pagination');

    if (statusBox) {
      statusBox.className = `badge ${evalResult.isSecure ? 'badge-success' : 'badge-danger'}`;
      statusBox.textContent = `SECURE = ${evalResult.isSecure ? 'TRUE' : 'FALSE'}`;
    }

    if (exprBox) {
      exprBox.innerHTML = `
        <div class="formula-label">Propositional Policy &amp; Current Evaluation</div>
        <div class="formula-code">${UI.escapeHtml(evalResult.biconditionalPolicy)}</div>
        <div class="mono mt-12" style="font-size:0.84rem;color:var(--text-secondary);">
          Substituted: ${UI.escapeHtml(evalResult.substitutedExpression)} → <strong style="color:${evalResult.isSecure ? '#34D399' : '#F87171'};">${evalResult.isSecure ? 'TRUE' : 'FALSE'}</strong>
        </div>
      `;
    }

    if (failedBox) {
      if (evalResult.failedConditions.length === 0) {
        failedBox.innerHTML = `
          <div class="callout callout-success">
            <div><strong>Verification Passed:</strong> Every proposition satisfies the policy expression.</div>
          </div>
        `;
      } else {
        failedBox.innerHTML = `
          <div class="callout callout-danger">
            <div>
              <strong>Failed Logical Conditions (${evalResult.failedConditions.length}):</strong>
              <ul style="margin:6px 0 0 18px;">
                ${evalResult.failedConditions.map((f) => `<li>${UI.escapeHtml(f.reason)}</li>`).join('')}
              </ul>
            </div>
          </div>
        `;
      }
    }

    if (diagramBox) {
      Charts.renderLogicFlowDiagram(diagramBox, evalResult);
    }

    // Policy Truth Table (2^7 = 128 rows) with filter & pagination
    if (ttWrap) {
      const customInput = document.getElementById('le-custom-formula');
      const formulaToShow =
        customInput && customInput.dataset.activeFormula
          ? customInput.dataset.activeFormula
          : Logic.POLICY_FORMULA;

      try {
        const tt = TruthTable.generateTruthTable(
          formulaToShow,
          ['L', 'U', 'D', 'N', 'S', 'P', 'R'],
          props
        );

        let filteredRows = tt.rows;
        if (appState.truthTableFilter === 'true') {
          filteredRows = tt.rows.filter((r) => r.result);
        } else if (appState.truthTableFilter === 'false') {
          filteredRows = tt.rows.filter((r) => !r.result);
        } else if (appState.truthTableFilter === 'active' && tt.activeRowIndex >= 0) {
          filteredRows = [tt.rows[tt.activeRowIndex]];
        }

        const totalPages = Math.max(1, Math.ceil(filteredRows.length / appState.truthTablePageSize));
        if (appState.truthTablePage > totalPages) appState.truthTablePage = totalPages;
        const start = (appState.truthTablePage - 1) * appState.truthTablePageSize;
        const pageRows = filteredRows.slice(start, start + appState.truthTablePageSize);

        if (ttMeta) {
          ttMeta.innerHTML = `
            Formula: <span class="mono" style="color:var(--accent-cyan);">${UI.escapeHtml(tt.formatted)}</span> ·
            Variables: <strong>${tt.variables.length}</strong> ·
            Rows: <strong>${tt.totalRows}</strong> (${tt.trueCount} TRUE / ${tt.falseCount} FALSE) ·
            Classification: <span class="badge badge-violet">${UI.escapeHtml(tt.classification)}</span>
          `;
        }

        ttWrap.innerHTML = `
          <table class="data-table">
            <thead>
              <tr>
                <th>#</th>
                ${tt.variables.map((v) => `<th>${UI.escapeHtml(v)}</th>`).join('')}
                <th>Result</th>
              </tr>
            </thead>
            <tbody>
              ${
                pageRows.length === 0
                  ? '<tr><td colspan="10" style="text-align:center;color:var(--text-muted);">No matching truth table rows.</td></tr>'
                  : pageRows
                      .map(
                        (r) => `
                <tr class="${r.isActive ? 'row-highlight' : ''}">
                  <td class="mono">${r.index}</td>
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
                      .join('')
              }
            </tbody>
          </table>
        `;

        if (ttPagination) {
          ttPagination.innerHTML = `
            <span class="card-subtitle">Page ${appState.truthTablePage} of ${totalPages} (showing ${pageRows.length} of ${filteredRows.length} rows)</span>
            <div class="flex-row">
              <button type="button" class="btn btn-outline btn-sm" id="tt-prev-btn" ${appState.truthTablePage <= 1 ? 'disabled' : ''}>Prev</button>
              <button type="button" class="btn btn-outline btn-sm" id="tt-next-btn" ${appState.truthTablePage >= totalPages ? 'disabled' : ''}>Next</button>
            </div>
          `;
          const prev = document.getElementById('tt-prev-btn');
          const next = document.getElementById('tt-next-btn');
          if (prev) {
            prev.addEventListener('click', () => {
              if (appState.truthTablePage > 1) {
                appState.truthTablePage -= 1;
                renderLogicEngineView();
              }
            });
          }
          if (next) {
            next.addEventListener('click', () => {
              if (appState.truthTablePage < totalPages) {
                appState.truthTablePage += 1;
                renderLogicEngineView();
              }
            });
          }
        }
      } catch (err) {
        ttWrap.innerHTML = `<div class="callout callout-danger"><div>${UI.escapeHtml(err.message)}</div></div>`;
      }
    }
  }

  function initLogicEngineControls() {
    const Logic = root.LogicLock.Logic;
    const UI = root.LogicLock.UI;

    const filterBtns = document.querySelectorAll('[data-tt-filter]');
    const customInput = document.getElementById('le-custom-formula');
    const customEvalBtn = document.getElementById('le-eval-custom-btn');
    const customResetBtn = document.getElementById('le-reset-formula-btn');
    const customOut = document.getElementById('le-custom-output');

    filterBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        filterBtns.forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        appState.truthTableFilter = btn.getAttribute('data-tt-filter') || 'all';
        appState.truthTablePage = 1;
        renderLogicEngineView();
      });
    });

    if (customEvalBtn && customInput) {
      customEvalBtn.addEventListener('click', () => {
        const expr = customInput.value.trim();
        if (!expr) return;
        try {
          const props = getActivePropositions();
          const ast = Logic.parse(expr);
          const vars = Logic.extractVariables(ast);
          const env = { ...props };
          vars.forEach((v) => {
            if (!(v in env)) env[v] = true; // default custom variables not in password vector to TRUE
          });
          const res = Logic.evaluateFormula(expr, env);
          customInput.dataset.activeFormula = expr;
          appState.truthTablePage = 1;
          if (customOut) {
            customOut.innerHTML = `
              <div class="callout callout-info">
                <div>
                  <strong>Evaluated:</strong> <span class="mono">${UI.escapeHtml(res.formatted)}</span> =
                  <span class="badge ${res.result ? 'badge-success' : 'badge-danger'}">${res.result ? 'TRUE' : 'FALSE'}</span>
                  <div class="mono mt-12" style="font-size:0.78rem;">Variables used: ${vars.map((v) => `${v}=${env[v] ? 'T' : 'F'}`).join(', ')}</div>
                </div>
              </div>
            `;
          }
          renderLogicEngineView();
        } catch (err) {
          if (customOut) {
            customOut.innerHTML = `<div class="callout callout-danger"><div>${UI.escapeHtml(err.message)}</div></div>`;
          }
        }
      });
    }

    if (customResetBtn && customInput) {
      customResetBtn.addEventListener('click', () => {
        customInput.value = Logic.POLICY_FORMULA;
        delete customInput.dataset.activeFormula;
        if (customOut) customOut.innerHTML = '';
        appState.truthTablePage = 1;
        renderLogicEngineView();
      });
    }
  }

  /* ========================================================================
     SECTION 4: RESOLUTION PROOF ENGINE (Policy & Custom Theorem Prover)
     ======================================================================== */
  function renderResolutionPolicyView() {
    const Resolution = root.LogicLock.Resolution;
    const UI = root.LogicLock.UI;
    const container = document.getElementById('res-policy-output');
    const propChips = document.getElementById('res-current-props');

    if (!container) return;

    const props = getActivePropositions();
    if (propChips) {
      propChips.innerHTML = Object.entries(props)
        .map(
          ([k, v]) =>
            `<span class="clause-chip">${k} = <strong style="color:${v ? '#34D399' : '#F87171'};">${v ? 'TRUE' : 'FALSE'}</strong></span>`
        )
        .join('');
    }

    const verification = Resolution.verifyPasswordSecurityByResolution(props);
    const primary = UI.renderResolutionReport(
      verification.secureProof,
      '1. Security Entailment Check (KB ∧ ¬SECURE)'
    );
    const secondary = verification.failureProof
      ? UI.renderResolutionReport(
          verification.failureProof,
          '2. Failure Refutation Proof (KB ∧ SECURE)'
        )
      : '';
    container.innerHTML = primary + secondary;
  }

  function initResolutionCustomProver() {
    const Resolution = root.LogicLock.Resolution;
    const UI = root.LogicLock.UI;

    const tabPolicy = document.getElementById('res-tab-policy');
    const tabCustom = document.getElementById('res-tab-custom');
    const panelPolicy = document.getElementById('res-panel-policy');
    const panelCustom = document.getElementById('res-panel-custom');

    const premisesInput = document.getElementById('res-premises-input');
    const goalInput = document.getElementById('res-goal-input');
    const runBtn = document.getElementById('res-run-custom-btn');
    const customOut = document.getElementById('res-custom-output');
    const presetBtns = document.querySelectorAll('[data-res-preset]');

    const PRESETS = {
      unsatModusPonens: {
        premises: ['L AND U', '(L AND U) IMPLIES SECURE'],
        goal: 'SECURE'
      },
      unsatPolicyChain: {
        premises: [
          'L',
          'U',
          'D',
          'N',
          'S',
          'NOT P',
          'NOT R',
          '(L AND U AND D AND N AND S AND NOT P AND NOT R) BICONDITIONAL SECURE'
        ],
        goal: 'SECURE'
      },
      satCounterexample: {
        premises: ['L OR U', 'U IMPLIES N'],
        goal: 'N'
      },
      unsatContradiction: {
        premises: ['A IMPLIES B', 'B IMPLIES C', 'A', 'NOT C'],
        goal: 'FALSE'
      }
    };

    function switchTab(mode) {
      if (!panelPolicy || !panelCustom) return;
      const isPolicy = mode === 'policy';
      panelPolicy.style.display = isPolicy ? 'block' : 'none';
      panelCustom.style.display = isPolicy ? 'none' : 'block';
      if (tabPolicy) tabPolicy.classList.toggle('active', isPolicy);
      if (tabCustom) tabCustom.classList.toggle('active', !isPolicy);
    }

    if (tabPolicy) tabPolicy.addEventListener('click', () => switchTab('policy'));
    if (tabCustom) tabCustom.addEventListener('click', () => switchTab('custom'));

    function runCustom() {
      if (!premisesInput || !goalInput || !customOut) return;
      try {
        const premises = premisesInput.value
          .split('\n')
          .map((l) => l.trim())
          .filter(Boolean);
        const goal = goalInput.value.trim();
        const result = Resolution.proveEntailment(premises, goal);
        customOut.innerHTML = UI.renderResolutionReport(result, 'Custom Resolution Proof');
      } catch (err) {
        customOut.innerHTML = `<div class="callout callout-danger mt-16"><div><strong>Parse/Proof Error:</strong> ${UI.escapeHtml(err.message)}</div></div>`;
      }
    }

    if (runBtn) runBtn.addEventListener('click', runCustom);

    presetBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.getAttribute('data-res-preset');
        const p = PRESETS[key];
        if (p && premisesInput && goalInput) {
          premisesInput.value = p.premises.join('\n');
          goalInput.value = p.goal;
          runCustom();
        }
      });
    });

    // Run default custom example once
    if (premisesInput && goalInput && customOut) {
      runCustom();
    }
  }

  /* ========================================================================
     SECTION 7: EDUCATIONAL CENTER INTERACTIVE DEMOS
     ======================================================================== */
  function initEducationCenter() {
    const CNF = root.LogicLock.CNF;
    const Resolution = root.LogicLock.Resolution;
    const UI = root.LogicLock.UI;

    const cnfInput = document.getElementById('edu-cnf-input');
    const cnfBtn = document.getElementById('edu-cnf-btn');
    const cnfOut = document.getElementById('edu-cnf-output');

    if (cnfInput && cnfBtn && cnfOut) {
      const runEduCnf = () => {
        try {
          const res = CNF.convertToCNF(cnfInput.value);
          cnfOut.innerHTML = `
            <div class="cnf-step-list">
              ${res.steps
                .map(
                  (s) => `
                <div class="cnf-step-item">
                  <div class="cnf-step-title">${UI.escapeHtml(s.step)}</div>
                  <div class="cnf-step-expr">${UI.escapeHtml(s.expression)}</div>
                </div>
              `
                )
                .join('')}
            </div>
          `;
        } catch (err) {
          cnfOut.innerHTML = `<div class="callout callout-danger"><div>${UI.escapeHtml(err.message)}</div></div>`;
        }
      };
      cnfBtn.addEventListener('click', runEduCnf);
      runEduCnf();
    }

    const resDemoBtn = document.getElementById('edu-res-demo-btn');
    const resDemoOut = document.getElementById('edu-res-demo-output');
    if (resDemoBtn && resDemoOut) {
      const runMiniResolve = () => {
        const demo = Resolution.proveEntailment(
          ['P IMPLIES Q', 'P'],
          'Q'
        );
        resDemoOut.innerHTML = `
          <div class="callout callout-success">
            <div>
              <strong>Modus Ponens via Resolution:</strong> Premises <span class="mono">(P → Q)</span> and <span class="mono">P</span> with negated goal <span class="mono">¬Q</span> yield clauses <span class="mono">(¬P ∨ Q), P, ¬Q</span> → Resolvent <span class="mono">Q</span> → Empty Clause <span class="mono">□</span> in ${demo.stats.resolutionSteps} steps!
            </div>
          </div>
        `;
      };
      resDemoBtn.addEventListener('click', runMiniResolve);
      runMiniResolve();
    }
  }

  /* ========================================================================
     BOOTSTRAP
     ======================================================================== */
  document.addEventListener('DOMContentLoaded', () => {
    root.LogicLock.Icons.hydrateIcons(document);
    const { navigateTo } = initNavigation();

    initAnalyzer(navigateTo);
    initLogicEngineControls();
    initResolutionCustomProver();
    initEducationCenter();
    root.LogicLock.Playground.initPlayground();
    root.LogicLock.Comparison.initComparison();

    renderDashboard();
    renderLogicEngineView();
    renderResolutionPolicyView();

    // Redraw responsive canvas charts on window resize
    let resizeTimer = null;
    window.addEventListener('resize', () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        if (appState.activeSection === 'analyzer') {
          const val = document.getElementById('az-password-input')?.value || '';
          drawAnalyzerVisuals(root.LogicLock.Analyzer.analyzePassword(val));
        }
      }, 120);
    });
  });
})(typeof window !== 'undefined' ? window : globalThis);
