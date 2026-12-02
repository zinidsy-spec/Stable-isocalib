/* diagnostics.js - IsoCalib v1.5.7 Built-in Runtime Error Catcher & Pre-Run Diagnostics */

(function () {
  const errorLogs = [];
  const MAX_LOGS = 20;

  function formatTimestamp() {
    const d = new Date();
    return d.toTimeString().split(' ')[0];
  }

  function ensureDiagnosticPanel() {
    let panel = document.getElementById('isocalib-diag-panel');
    if (panel) return panel;

    panel = document.createElement('div');
    panel.id = 'isocalib-diag-panel';
    panel.className = 'hidden fixed bottom-4 right-4 z-[9999] max-w-lg w-[calc(100vw-2rem)] bg-[#1c1917] text-[#fbfaf8] border-2 border-rose-500 shadow-2xl font-mono text-xs';
    panel.innerHTML = `
      <div class="px-3.5 py-2 bg-rose-900/90 border-b border-rose-500 flex items-center justify-between">
        <div class="flex items-center space-x-2">
          <span class="inline-block w-2 h-2 rounded-full bg-rose-300 animate-pulse"></span>
          <span class="font-bold tracking-wider uppercase text-[11px] text-white">IsoCalib System Diagnostic Alert</span>
          <span id="diag-error-count" class="px-1.5 py-0.2 bg-rose-950 text-rose-200 text-[10px] rounded">1</span>
        </div>
        <div class="flex items-center space-x-1.5">
          <button id="btn-copy-diag" type="button" class="px-2 py-0.5 bg-white text-stone-900 hover:bg-stone-200 font-bold text-[10px] transition cursor-pointer">
            에러 로그 복사
          </button>
          <button id="btn-clear-diag" type="button" class="px-2 py-0.5 bg-rose-950 text-rose-200 hover:text-white text-[10px] transition cursor-pointer">
            초기화
          </button>
          <button id="btn-close-diag" type="button" class="px-1.5 py-0.5 text-rose-200 hover:text-white font-bold text-xs transition cursor-pointer">
            ✕
          </button>
        </div>
      </div>
      <div id="diag-log-list" class="p-3 max-h-52 overflow-y-auto space-y-2 text-[11px] leading-relaxed"></div>
    `;
    document.body.appendChild(panel);

    panel.querySelector('#btn-close-diag')?.addEventListener('click', () => {
      panel.classList.add('hidden');
    });

    panel.querySelector('#btn-clear-diag')?.addEventListener('click', () => {
      errorLogs.length = 0;
      renderDiagnosticPanel();
      panel.classList.add('hidden');
    });

    panel.querySelector('#btn-copy-diag')?.addEventListener('click', () => {
      const modeInfo = typeof currentMode !== 'undefined' ? currentMode : 'unknown';
      const areaInfo = typeof areaMode !== 'undefined' ? areaMode : 'unknown';
      const header = `[IsoCalib Diagnostic Report | Mode: ${modeInfo} | Area: ${areaInfo} | Time: ${new Date().toISOString()}]\n`;
      const body = errorLogs.map((e, i) => `${i + 1}. [${e.time}] ${e.type}: ${e.message}\n   Location: ${e.source}`).join('\n');

      navigator.clipboard?.writeText(header + body).then(() => {
        const btn = document.getElementById('btn-copy-diag');
        if (btn) {
          btn.textContent = '✓ 복사됨';
          setTimeout(() => { btn.textContent = '에러 로그 복사'; }, 1500);
        }
      });
    });

    return panel;
  }

  function renderDiagnosticPanel() {
    const panel = ensureDiagnosticPanel();
    const listEl = panel.querySelector('#diag-log-list');
    const countEl = panel.querySelector('#diag-error-count');
    if (!listEl || !countEl) return;

    countEl.textContent = String(errorLogs.length);
    listEl.innerHTML = errorLogs.map(item => `
      <div class="p-2 bg-stone-900 border border-stone-700 space-y-0.5">
        <div class="flex justify-between text-[10px] text-rose-300">
          <span class="font-bold">[${item.type}]</span>
          <span>${item.time}</span>
        </div>
        <div class="text-white break-words font-semibold">${escapeHtml(item.message)}</div>
        <div class="text-[10px] text-stone-400 break-all">${escapeHtml(item.source)}</div>
      </div>
    `).join('');

    panel.classList.remove('hidden');
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  function recordDiagnosticError(type, message, source) {
    // Tailwind CDN 안내 문구는 무시
    if (String(message).includes('cdn.tailwindcss.com')) return;

    errorLogs.unshift({
      time: formatTimestamp(),
      type,
      message: String(message || 'Unknown error'),
      source: String(source || 'inline / unknown')
    });
    if (errorLogs.length > MAX_LOGS) errorLogs.pop();
    renderDiagnosticPanel();
  }

  // 1. 전역 동기 스크립트 에러 및 문법/참조 오류 감지
  window.addEventListener('error', function (event) {
    const file = event.filename ? event.filename.split('/').pop() : 'script';
    const loc = event.lineno ? `${file} (Line ${event.lineno}, Col ${event.colno || 0})` : file;
    recordDiagnosticError('RUNTIME ERROR', event.message, loc);
  });

  // 2. 비동기 Promise / 엑셀 내보내기 / Plotly 렌더링 오류 감지
  window.addEventListener('unhandledrejection', function (event) {
    const reason = event.reason;
    const msg = reason?.message || String(reason);
    const stackLine = reason?.stack ? reason.stack.split('\n')[1]?.trim() : 'Promise rejection';
    recordDiagnosticError('ASYNC / EXPORT ERROR', msg, stackLine);
  });

  // 3. 핵심 모듈 및 필수 DOM 요소 로드 무결성 사전 점검
  window.addEventListener('DOMContentLoaded', () => {
    const missingModules = [];
    if (typeof PRESETS === 'undefined') missingModules.push('presets.js (PRESETS)');
    if (typeof calcWLS === 'undefined') missingModules.push('math-core.js (calcWLS)');
    if (typeof drawPlot === 'undefined') missingModules.push('plot-export.js (drawPlot)');
    if (typeof runCalibration === 'undefined') missingModules.push('app-ui.js (runCalibration)');

    if (missingModules.length > 0) {
      recordDiagnosticError(
        'MODULE LOAD ERROR',
        `누락되거나 문법 오류로 중단된 스크립트 모듈: ${missingModules.join(', ')}`,
        'index.html script loading sequence'
      );
    }
  });

  // 외부에서 경고 메시지를 띄울 수 있도록 전역 헬퍼 노출
  window.reportIsoCalibWarning = function (title, detail) {
    recordDiagnosticError('WARNING', title, detail);
  };
})();
