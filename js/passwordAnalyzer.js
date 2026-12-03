/**
 * LogicLock Pro — Local Password Security Analyzer
 * Performs purely in-memory, deterministic character, pattern, repetition,
 * and transparent heuristic analysis, mapping findings to propositional variables
 * L, U, D, N, S, P, R.
 *
 * SECURITY & PRIVACY:
 * - Never logs, persists, transmits, or echoes the raw password string.
 */
(function (root) {
  'use strict';

  const Logic =
    typeof module !== 'undefined' && module.exports
      ? require('./propositionalLogic.js')
      : root.LogicLock.Logic;

  const MIN_LENGTH = 12;

  const WEAK_DICTIONARY_TERMS = [
    'password',
    'admin',
    'welcome',
    'letmein',
    'qwerty',
    'asdfgh',
    'zxcvbn',
    'dragon',
    'monkey',
    'football',
    'iloveyou',
    'sunshine',
    'princess',
    'baseball',
    'master',
    'shadow',
    'superman',
    'trustno',
    'changeme',
    'default',
    'login',
    'guest',
    'testuser',
    'passcode',
    'logiclock'
  ];

  const KEYBOARD_ROWS = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm', '1234567890'];

  function normalizeLeet(str) {
    return str
      .toLowerCase()
      .replace(/[@4]/g, 'a')
      .replace(/0/g, 'o')
      .replace(/[1!|]/g, 'i')
      .replace(/3/g, 'e')
      .replace(/[$5]/g, 's')
      .replace(/7/g, 't');
  }

  /**
   * Detect ascending or descending alphanumeric sequences and keyboard walks
   * without leaking any portion of the password in returned descriptions.
   */
  function detectPredictablePatterns(password) {
    const reasons = [];
    const lower = password.toLowerCase();
    const deLeet = normalizeLeet(password);

    // 1. Numeric ascending/descending sequences of length >= 3 (e.g. 123, 789, 321)
    let hasNumericSeq = false;
    for (let i = 0; i <= lower.length - 3; i += 1) {
      const c0 = lower.charCodeAt(i);
      const c1 = lower.charCodeAt(i + 1);
      const c2 = lower.charCodeAt(i + 2);
      const allDigits =
        c0 >= 48 && c0 <= 57 && c1 >= 48 && c1 <= 57 && c2 >= 48 && c2 <= 57;
      if (allDigits && ((c1 === c0 + 1 && c2 === c1 + 1) || (c1 === c0 - 1 && c2 === c1 - 1))) {
        hasNumericSeq = true;
        break;
      }
    }
    if (hasNumericSeq) {
      reasons.push('Sequential numeric pattern detected (3+ consecutive digits).');
    }

    // 2. Alphabetic sequences: length >= 4 anywhere, or common 3-char anchors abc/cba/xyz/zyx
    let hasAlphaSeq = false;
    const anchorTriples = ['abc', 'cba', 'xyz', 'zyx'];
    if (anchorTriples.some((seq) => lower.includes(seq))) {
      hasAlphaSeq = true;
    } else {
      for (let i = 0; i <= lower.length - 4; i += 1) {
        const codes = [
          lower.charCodeAt(i),
          lower.charCodeAt(i + 1),
          lower.charCodeAt(i + 2),
          lower.charCodeAt(i + 3)
        ];
        const allAlpha = codes.every((c) => c >= 97 && c <= 122);
        if (allAlpha) {
          const asc = codes[1] === codes[0] + 1 && codes[2] === codes[1] + 1 && codes[3] === codes[2] + 1;
          const desc = codes[1] === codes[0] - 1 && codes[2] === codes[1] - 1 && codes[3] === codes[2] - 1;
          if (asc || desc) {
            hasAlphaSeq = true;
            break;
          }
        }
      }
    }
    if (hasAlphaSeq) {
      reasons.push('Sequential alphabetic pattern detected.');
    }

    // 3. Keyboard row walks (length >= 4 forward or reverse)
    let hasKeyboardWalk = false;
    for (const row of KEYBOARD_ROWS) {
      const rev = row.split('').reverse().join('');
      for (let i = 0; i <= row.length - 4; i += 1) {
        const chunk = row.slice(i, i + 4);
        const revChunk = rev.slice(i, i + 4);
        if (lower.includes(chunk) || lower.includes(revChunk)) {
          hasKeyboardWalk = true;
          break;
        }
      }
      if (hasKeyboardWalk) break;
    }
    if (hasKeyboardWalk) {
      reasons.push('Predictable keyboard-row walk detected (4+ adjacent keys).');
    }

    // 4. Common weak dictionary terms (including basic leet-speak variants)
    let hasWeakTerm = false;
    for (const term of WEAK_DICTIONARY_TERMS) {
      if (lower.includes(term) || deLeet.includes(term)) {
        hasWeakTerm = true;
        break;
      }
    }
    if (hasWeakTerm) {
      reasons.push('Common predictable dictionary keyword or weak base detected.');
    }

    return {
      detected: reasons.length > 0,
      hasNumericSeq,
      hasAlphaSeq,
      hasKeyboardWalk,
      hasWeakTerm,
      reasons
    };
  }

  /**
   * Detect excessive character repetition or low character diversity.
   */
  function detectExcessiveRepetition(password) {
    const reasons = [];
    const len = password.length;

    if (len === 0) {
      return {
        detected: false,
        hasConsecutiveRun: false,
        hasRepeatedChunk: false,
        hasLowDiversity: false,
        uniqueCount: 0,
        maxCharFrequency: 0,
        reasons
      };
    }

    // 1. Three or more identical consecutive characters (e.g., aaa, 111, !!!)
    const hasConsecutiveRun = /(.)\1{2,}/.test(password);
    if (hasConsecutiveRun) {
      reasons.push('Three or more identical consecutive characters detected.');
    }

    // 2. Repeated multi-character blocks (e.g., ababab or abcabc)
    const hasRepeatedChunk = /(.{2,})\1{2,}/.test(password) || (len >= 6 && /(.{3,})\1/.test(password));
    if (hasRepeatedChunk) {
      reasons.push('Repeated multi-character sequence detected.');
    }

    // 3. Frequency dominance & low uniqueness ratio
    const freqMap = new Map();
    for (const ch of password) {
      freqMap.set(ch, (freqMap.get(ch) || 0) + 1);
    }
    let maxCharFrequency = 0;
    for (const count of freqMap.values()) {
      if (count > maxCharFrequency) maxCharFrequency = count;
    }
    const uniqueCount = freqMap.size;
    const uniqueRatio = uniqueCount / len;
    const hasLowDiversity =
      len >= 6 && (uniqueRatio < 0.45 || (maxCharFrequency >= 4 && maxCharFrequency / len >= 0.45));

    if (hasLowDiversity) {
      reasons.push(
        `Low character diversity (${uniqueCount} unique out of ${len} characters).`
      );
    }

    return {
      detected: reasons.length > 0,
      hasConsecutiveRun,
      hasRepeatedChunk,
      hasLowDiversity,
      uniqueCount,
      maxCharFrequency,
      reasons
    };
  }

  /**
   * Classify a 0-100 heuristic strength score.
   */
  function classifyScore(score) {
    if (score >= 85) return { label: 'Very Strong', tier: 'success' };
    if (score >= 65) return { label: 'Strong', tier: 'cyan' };
    if (score >= 35) return { label: 'Moderate', tier: 'warning' };
    return { label: 'Weak', tier: 'danger' };
  }

  /**
   * Analyze a password completely locally in memory.
   * Returns structured metrics, transparent score breakdown, propositions,
   * formal propositional logic evaluation, and actionable recommendations.
   *
   * @param {string} password
   */
  function analyzePassword(password) {
    const input = typeof password === 'string' ? password : '';
    const length = input.length;

    let uppercaseCount = 0;
    let lowercaseCount = 0;
    let digitCount = 0;
    let specialCount = 0;

    for (const ch of input) {
      if (/[A-Z]/.test(ch)) uppercaseCount += 1;
      else if (/[a-z]/.test(ch)) lowercaseCount += 1;
      else if (/[0-9]/.test(ch)) digitCount += 1;
      else specialCount += 1;
    }

    const patternInfo = detectPredictablePatterns(input);
    const repetitionInfo = detectExcessiveRepetition(input);

    // Formal boolean propositions
    const propositions = {
      L: length >= MIN_LENGTH,
      U: uppercaseCount > 0,
      D: lowercaseCount > 0,
      N: digitCount > 0,
      S: specialCount > 0,
      P: patternInfo.detected,
      R: repetitionInfo.detected
    };

    const logicEvaluation = Logic.evaluateSecurityPolicy(propositions);

    // Transparent Heuristic Scoring Formula (0..100)
    let lengthPoints = 0;
    let diversityPoints = 0;
    let varietyBonus = 0;
    let patternPenalty = 0;
    let repetitionPenalty = 0;
    let singleClassPenalty = 0;
    let score = 0;

    const activeClasses = [
      propositions.U,
      propositions.D,
      propositions.N,
      propositions.S
    ].filter(Boolean).length;

    if (length > 0) {
      lengthPoints = Math.min(35, Math.round(length * 2.5));
      diversityPoints = activeClasses * 10; // up to 40
      const lengthFactor = Math.min(1, length / MIN_LENGTH);
      const uniqueRatio = repetitionInfo.uniqueCount / length;
      varietyBonus =
        Math.round(lengthFactor * uniqueRatio * 20) +
        (activeClasses === 4 && length >= 8 ? 5 : 0);

      if (propositions.P) patternPenalty = -25;
      if (propositions.R) repetitionPenalty = -20;
      if (activeClasses === 1) singleClassPenalty = -10;

      const rawScore =
        lengthPoints +
        diversityPoints +
        varietyBonus +
        patternPenalty +
        repetitionPenalty +
        singleClassPenalty;

      score = Math.max(0, Math.min(100, rawScore));
    }

    const classification = classifyScore(score);

    // Recommendations
    const recommendations = [];
    if (length === 0) {
      recommendations.push(`Enter a sample password of at least ${MIN_LENGTH} characters to begin evaluation.`);
    } else {
      if (!propositions.L) {
        recommendations.push(`Increase length to at least ${MIN_LENGTH} characters (currently ${length}).`);
      }
      if (!propositions.U) {
        recommendations.push('Add at least one uppercase letter (A-Z) to satisfy proposition U.');
      }
      if (!propositions.D) {
        recommendations.push('Add at least one lowercase letter (a-z) to satisfy proposition D.');
      }
      if (!propositions.N) {
        recommendations.push('Include at least one numeric digit (0-9) to satisfy proposition N.');
      }
      if (!propositions.S) {
        recommendations.push('Include at least one special character (e.g., !@#$%^&*) to satisfy proposition S.');
      }
      if (propositions.P) {
        recommendations.push('Remove sequential characters, keyboard walks, or predictable dictionary words (violates ¬P).');
      }
      if (propositions.R) {
        recommendations.push('Avoid repeating characters (3+ in a row) or repeating blocks to improve uniqueness (violates ¬R).');
      }
      if (logicEvaluation.isSecure && length < 16) {
        recommendations.push('All formal policy propositions pass; extending to 16+ characters further increases brute-force resistance.');
      }
      if (logicEvaluation.isSecure && length >= 16) {
        recommendations.push('All 7 logical policy conditions are satisfied with strong length and character diversity.');
      }
    }

    return {
      isEmpty: length === 0,
      length,
      minLengthRequired: MIN_LENGTH,
      counts: {
        uppercase: uppercaseCount,
        lowercase: lowercaseCount,
        digits: digitCount,
        special: specialCount,
        unique: repetitionInfo.uniqueCount,
        activeClasses
      },
      patternInfo,
      repetitionInfo,
      propositions,
      logicEvaluation,
      score,
      classification,
      scoreBreakdown: {
        lengthPoints,
        diversityPoints,
        varietyBonus,
        patternPenalty,
        repetitionPenalty,
        singleClassPenalty,
        finalScore: score
      },
      recommendations
    };
  }

  const api = {
    MIN_LENGTH,
    detectPredictablePatterns,
    detectExcessiveRepetition,
    classifyScore,
    analyzePassword
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.LogicLock = root.LogicLock || {};
    root.LogicLock.Analyzer = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
