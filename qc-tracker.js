/* qc-tracker.js - IsoCalib v1.5.4 Longitudinal Laboratory QC Shewhart Control Chart */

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

    // 현재 분석 체계에 맞춘 기본 장비 자동 선택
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
    const modal = document.getElementById('qc-tracker-modal');
    if (!modal) return;

    const isEn = (typeof currentLang !== 'undefined' && currentLang === 'en');
    const logs = loadQcLogs();

    const stdFilter = document.getElementById('qc-filter-std');
    const instFilter = document.getElementById('qc-filter-inst');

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
      summaryEl.innerHTML = `<span class="text-stone-500">${isEn ? 'No logged QC runs match the current filter. Run a calibration and click "+ Log QC Run" in Section 03.' : '선택한 조건의 장기 QC 기록이 없습니다. 검량 실행 후 Section 03 배너에서 "+ 장기 QC DB에 기록"을 눌러 누적하세요.'}</span>`;
      tbody.innerHTML = '';
      chartDiv.innerHTML = '';
      return;
    }

    const vals1 = filtered.map(l => l.mean1);
    const cert1 = filtered[filtered.length - 1].true1;
    const grandMean1 = vals1.reduce((a, b) => a + b, 0) / vals1.length;
    const grandSd1 = vals1.length > 1
      ? Math.sqrt(vals1.reduce((s, v) => s + Math.pow(v - grandMean1, 2), 0) / (vals1.length - 1))
      : (filtered[0].sd1 || 0.03);

    const hasEl2 = filtered.some(l => l.mean2 !== null && l.mean2 !== undefined);
    let grandMean2 = 0, grandSd2 = 0, cert2 = 0;
    if (hasEl2) {
      const f2 = filtered.filter(l => l.mean2 !== null && l.mean2 !== undefined);
      const vals2 = f2.map(l => l.mean2);
      cert2 = f2[f2.length - 1].true2;
      grandMean2 = vals2.reduce((a, b) => a + b, 0) / vals2.length;
      grandSd2 = vals2.length > 1
        ? Math.sqrt(vals2.reduce((s, v) => s + Math.pow(v - grandMean2, 2), 0) / (vals2.length - 1))
        : (f2[0].sd2 || 0.04);
    }

    summaryEl.innerHTML = `
      <div class="grid grid-cols-1 md:grid-cols-3 gap-3 font-mono text-xs">
        <div class="bg-white border border-stone-200 p-3">
          <div class="text-[10px] text-stone-400 uppercase">Total Logged Sessions</div>
          <div class="text-lg font-bold text-stone-900 mt-0.5">${filtered.length} runs <span class="text-xs font-normal text-stone-500">(${selStd})</span></div>
        </div>
        <div class="bg-white border border-stone-200 p-3">
          <div class="text-[10px] text-stone-400 uppercase">${filtered[0].el1Label} Long-Term Mean ± 1σ</div>
          <div class="text-sm font-bold text-stone-900 mt-1">${grandMean1.toFixed(3)} ± ${grandSd1.toFixed(3)} ‰ <span class="text-[11px] font-normal text-emerald-700">(Ref: ${cert1.toFixed(3)})</span></div>
        </div>
        <div class="bg-white border border-stone-200 p-3">
          <div class="text-[10px] text-stone-400 uppercase">${hasEl2 ? filtered[0].el2Label + ' Long-Term Mean ± 1σ' : 'Secondary Element'}</div>
          <div class="text-sm font-bold text-stone-900 mt-1">${hasEl2 ? `${grandMean2.toFixed(3)} ± ${grandSd2.toFixed(3)} ‰ <span class="text-[11px] font-normal text-emerald-700">(Ref: ${cert2.toFixed(3)})</span>` : 'N/A'}</div>
        </div>
      </div>
    `;

    const xLabels = filtered.map((l, i) => `#${i + 1} (${l.dateStr})`);
    const traces = [
      {
        x: xLabels,
        y: vals1,
        mode: 'lines+markers',
        name: `${filtered[0].el1Label} Mean`,
        marker: { size: 7, color: '#111827' },
        line: { color: '#111827', width: 1.5 },
        error_y: { type: 'data', array: filtered.map(l => l.sd1), visible: true, color: '#6b7280', thickness: 1 }
      },
      {
        x: [xLabels[0], xLabels[xLabels.length - 1]],
        y: [cert1, cert1],
        mode: 'lines',
        name: `Certified (${cert1.toFixed(3)}‰)`,
        line: { color: '#047857', width: 1.8 }
      },
      {
        x: [xLabels[0], xLabels[xLabels.length - 1]],
        y: [grandMean1 + 2 * grandSd1, grandMean1 + 2 * grandSd1],
        mode: 'lines',
        name: '+2σ Warning',
        line: { color: '#d97706', width: 1.2, dash: 'dash' }
      },
      {
        x: [xLabels[0], xLabels[xLabels.length - 1]],
        y: [grandMean1 - 2 * grandSd1, grandMean1 - 2 * grandSd1],
        mode: 'lines',
        name: '-2σ Warning',
        line: { color: '#d97706', width: 1.2, dash: 'dash' }
      },
      {
        x: [xLabels[0], xLabels[xLabels.length - 1]],
        y: [grandMean1 + 3 * grandSd1, grandMean1 + 3 * grandSd1],
        mode: 'lines',
        name: '+3σ Action',
        line: { color: '#dc2626', width: 1.2, dash: 'dot' }
      },
      {
        x: [xLabels[0], xLabels[xLabels.length - 1]],
        y: [grandMean1 - 3 * grandSd1, grandMean1 - 3 * grandSd1],
        mode: 'lines',
        name: '-3σ Action',
        line: { color: '#dc2626', width: 1.2, dash: 'dot' }
      }
    ];

    Plotly.newPlot('qc-shewhart-plot', traces, {
      title: { text: `Shewhart Control Chart — ${selStd} (${filtered[0].el1Label})`, font: { family: 'Newsreader, Georgia, serif', size: 15 }, x: 0.04 },
      paper_bgcolor: '#ffffff',
      plot_bgcolor: '#ffffff',
      margin: { l: 55, r: 25, t: 40, b: 55 },
      xaxis: { showgrid: true, gridcolor: '#f0ede6', tickfont: { family: 'IBM Plex Mono, monospace', size: 10 } },
      yaxis: { title: `${filtered[0].el1Label} (‰)`, showgrid: true, gridcolor: '#f0ede6', tickfont: { family: 'IBM Plex Mono, monospace', size: 10 } },
      showlegend: true,
      legend: { orientation: 'h', y: -0.3, font: { size: 10 } }
    }, { responsive: true, displayModeBar: false });

    tbody.innerHTML = filtered.slice().reverse().map(l => `
      <tr class="hover:bg-stone-50 font-mono text-[11px]">
        <td class="p-2">${l.dateStr}</td>
        <td class="p-2 font-semibold">${l.instrument}</td>
        <td class="p-2 font-bold text-stone-900">${l.qcName} (n=${l.n})</td>
        <td class="p-2 text-right">${l.mean1.toFixed(3)} ± ${l.sd1.toFixed(3)}</td>
        <td class="p-2 text-right ${Math.abs(l.bias1) > 0.08 ? 'text-amber-700 font-bold' : 'text-emerald-700'}">${l.bias1 >= 0 ? '+' : ''}${l.bias1.toFixed(3)}</td>
        <td class="p-2 text-right">${l.mean2 !== null ? `${l.mean2.toFixed(3)} ± ${l.sd2.toFixed(3)}` : '-'}</td>
        <td class="p-2 text-center"><span class="px-1.5 py-0.5 text-[10px] font-bold ${l.status === 'PASS' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}">${l.status}</span></td>
        <td class="p-2 font-sans text-stone-600">${l.memo || '-'}</td>
        <td class="p-2 text-center"><button type="button" data-del-qc="${l.id}" class="text-rose-600 hover:underline cursor-pointer">Del</button></td>
      </tr>
    `).join('');

    tbody.querySelectorAll('[data-del-qc]').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = Number(btn.getAttribute('data-del-qc'));
        saveQcLogs(loadQcLogs().filter(item => item.id !== id));
        renderQcModal();
      });
    });
  }

  function openQcModal() {
    const modal = document.getElementById('qc-tracker-modal');
    if (!modal) return;
    modal.classList.remove('hidden');
    renderQcModal();
  }

  window.addEventListener('DOMContentLoaded', () => {
    const banner = document.getElementById('qc-summary-banner');
    if (banner) {
      const obs = new MutationObserver(() => injectQcLogButtonToBanner());
      obs.observe(banner, { childList: true, attributes: true });
    }

    document.getElementById('btn-open-qc-tracker')?.addEventListener('click', openQcModal);
    document.getElementById('btn-close-qc-tracker')?.addEventListener('click', () => {
      document.getElementById('qc-tracker-modal')?.classList.add('hidden');
    });
    document.getElementById('qc-filter-std')?.addEventListener('change', renderQcModal);
    document.getElementById('qc-filter-inst')?.addEventListener('change', renderQcModal);

    document.getElementById('btn-export-qc-json')?.addEventListener('click', () => {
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

    const importInput = document.getElementById('qc-import-json-input');
    document.getElementById('btn-import-qc-json')?.addEventListener('click', () => importInput?.click());
    if (importInput) {
      importInput.addEventListener('change', (e) => {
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
    }
  });
})();
