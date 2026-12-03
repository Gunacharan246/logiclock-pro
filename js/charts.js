/**
 * LogicLock Pro — Responsive Canvas & SVG Visualization Engine
 * Renders:
 *   1. Radial Strength Gauge (0-100)
 *   2. Score Breakdown Horizontal Bar Chart
 *   3. Password Comparison Chart
 *   4. Interactive Propositional Logic Flow Diagram (SVG)
 */
(function (root) {
  'use strict';

  function getColorForTier(tier) {
    switch (tier) {
      case 'success':
        return '#10B981';
      case 'cyan':
        return '#00D4FF';
      case 'warning':
        return '#F59E0B';
      default:
        return '#EF4444';
    }
  }

  function prepareCanvas(canvas, cssHeight) {
    if (!canvas) return null;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const parentWidth = canvas.parentElement ? canvas.parentElement.clientWidth : 300;
    const width = Math.max(220, parentWidth);
    const height = cssHeight;

    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);

    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);
    return { ctx, width, height };
  }

  /**
   * Draw circular gauge for 0-100 heuristic password score.
   */
  function drawScoreGauge(canvas, score, tier) {
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const size = 190;
    canvas.style.width = `${size}px`;
    canvas.style.height = `${size}px`;
    canvas.width = Math.floor(size * dpr);
    canvas.height = Math.floor(size * dpr);

    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size, size);

    const cx = size / 2;
    const cy = size / 2;
    const radius = 74;
    const lineWidth = 14;
    const startAngle = 0.75 * Math.PI;
    const totalSweep = 1.5 * Math.PI;
    const clamped = Math.max(0, Math.min(100, score));
    const endAngle = startAngle + totalSweep * (clamped / 100);

    // Track arc
    ctx.beginPath();
    ctx.arc(cx, cy, radius, startAngle, startAngle + totalSweep);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
    ctx.lineWidth = lineWidth;
    ctx.lineCap = 'round';
    ctx.stroke();

    // Active arc
    if (clamped > 0) {
      const color = getColorForTier(tier);
      ctx.beginPath();
      ctx.arc(cx, cy, radius, startAngle, endAngle);
      ctx.strokeStyle = color;
      ctx.lineWidth = lineWidth;
      ctx.lineCap = 'round';
      ctx.shadowColor = color;
      ctx.shadowBlur = 12;
      ctx.stroke();
      ctx.shadowBlur = 0;
    }
  }

  /**
   * Draw transparent heuristic scoring factor breakdown bar chart.
   */
  function drawScoreBreakdownChart(canvas, analysis) {
    const prep = prepareCanvas(canvas, 220);
    if (!prep || !analysis) return;
    const { ctx, width } = prep;

    const b = analysis.scoreBreakdown;
    const items = [
      { label: 'Length (max 35)', value: b.lengthPoints, max: 35, color: '#00D4FF' },
      { label: 'Char Classes (max 40)', value: b.diversityPoints, max: 40, color: '#8B5CF6' },
      { label: 'Variety Bonus (max 25)', value: b.varietyBonus, max: 25, color: '#10B981' },
      { label: 'Pattern Penalty', value: b.patternPenalty, max: 25, color: '#EF4444' },
      { label: 'Repetition Penalty', value: b.repetitionPenalty, max: 20, color: '#F59E0B' }
    ];

    const labelWidth = Math.min(148, width * 0.42);
    const barAreaWidth = Math.max(80, width - labelWidth - 64);
    const rowH = 36;
    const topPad = 14;

    ctx.font = '600 12px Inter, Segoe UI, sans-serif';
    ctx.textBaseline = 'middle';

    items.forEach((item, idx) => {
      const y = topPad + idx * rowH + 14;

      ctx.fillStyle = '#94A3B8';
      ctx.textAlign = 'left';
      ctx.fillText(item.label, 4, y);

      const barX = labelWidth;
      const barY = y - 7;
      const barH = 14;

      // Track
      ctx.fillStyle = 'rgba(148, 163, 184, 0.12)';
      ctx.beginPath();
      ctx.roundRect(barX, barY, barAreaWidth, barH, 6);
      ctx.fill();

      // Fill
      const ratio = Math.min(1, Math.abs(item.value) / item.max);
      const fillW = Math.max(item.value === 0 ? 0 : 6, barAreaWidth * ratio);
      if (fillW > 0) {
        ctx.fillStyle = item.color;
        ctx.beginPath();
        ctx.roundRect(barX, barY, fillW, barH, 6);
        ctx.fill();
      }

      // Value text
      ctx.fillStyle = item.value < 0 ? '#F87171' : '#F1F5F9';
      ctx.textAlign = 'right';
      const valText = item.value > 0 ? `+${item.value}` : `${item.value}`;
      ctx.fillText(valText, width - 4, y);
    });
  }

  /**
   * Draw side-by-side comparison bar chart for Password A vs Password B.
   */
  function drawComparisonChart(canvas, resA, resB) {
    const prep = prepareCanvas(canvas, 230);
    if (!prep || !resA || !resB) return;
    const { ctx, width, height } = prep;

    const metrics = [
      { label: 'Score', a: resA.score, b: resB.score, max: 100 },
      { label: 'Length', a: Math.min(24, resA.length), b: Math.min(24, resB.length), max: 24, rawA: resA.length, rawB: resB.length },
      { label: 'Unique', a: Math.min(20, resA.counts.unique), b: Math.min(20, resB.counts.unique), max: 20, rawA: resA.counts.unique, rawB: resB.counts.unique },
      { label: 'Classes', a: resA.counts.activeClasses, b: resB.counts.activeClasses, max: 4 }
    ];

    const padLeft = 24;
    const padRight = 18;
    const padTop = 34;
    const padBottom = 34;
    const chartH = height - padTop - padBottom;
    const groupW = (width - padLeft - padRight) / metrics.length;
    const barW = Math.min(28, Math.max(14, groupW * 0.24));

    // Legend
    ctx.font = '600 12px Inter, Segoe UI, sans-serif';
    ctx.fillStyle = '#00D4FF';
    ctx.fillRect(padLeft, 10, 12, 12);
    ctx.fillStyle = '#E2E8F0';
    ctx.fillText('Password A', padLeft + 18, 20);

    ctx.fillStyle = '#8B5CF6';
    ctx.fillRect(padLeft + 115, 10, 12, 12);
    ctx.fillStyle = '#E2E8F0';
    ctx.fillText('Password B', padLeft + 133, 20);

    // Baseline
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
    ctx.beginPath();
    ctx.moveTo(padLeft, padTop + chartH);
    ctx.lineTo(width - padRight, padTop + chartH);
    ctx.stroke();

    metrics.forEach((m, idx) => {
      const centerX = padLeft + idx * groupW + groupW / 2;
      const hA = (m.a / m.max) * chartH;
      const hB = (m.b / m.max) * chartH;

      // Bar A
      ctx.fillStyle = '#00D4FF';
      ctx.beginPath();
      ctx.roundRect(centerX - barW - 3, padTop + chartH - hA, barW, Math.max(3, hA), [4, 4, 0, 0]);
      ctx.fill();

      // Bar B
      ctx.fillStyle = '#8B5CF6';
      ctx.beginPath();
      ctx.roundRect(centerX + 3, padTop + chartH - hB, barW, Math.max(3, hB), [4, 4, 0, 0]);
      ctx.fill();

      // Numeric labels
      ctx.font = '600 11px JetBrains Mono, monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#67E8F9';
      ctx.fillText(String(m.rawA !== undefined ? m.rawA : m.a), centerX - barW / 2 - 3, padTop + chartH - hA - 6);

      ctx.fillStyle = '#C4B5FD';
      ctx.fillText(String(m.rawB !== undefined ? m.rawB : m.b), centerX + barW / 2 + 3, padTop + chartH - hB - 6);

      // X axis label
      ctx.font = '600 12px Inter, Segoe UI, sans-serif';
      ctx.fillStyle = '#94A3B8';
      ctx.fillText(m.label, centerX, padTop + chartH + 18);
    });
  }

  /**
   * Render a live SVG Logic Gate Flow Diagram for SECURE = L ∧ U ∧ D ∧ N ∧ S ∧ ¬P ∧ ¬R.
   */
  function renderLogicFlowDiagram(container, evaluation) {
    if (!container || !evaluation) return;
    const a = evaluation.assignment;

    const inputs = [
      { sym: 'L', val: a.L, negated: false },
      { sym: 'U', val: a.U, negated: false },
      { sym: 'D', val: a.D, negated: false },
      { sym: 'N', val: a.N, negated: false },
      { sym: 'S', val: a.S, negated: false },
      { sym: 'P', val: a.P, negated: true },
      { sym: 'R', val: a.R, negated: true }
    ];

    const colGood = '#10B981';
    const colBad = '#EF4444';
    const colCyan = '#00D4FF';

    let rowsSvg = '';
    inputs.forEach((inp, idx) => {
      const y = 32 + idx * 46;
      const effectiveVal = inp.negated ? !inp.val : inp.val;
      const inColor = inp.val ? (inp.negated ? colBad : colGood) : (inp.negated ? colGood : colBad);
      const wireColor = effectiveVal ? colGood : colBad;

      rowsSvg += `
        <g>
          <rect x="18" y="${y - 16}" width="92" height="32" rx="8" fill="#111B30" stroke="${inColor}" stroke-width="1.8"/>
          <text x="64" y="${y + 4}" text-anchor="middle" fill="#F1F5F9" font-family="JetBrains Mono, monospace" font-size="12" font-weight="700">${inp.sym} = ${inp.val ? 'T' : 'F'}</text>
      `;

      if (inp.negated) {
        rowsSvg += `
          <line x1="110" y1="${y}" x2="178" y2="${y}" stroke="${inColor}" stroke-width="2"/>
          <rect x="178" y="${y - 15}" width="72" height="30" rx="7" fill="#172542" stroke="#8B5CF6" stroke-width="1.6"/>
          <text x="214" y="${y + 4}" text-anchor="middle" fill="#DDD6FE" font-family="JetBrains Mono, monospace" font-size="11" font-weight="700">NOT ${inp.sym}</text>
          <line x1="250" y1="${y}" x2="368" y2="${y}" stroke="${wireColor}" stroke-width="2.2"/>
          <circle cx="310" cy="${y}" r="11" fill="#080D1A" stroke="${wireColor}" stroke-width="1.5"/>
          <text x="310" y="${y + 4}" text-anchor="middle" fill="${wireColor}" font-family="JetBrains Mono, monospace" font-size="10" font-weight="700">${effectiveVal ? 'T' : 'F'}</text>
        `;
      } else {
        rowsSvg += `
          <line x1="110" y1="${y}" x2="368" y2="${y}" stroke="${wireColor}" stroke-width="2.2"/>
          <circle cx="238" cy="${y}" r="11" fill="#080D1A" stroke="${wireColor}" stroke-width="1.5"/>
          <text x="238" y="${y + 4}" text-anchor="middle" fill="${wireColor}" font-family="JetBrains Mono, monospace" font-size="10" font-weight="700">${effectiveVal ? 'T' : 'F'}</text>
        `;
      }

      // Line into central AND gate bus
      rowsSvg += `
          <line x1="368" y1="${y}" x2="395" y2="170" stroke="${wireColor}" stroke-width="1.8" stroke-opacity="0.85"/>
        </g>
      `;
    });

    const outColor = evaluation.isSecure ? colGood : colBad;
    const outLabel = evaluation.isSecure ? 'TRUE' : 'FALSE';

    container.innerHTML = `
      <svg viewBox="0 0 680 342" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Propositional Logic Flow Diagram">
        <rect x="0" y="0" width="680" height="342" rx="12" fill="#0A1121"/>
        ${rowsSvg}
        <rect x="395" y="122" width="110" height="96" rx="14" fill="#111B30" stroke="${colCyan}" stroke-width="2"/>
        <text x="450" y="164" text-anchor="middle" fill="#00D4FF" font-family="JetBrains Mono, monospace" font-size="15" font-weight="700">AND</text>
        <text x="450" y="185" text-anchor="middle" fill="#94A3B8" font-family="Inter, sans-serif" font-size="11">7-Input Gate</text>
        <line x1="505" y1="170" x2="546" y2="170" stroke="${outColor}" stroke-width="3"/>
        <rect x="546" y="138" width="118" height="64" rx="12" fill="#111B30" stroke="${outColor}" stroke-width="2.2"/>
        <text x="605" y="165" text-anchor="middle" fill="#94A3B8" font-family="JetBrains Mono, monospace" font-size="11">SECURE</text>
        <text x="605" y="187" text-anchor="middle" fill="${outColor}" font-family="JetBrains Mono, monospace" font-size="15" font-weight="800">${outLabel}</text>
      </svg>
    `;
  }

  root.LogicLock = root.LogicLock || {};
  root.LogicLock.Charts = {
    drawScoreGauge,
    drawScoreBreakdownChart,
    drawComparisonChart,
    renderLogicFlowDiagram
  };
})(typeof window !== 'undefined' ? window : globalThis);
