/* qc-tracker.js - IsoCalib v1.5.6 Longitudinal Laboratory QC Shewhart Control Chart (Dual-Element Switcher) */

(function () {
  const QC_STORAGE_KEY = 'isocalib_longterm_qc_logs_v1';

  const INSTRUMENTS = [
    { value: 'KIEL+MAT253', label: 'KIEL+MAT253' },
    { value: 'DELTAQ+GB', label: 'DELTAQ+GB' },
    { value: 'EA-IRMS', label: 'EA-IRMS' }
  ];

  function loadQcLogs() {
    try {
      return JSON.parse(localStorage.getItem(QC_STORAGE_KEY) || '[]');
    } catch (e) {
      return [];
    }
  }

  function saveQcLogs(logs) {
    localStorage.setItem(QC_STORAGE_KEY, JSON.stringify(logs));
  }

  function ensureQcModalExists() {
    let modal = document.getElementById('qc-tracker-modal');
    if (modal) {
      // 기존 index.html에 정적 모달이 있더라도 원소 전환 셀렉터가 없으면 자동 주입
      const filterRow = modal.querySelector('#qc-filter-inst')?.closest('div');
      if (filterRow && !document.getElementById('qc-filter-el')) {
        const elLabel = document.createElement('label');
        elLabel.className = 'flex items-center space-x-1.5';
        elLabel.innerHTML = `
          <span class="text-stone-500">Isotope:</span>
          <select id="qc-filter-el" class="bg-[#fbfaf8] border border-[#c7c5bc] px-2 py-1 text-xs font-bold text-stone-900"></select>
        `;
        filterRow.appendChild(elLabel);
        elLabel.querySelector('#qc-filter-el')?.addEventListener('change', renderQcModal);
      }
      return modal;
    }

    modal = document.createElement('div');
    modal.id = 'qc-tracker-modal';
    modal.className = 'hidden fixed inset-0 z-50 bg-stone-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto';
    modal.innerHTML = `
      <div class="bg-[#fbfaf8] border border-stone-900 max-w-5xl w-full max-h-[90vh] flex flex-col shadow-2xl">
        <div class="px-6 py-4 border-b border-[#d1cfc7] bg-white flex items-center justify-between">
          <div>
            <span class="font-mono text-[10px] uppercase tracking-wider text-stone-400">Longitudinal Quality Control</span>
            <h3 class="font-serif-title text-xl text-stone-900">장기 실험실 QC 제어 관리도 (Shewhart Control Chart)</h3>
          </div>
          <button id="btn-close-qc-tracker" type="button" class="px-3 py-1 border border-stone-300 hover:border-stone-900 text-xs font-mono font-bold cursor-pointer">✕ Close</button>
        </div>

        <div class="p-6 overflow-y-auto space-y-5">
          <div class="flex flex-wrap items-center justify-between gap-3 bg-white border border-[#d1cfc7] p-3 font-mono text-xs">
            <div class="flex flex-wrap items-center gap-3">
              <label class="flex items-center space-x-1.5">
                <span class="text-stone-500">QC Standard:</span>
                <select id="qc-filter-std" class="bg-[#fbfaf8] border border-[#c7c5bc] px-2 py-1 text-xs font-bold"></select>
              </label>
              <label class="flex items-center space-x-1.5">
                <span class="text-stone-500">Instrument:</span>
                <select id="qc-filter-inst" class="bg-[#fbfaf8] border border-[#c7c5bc] px-2 py-1 text-xs"></select>
              </label>
              <label class="flex items-center space-x-1.5">
                <span class="text-stone-500">Isotope:</span>
                <select id="qc-filter-el" class="bg-[#fbfaf8] border border-[#c7c5bc] px-2 py-1 text-xs font-bold text-stone-900"></select>
              </label>
            </div>
            <div class="flex items-center space-x-2">
              <button id="btn-export-qc-json" type="button" class="px-2.5 py-1 bg-white border border-[#c7c5bc] hover:border-stone-900 text-xs cursor-pointer">Backup JSON</button>
              <button id="btn-import-qc-json" type="button" class="px-2.5 py-1 bg-white border border-[#c7c5bc] hover:border-stone-900 text-xs cursor-pointer">Restore JSON</button>
              <input type="file" id="qc-import-json-input" accept=".json" class="hidden">
            </div>
          </div>

          <div id="qc-longterm-summary"></div>

          <div class="bg-white border border-[#d1cfc7] p-3">
            <div id="qc-shewhart-plot" class="w-full h-80"></div>
          </div>

          <div class="bg-white border border-[#d1cfc7] overflow-x-auto">
            <table class="w-full text-left border-collapse">
              <thead class="bg-[#f0ede6] border-b border-[#d1cfc7] font-mono text-[10px] uppercase text-stone-700">
                <tr>
                  <th class="p-2">Date</th>
                  <th class="p-2">Instrument</th>
                  <th class="p-2">QC Standard</th>
                  <th class="p-2 text-right">El 1 Mean ± 1σ</th>
                  <th class="p-2 text-right">Bias 1</th>
                  <th class="p-2 text-right">El 2 Mean ± 1σ</th>
                  <th class="p-2 text-right">Bias 2</th>
                  <th class="p-2 text-center">Status</th>
                  <th class="p-2">Memo</th>
                  <th class="p-2 text-center">Action</th>
                </tr>
              </thead>
              <tbody id="qc-history-tbody" class="divide-y divide-[#e5e3dc]"></tbody>
            </table>
          </div>
        </div>
      </div>
    `;
    document.body.appendChild(modal);

    modal.querySelector('#btn-close-qc-tracker')?.addEventListener('click', () => {
      modal.classList.add('hidden');
    });
    modal.addEventListener('click', (e) => {
      if (e.target === modal) modal.classList.add('hidden');
    });
    modal.querySelector('#qc-filter-std')?.addEventListener('change', renderQcModal);
    modal.querySelector('#qc-filter-inst')?.addEventListener('change', renderQcModal);
    modal.querySelector('#qc-filter-el')?.addEventListener('change', renderQcModal);

    modal.querySelector('#btn-export-qc-json')?.addEventListener('click', () => {
      const blob = new Blob([JSON.stringify(loadQcLogs(), null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `IsoCalib_LongTerm_QC_DB_${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    });

    const importInput = modal.querySelector('#qc-import-json-input');
    modal.querySelector('#btn-import-qc-json')?.addEventListener('click', () => importInput?.click());
    importInput?.addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = (ev) => {
        try {
          const imported = JSON.parse(ev.target.result);
          if (!Array.isArray(imported)) throw new Error('Invalid JSON array');
          const existing = loadQcLogs();
          const existingIds = new Set(existing.map(x => x.id));
          const merged = [...existing, ...imported.filter(x => !existingIds.has(x.id))];
          saveQcLogs(merged);
          renderQcModal();
        } catch (err) {
          alert(`QC DB JSON 복원 오류: ${err.message}`);
        } finally {
          importInput.value = '';
        }
      };
      reader.readAsText(file);
    });

    return modal;
  }

  function injectQcLogButtonToBanner() {
    const banner = document.getElementById('qc-summary-banner');
    if (!banner || banner.classList.contains('hidden')) return;
    if (!window.lastQcSummaryReport || banner.querySelector('#qc-tracker-bar')) return;

    const isEn = (typeof currentLang !== 'undefined' && currentLang === 'en');
    const bar = document.createElement('div');
    bar.id = 'qc-tracker-bar';
    bar.className = 'mt-3 pt-3 border-t border-stone-300/80 flex flex-wrap items-center justify-between gap-2 font-mono text-xs';

    const optionsHtml = INSTRUMENTS.map(inst => `<option value="${inst.value}">${inst.label}</option>`).join('');

    bar.innerHTML = `
      <div class="flex items-center space-x-2">
        <span class="text-stone-600 font-semibold">${isEn ? 'Instrument / Line:' : '장비/라인:'}</span>
        <select id="qc-log-instrument" class="bg-white border border-[#c7c5bc] px-2 py-1 text-xs font-mono text-stone-900 focus:outline-none">
          ${optionsHtml}
        </select>
        <input type="text" id="qc-log-memo" placeholder="${isEn ? 'Batch note (optional)' : '시퀀스 메모 (선택)'}" class="w-40 sm:w-52 bg-white border border-[#c7c5bc] px-2 py-1 text-xs font-sans text-stone-800 focus:outline-none">
      </div>
      <div class="flex items-center space-x-2">
        <button id="btn-log-qc-run" type="button" class="px-3 py-1 bg-stone-900 hover:bg-stone-800 text-white font-semibold transition cursor-pointer">
          ${isEn ? '+ Log QC Run' : '+ 장기 QC DB에 기록'}
        </button>
        <button id="btn-open-qc-from-banner" type="button" class="px-2.5 py-1 bg-white border border-[#c7c5bc] hover:border-stone-900 text-stone-800 font-semibold transition cursor-pointer">
          ${isEn ? 'View Control Chart' : '관리도 보기'}
        </button>
      </div>
    `;

    banner.appendChild(bar);

    const instSel = document.getElementById('qc-log-instrument');
    if (instSel && typeof currentMode !== 'undefined') {
      if (['CN', 'EA_C', 'EA_N', 'CH', 'S'].includes(currentMode)) {
        instSel.value = 'EA-IRMS';
      } else {
        instSel.value = 'DELTAQ+GB';
      }
    }

    document.getElementById('btn-log-qc-run')?.addEventListener('click', () => {
      const rpt = window.lastQcSummaryReport;
      if (!rpt) return;

      const preset = PRESETS[currentMode];
      const inst = document.getElementById('qc-log-instrument')?.value || 'DELTAQ+GB';
      const memo = document.getElementById('qc-log-memo')?.value.trim() || '';
      const logs = loadQcLogs();

      logs.push({
        id: Date.now(),
        timestamp: new Date().toISOString(),
        dateStr: new Date().toISOString().slice(0, 10),
        instrument: inst,
        mode: currentMode,
        qcName: rpt.qcName,
        n: rpt.count,
        status: rpt.status,
        el1Label: preset.elements[0].label,
        true1: rpt.true1,
        mean1: rpt.mean1,
        bias1: rpt.bias1,
        sd1: rpt.sdQc1,
        el2Label: preset.elements[1] ? preset.elements[1].label : null,
        true2: rpt.true2,
        mean2: rpt.mean2,
        bias2: rpt.bias2,
        sd2: rpt.sdQc2,
        memo
      });

      saveQcLogs(logs);
      const btn = document.getElementById('btn-log-qc-run');
      if (btn) {
        btn.textContent = isEn ? '✓ Logged!' : '✓ 기록 완료';
        btn.classList.replace('bg-stone-900', 'bg-emerald-700');
        setTimeout(() => {
          btn.textContent = isEn ? '+ Log QC Run' : '+ 장기 QC DB에 기록';
          btn.classList.replace('bg-emerald-700', 'bg-stone-900');
        }, 1800);
      }
    });

    document.getElementById('btn-open-qc-from-banner')?.addEventListener('click', openQcModal);
  }

  function renderQcModal() {
    const modal = ensureQcModalExists();
    if (!modal) return;

    const isEn = (typeof currentLang !== 'undefined' && currentLang === 'en');
    const logs = loadQcLogs();

    const stdFilter = document.getElementById('qc-filter-std');
    const instFilter = document.getElementById('qc-filter-inst');
    const elFilter = document.getElementById('qc-filter-el');

    const uniqueStds = [...new Set(logs.map(l => l.qcName))];
    const prevStd = stdFilter.value;
    stdFilter.innerHTML = uniqueStds.length
      ? uniqueStds.map(s => `<option value="${s}">${s}</option>`).join('')
      : `<option value="">${isEn ? 'No QC records yet' : '저장된 QC 기록 없음'}</option>`;
    if (prevStd && uniqueStds.includes(prevStd)) stdFilter.value = prevStd;

    const prevInst = instFilter.value;
    const instOptions = INSTRUMENTS.map(inst => `<option value="${inst.value}">${inst.label}</option>`).join('');
    instFilter.innerHTML = `<option value="ALL">${isEn ? 'All Instruments' : '전체 장비/라인'}</option>${instOptions}`;
    if (prevInst) instFilter.value = prevInst;

    const selStd = stdFilter.value;
    const selInst = instFilter.value;

    const filtered = logs.filter(l => {
      if (selStd && l.qcName !== selStd) return false;
      if (selInst !== 'ALL' && l.instrument !== selInst) return false;
      return true;
    });

    const summaryEl = document.getElementById('qc-longterm-summary');
    const tbody = document.getElementById('qc-history-tbody');
    const chartDiv = document.getElementById('qc-shewhart-plot');

    if (filtered.length === 0) {
      if (elFilter) elFilter.innerHTML = `<option value="1">-</option>`;
      summaryEl.innerHTML = `<span class="text-stone-500 font-mono text-xs">${isEn ? 'No logged QC runs match the current filter.' : '선택한 조건의 장기 QC 기록이 없습니다.'}</span>`;
      tbody.innerHTML = '';
      chartDiv.innerHTML = '';
      return;
    }

    const hasEl2 = filtered.some(l => l.mean2 !== null && l.mean2 !== undefined && !isNaN(Number(l.mean2)));
    const el1Name = filtered[0].el1Label || 'Element 1';
    const el2Name = hasEl2 ? (filtered.find(l => l.el2Label)?.el2Label || 'Element 2') : null;

    if (elFilter) {
      const prevEl = elFilter.value || '1';
      elFilter.innerHTML = `<option value="1">${el1Name}</option>` + (hasEl2 ? `<option value="2">${el2Name}</option>` : '');
      elFilter.value = (hasEl2 && prevEl === '2') ? '2' : '1';
    }
    const activeEl = (elFilter && hasEl2 && elFilter.value === '2') ? '2' : '1';

    // Element 1 통계
    const vals1 = filtered.map(l => Number(l.mean1));
    const cert1 = Number(filtered[filtered.length - 1].true1);
    const grandMean1 = vals1.reduce((a, b) => a + b, 0) / vals1.length;
    const grandSd1 = vals1.length > 1
      ? Math.sqrt(vals1.reduce((s, v) => s + Math.pow(v - grandMean1, 2), 0) / (vals1.length - 1))
      : (Number(filtered[0].sd1) || 0.03);

    // Element 2 통계
    let f2 = [];
    let grandMean2 = 0, grandSd2 = 0, cert2 = 0;
    if (hasEl2) {
      f2 = filtered.filter(l => l.mean2 !== null && l.mean2 !== undefined && !isNaN(Number(l.mean2)));
      const vals2 = f2.map(l => Number(l.mean2));
      cert2 = Number(f2[f2.length - 1].true2);
      grandMean2 = vals2.reduce((a, b) => a + b, 0) / vals2.length;
      grandSd2 = vals2.length > 1
        ? Math.sqrt(vals2.reduce((s, v) => s + Math.pow(v - grandMean2, 2), 0) / (vals2.length - 1))
        : (Number(f2[0].sd2) || 0.04);
    }

    const card1Ring = activeEl === '1' ? 'border-stone-900 ring-1 ring-stone-900' : 'border-stone-200';
    const card2Ring = activeEl === '2' ? 'border-stone-900 ring-1 ring-stone-900' : 'border-stone-200';

    summaryEl.innerHTML = `
      <div class="grid grid-cols-1 md:grid-cols-3 gap-3 font-mono text-xs">
        <div class="bg-white border border-stone-200 p-3">
          <div class="text-[10px] text-stone-400 uppercase">Total Logged Sessions</div>
          <div class="text-lg font-bold text-stone-900 mt-0.5">${filtered.length} runs <span class="text-xs font-normal text-stone-500">(${selStd})</span></div>
        </div>
        <div class="bg-white border ${card1Ring} p-3">
          <div class="text-[10px] text-stone-400 uppercase">${el1Name} Long-Term Mean ± 1σ</div>
          <div class="text-sm font-bold text-stone-900 mt-1">${grandMean1.toFixed(3)} ± ${grandSd1.toFixed(3)} ‰ <span class="text-[11px] font-normal text-emerald-700">(Ref: ${cert1.toFixed(3)})</span></div>
        </div>
        <div class="bg-white border ${card2Ring} p-3">
          <div class="text-[10px] text-stone-400 uppercase">${hasEl2 ? el2Name + ' Long-Term Mean ± 1σ' : 'Secondary Element'}</div>
          <div class="text-sm font-bold text-stone-900 mt-1">${hasEl2 ? `${grandMean2.toFixed(3)} ± ${grandSd2.toFixed(3)} ‰ <span class="text-[11px] font-normal text-emerald-700">(Ref: ${cert2.toFixed(3)})</span>` : 'N/A'}</div>
        </div>
      </div>
    `;

    // 선택된 원소(1 또는 2) 기준 Shewhart 관리도 데이터 구성
    const plotLogs = activeEl === '2' ? f2 : filtered;
    const plotVals = activeEl === '2' ? f2.map(l => Number(l.mean2)) : vals1;
    const plotSds = activeEl === '2' ? f2.map(l => Number(l.sd2) || 0) : filtered.map(l => Number(l.sd1) || 0);
    const plotCert = activeEl === '2' ? cert2 : cert1;
    const plotMean = activeEl === '2' ? grandMean2 : grandMean1;
    const plotSd = activeEl === '2' ? grandSd2 : grandSd1;
    const plotLabel = activeEl === '2' ? el2Name : el1Name;

    const xLabels = plotLogs.map((l, i) => `#${i + 1} (${l.dateStr})`);
    const lineX = xLabels.length === 1 ? [xLabels[0]] : [xLabels[0], xLabels[xLabels.length - 1]];
    const linePts = (yVal) => lineX.map(() => yVal);

    const traces = [
      {
        x: xLabels,
        y: plotVals,
        mode: 'lines+markers',
        name: `${plotLabel} Mean`,
        marker: { size: 7, color: '#111827' },
        line: { color: '#111827', width: 1.5 },
        error_y: { type: 'data', array: plotSds, visible: true, color: '#6b7280', thickness: 1 }
      },
      {
        x: lineX,
        y: linePts(plotCert),
        mode: 'lines',
        name: `Certified (${plotCert.toFixed(3)}‰)`,
        line: { color: '#047857', width: 1.8 }
      },
      {
        x: lineX,
        y: linePts(plotMean + 2 * plotSd),
        mode: 'lines',
        name: '+2σ Warning',
        line: { color: '#d97706', width: 1.2, dash: 'dash' }
      },
      {
        x: lineX,
        y: linePts(plotMean - 2 * plotSd),
        mode: 'lines',
        name: '-2σ Warning',
        line: { color: '#d97706', width: 1.2, dash: 'dash' }
      },
      {
        x: lineX,
        y: linePts(plotMean + 3 * plotSd),
        mode: 'lines',
        name: '+3σ Action',
        line: { color: '#dc2626', width: 1.2, dash: 'dot' }
      },
      {
        x: lineX,
        y: linePts(plotMean - 3 * plotSd),
        mode: 'lines',
        name: '-3σ Action',
        line: { color: '#dc2626', width: 1.2, dash: 'dot' }
      }
    ];

    if (typeof Plotly !== 'undefined') {
      Plotly.newPlot('qc-shewhart-plot', traces, {
        title: { text: `Shewhart Control Chart — ${selStd} (${plotLabel})`, font: { family: 'Newsreader, Georgia, serif', size: 15 }, x: 0.04 },
        paper_bgcolor: '#ffffff',
        plot_bgcolor: '#ffffff',
        margin: { l: 55, r: 25, t: 40, b: 55 },
        xaxis: { showgrid: true, gridcolor: '#f0ede6', tickfont: { family: 'IBM Plex Mono, monospace', size: 10 } },
        yaxis: { title: `${plotLabel} (‰)`, showgrid: true, gridcolor: '#f0ede6', tickfont: { family: 'IBM Plex Mono, monospace', size: 10 } },
        showlegend: true,
        legend: { orientation: 'h', y: -0.3, font: { size: 10 } }
      }, { responsive: true, displayModeBar: false });
    }

    tbody.innerHTML = filtered.slice().reverse().map(l => {
      const has2 = l.mean2 !== null && l.mean2 !== undefined && !isNaN(Number(l.mean2));
      const el2Cell = has2 ? `${Number(l.mean2).toFixed(3)} ± ${(Number(l.sd2) || 0).toFixed(3)}` : '-';
      const bias2Cell = (has2 && l.bias2 !== null && l.bias2 !== undefined && !isNaN(Number(l.bias2)))
        ? `${Number(l.bias2) >= 0 ? '+' : ''}${Number(l.bias2).toFixed(3)}`
        : '-';
      return `
        <tr class="hover:bg-stone-50 font-mono text-[11px]">
          <td class="p-2">${l.dateStr}</td>
          <td class="p-2 font-semibold">${l.instrument}</td>
          <td class="p-2 font-bold text-stone-900">${l.qcName} (n=${l.n})</td>
          <td class="p-2 text-right">${Number(l.mean1).toFixed(3)} ± ${(Number(l.sd1) || 0).toFixed(3)}</td>
          <td class="p-2 text-right ${Math.abs(Number(l.bias1)) > 0.08 ? 'text-amber-700 font-bold' : 'text-emerald-700'}">${Number(l.bias1) >= 0 ? '+' : ''}${Number(l.bias1).toFixed(3)}</td>
          <td class="p-2 text-right">${el2Cell}</td>
          <td class="p-2 text-right ${has2 && Math.abs(Number(l.bias2)) > 0.12 ? 'text-amber-700 font-bold' : 'text-emerald-700'}">${bias2Cell}</td>
          <td class="p-2 text-center"><span class="px-1.5 py-0.5 text-[10px] font-bold ${l.status === 'PASS' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}">${l.status}</span></td>
          <td class="p-2 font-sans text-stone-600">${l.memo || '-'}</td>
          <td class="p-2 text-center"><button type="button" data-del-qc="${l.id}" class="text-rose-600 hover:underline cursor-pointer">Del</button></td>
        </tr>
      `;
    }).join('');

    tbody.querySelectorAll('[data-del-qc]').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = Number(btn.getAttribute('data-del-qc'));
        saveQcLogs(loadQcLogs().filter(item => item.id !== id));
        renderQcModal();
      });
    });
  }

  function openQcModal() {
    const modal = ensureQcModalExists();
    if (!modal) return;
    modal.classList.remove('hidden');
    renderQcModal();
  }

  window.openQcModal = openQcModal;

  window.addEventListener('DOMContentLoaded', () => {
    const banner = document.getElementById('qc-summary-banner');
    if (banner) {
      const obs = new MutationObserver(() => injectQcLogButtonToBanner());
      obs.observe(banner, { childList: true, attributes: true });
    }

    document.getElementById('btn-open-qc-tracker')?.addEventListener('click', openQcModal);
  });
})();
