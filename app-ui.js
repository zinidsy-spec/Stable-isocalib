/* app-ui.js - IsoCalib v1.5.1 User Interface, Grid Controller & Smart Paste Filter (Full Bindings Restored) */

(function () {
  window.currentMode = 'CO';
  window.areaMode = 'off';
  window.currentLang = localStorage.getItem('isocalib_lang') || 'ko';

  // 1. 초기화 및 이벤트 바인딩
  function initApp() {
    bindEvents();
    setLang(window.currentLang); // 언어 초기화
    updateUIForSystem();         // UI 초기화
  }

  // [복구] 다국어(한/영) 텍스트 변경 및 버튼 스타일 토글 로직
  function setLang(lang) {
    window.currentLang = lang;
    localStorage.setItem('isocalib_lang', lang);
    
    if (typeof TRANSLATIONS !== 'undefined' && TRANSLATIONS[lang]) {
      const dict = TRANSLATIONS[lang];
      document.querySelectorAll('[data-i18n]').forEach(el => {
        const key = el.getAttribute('data-i18n');
        if (dict[key]) {
          if (el.tagName === 'INPUT' && (el.type === 'button' || el.type === 'submit')) el.value = dict[key];
          else el.innerHTML = dict[key];
        }
      });
      document.querySelectorAll('optgroup[data-i18n-label]').forEach(el => {
        const key = el.getAttribute('data-i18n-label');
        if (dict[key]) el.label = dict[key];
      });
    }

    const btnKo = document.getElementById('lang-ko');
    const btnEn = document.getElementById('lang-en');
    if (btnKo && btnEn) {
      if (lang === 'en') {
        btnEn.className = 'px-2 py-0.5 bg-stone-900 text-white transition cursor-pointer';
        btnKo.className = 'px-2 py-0.5 text-stone-600 hover:text-stone-900 transition cursor-pointer';
      } else {
        btnKo.className = 'px-2 py-0.5 bg-stone-900 text-white transition cursor-pointer';
        btnEn.className = 'px-2 py-0.5 text-stone-600 hover:text-stone-900 transition cursor-pointer';
      }
    }
    
    // 표 헤더와 카드 텍스트 언어 갱신
    updateUIForSystem();
  }

  function bindEvents() {
    // 시스템 설정 변경 이벤트
    const presetSel = document.getElementById('isotope-preset');
    if (presetSel) {
      presetSel.addEventListener('change', (e) => {
        window.currentMode = e.target.value;
        updateUIForSystem();
      });
    }

    const areaSel = document.getElementById('area-mode');
    if (areaSel) {
      areaSel.addEventListener('change', (e) => {
        window.areaMode = e.target.value;
        updateUIForSystem();
      });
    }

    const linModeSel = document.getElementById('lin-calc-mode');
    if (linModeSel) {
      linModeSel.addEventListener('change', (e) => {
        const manualInputs = document.getElementById('manual-k-inputs');
        if (manualInputs) {
          manualInputs.classList.toggle('hidden', e.target.value === 'auto');
        }
      });
    }

    // 그리드 제어 이벤트
    document.getElementById('btn-add-row')?.addEventListener('click', () => addGridRows(30));
    document.getElementById('btn-clear')?.addEventListener('click', clearGrid);
    document.getElementById('btn-delete-selected')?.addEventListener('click', deleteSelectedRows);
    document.getElementById('btn-demo')?.addEventListener('click', loadDemoData);

    // [복구] 언어 토글 버튼 연결
    document.getElementById('lang-ko')?.addEventListener('click', () => setLang('ko'));
    document.getElementById('lang-en')?.addEventListener('click', () => setLang('en'));

    // [복구] 핵심 연산 및 보고서 내보내기 기능 연결 (math-core.js / plot-export.js)
    document.getElementById('btn-calc')?.addEventListener('click', () => {
      if (typeof window.runCalibration === 'function') window.runCalibration();
    });
    document.getElementById('btn-export')?.addEventListener('click', () => {
      if (typeof window.exportExcelReport === 'function') window.exportExcelReport();
    });

    // 모달 제어
    const toggleModal = (btnId, modalId) => {
      document.getElementById(btnId)?.addEventListener('click', () => {
        document.getElementById(modalId)?.classList.remove('hidden');
      });
    };
    const closeModal = (btnId, modalId) => {
      document.getElementById(btnId)?.addEventListener('click', () => {
        document.getElementById(modalId)?.classList.add('hidden');
      });
    };

    toggleModal('btn-open-about', 'about-modal');
    closeModal('btn-close-about', 'about-modal');
    closeModal('btn-modal-close-bottom', 'about-modal');

    toggleModal('btn-open-changelog', 'changelog-modal');
    closeModal('btn-close-changelog', 'changelog-modal');
    closeModal('btn-changelog-close-bottom', 'changelog-modal');

    setupContextMenu();
    setupQtegraSmartPaste();
  }

  // 2. Qtegra / Isodat 스마트 붙여넣기 필터
  function setupQtegraSmartPaste() {
    const gridBody = document.getElementById('grid-body');
    if (!gridBody) return;

    gridBody.addEventListener('paste', function (e) {
      const activeEl = document.activeElement;
      if (!activeEl || activeEl.tagName !== 'INPUT') return;

      const startTd = activeEl.closest('td');
      if (!startTd) return;

      e.preventDefault();
      const clipboardText = (e.clipboardData || window.clipboardData).getData('text');
      if (!clipboardText) return;

      const tbody = startTd.closest('tbody');
      const startTr = startTd.closest('tr');
      const startRowIdx = Array.from(tbody.children).indexOf(startTr);
      const startColIdx = Array.from(startTr.children).indexOf(startTd);

      const isPasteAtId = startColIdx === 2;
      const qtegraTypes = /^(unknown|standard|blank|reference|qc|cal|std|sample|blk|quality|check)$/i;

      const rows = clipboardText.split(/\r?\n/);
      let rowOffset = 0;

      rows.forEach((rowStr) => {
        if (!rowStr.trim()) return; 
        
        let cols = rowStr.split('\t');
        
        if (isPasteAtId && cols.length >= 2 && qtegraTypes.test(cols[1].trim())) {
          cols.splice(1, 1);
        }

        let targetTr = tbody.children[startRowIdx + rowOffset];
        if (!targetTr) {
          addGridRows(1);
          targetTr = tbody.children[startRowIdx + rowOffset];
        }

        let dataIdx = 0;
        for (let c = startColIdx; c < targetTr.children.length; c++) {
          if (dataIdx >= cols.length) break;
          
          const td = targetTr.children[c];
          const input = td.querySelector('input');
          if (input && !input.readOnly && !input.disabled) {
            input.value = cols[dataIdx].trim();
            input.dispatchEvent(new Event('input', { bubbles: true }));
            dataIdx++;
          }
        }
        rowOffset++;
      });
      
      updateRowNumbers();
    });
  }

  // 3. UI 동적 업데이트 (체계 변경 시 표 본문 재생성)
  function updateUIForSystem() {
    if (typeof PRESETS === 'undefined' || !PRESETS[window.currentMode]) return;
    const preset = PRESETS[window.currentMode];
    
    const isCarbonate = window.currentMode === 'CO';
    const oScaleWrap = document.getElementById('oxygen-scale-wrapper');
    if (oScaleWrap) oScaleWrap.classList.toggle('hidden', !isCarbonate);

    const isEa = ['CN', 'EA_C', 'EA_N', 'CH', 'S'].includes(window.currentMode);
    const manLin = document.getElementById('manual-linearity-container');
    if (manLin) manLin.classList.toggle('hidden', !isEa || window.areaMode === 'off');

    buildStandardCards(preset);
    buildGridHead(preset);
    
    const tbody = document.getElementById('grid-body');
    if (tbody) {
      tbody.innerHTML = '';
      if (typeof window.sequenceAuditNotes !== 'undefined') window.sequenceAuditNotes = {};
      addGridRows(30);
    }
  }

  function buildStandardCards(preset) {
    const container = document.getElementById('std-input-container');
    const driftSel = document.getElementById('drift-anchor-select');
    if (!container || !driftSel) return;
    
    container.innerHTML = '';
    driftSel.innerHTML = '';

    const isDual = preset.elements.length === 2;
    const l1 = preset.elements[0].label;
    const l2 = isDual ? preset.elements[1].label : '';

    preset.stds.forEach((std, i) => {
      container.innerHTML += createCardHTML(i + 1, std.name, l1, l2, std.v1, std.v2, false, std.wt1, std.wt2);
      driftSel.innerHTML += `<option value="${i}" ${i === preset.defaultDriftAnchorIdx ? 'selected' : ''}>Anchor ${String(i + 1).padStart(2, '0')} (${std.name})</option>`;
    });

    if (preset.qcStd) {
      container.innerHTML += createCardHTML('QC', preset.qcStd.name, l1, l2, preset.qcStd.v1, preset.qcStd.v2, true, preset.qcStd.wt1, preset.qcStd.wt2);
    }
  }

  function createCardHTML(idx, name, l1, l2, v1, v2, isQc, wt1, wt2) {
    const isEn = window.currentLang === 'en';
    const title = isQc 
      ? `<span class="text-emerald-700">● ${isEn ? 'QC Standard' : '품질관리(QC) 검증 표준'}</span>` 
      : `${isEn ? 'Anchor Standard' : '앵커 표준물질'} ${String(idx).padStart(2, '0')}`;
    const certText = isQc ? (isEn ? 'Certified' : '공인값') : (isEn ? 'True' : '참값');
    
    const role = isQc ? 'qc' : `anchor-${idx}`;
    const border = isQc ? 'border-emerald-300 bg-emerald-50/20' : 'border-[#d1cfc7] bg-white';
    const tag = isQc ? 'qc' : `anc${idx}`;
    
    const hasArea = ['linearity', 'blank_lin'].includes(window.areaMode);
    const wtClass = hasArea ? 'flex' : 'hidden'; 

    const v2Html = l2 ? `
      <div class="space-y-1">
        <div class="flex justify-between text-[10px] font-mono text-stone-500">
          <span>${l2} ${certText}</span>
          <span>‰</span>
        </div>
        <input type="number" step="0.001" id="std-${tag}-v2" value="${v2 !== undefined ? v2 : ''}" class="w-full bg-[#fbfaf8] border border-[#c7c5bc] px-2 py-1.5 text-xs font-mono text-stone-900 focus:outline-none focus:border-stone-900 shadow-sm">
      </div>
    ` : '';

    const wtHtml = `
      <div class="${wtClass} items-center gap-3 pt-2 mt-2 border-t border-stone-200">
        <div class="flex-1 flex items-center space-x-1.5">
          <span class="text-[10px] font-mono text-stone-500">wt%₁</span>
          <input type="number" step="0.01" id="std-${tag}-wt1" value="${wt1 !== undefined ? wt1 : ''}" class="w-full bg-[#fbfaf8] border border-[#c7c5bc] px-2 py-1.5 text-xs font-mono text-stone-900 focus:outline-none focus:border-stone-900 shadow-sm">
        </div>
        ${l2 ? `
        <div class="flex-1 flex items-center space-x-1.5">
          <span class="text-[10px] font-mono text-stone-500">wt%₂</span>
          <input type="number" step="0.01" id="std-${tag}-wt2" value="${wt2 !== undefined ? wt2 : ''}" class="w-full bg-[#fbfaf8] border border-[#c7c5bc] px-2 py-1.5 text-xs font-mono text-stone-900 focus:outline-none focus:border-stone-900 shadow-sm">
        </div>
        ` : ''}
      </div>
    `;

    return `
      <div class="border ${border} p-3 space-y-3" data-role="${role}">
        <div class="flex items-center justify-between border-b border-stone-200 pb-1.5">
          <span class="font-mono text-[10px] font-bold uppercase tracking-wider text-stone-600">${title}</span>
          <input type="text" id="std-${tag}-name" value="${name}" class="w-24 text-right bg-transparent text-xs font-bold text-stone-900 focus:outline-none border-b border-transparent focus:border-stone-400">
        </div>
        <div class="grid ${l2 ? 'grid-cols-2 gap-3' : 'grid-cols-1'}">
          <div class="space-y-1">
            <div class="flex justify-between text-[10px] font-mono text-stone-500">
              <span>${l1} ${certText}</span>
              <span>‰</span>
            </div>
            <input type="number" step="0.001" id="std-${tag}-v1" value="${v1 !== undefined ? v1 : ''}" class="w-full bg-[#fbfaf8] border border-[#c7c5bc] px-2 py-1.5 text-xs font-mono text-stone-900 focus:outline-none focus:border-stone-900 shadow-sm">
          </div>
          ${v2Html}
        </div>
        ${wtHtml}
      </div>
    `;
  }

  function buildGridHead(preset) {
    const thead = document.getElementById('grid-head');
    if (!thead) return;
    
    const isEn = window.currentLang === 'en';
    const isDual = preset.elements.length === 2;
    const l1 = preset.elements[0].label;
    const l2 = isDual ? preset.elements[1].label : '';
    const hasArea = ['linearity', 'blank_lin'].includes(window.areaMode);

    let html = `
      <tr>
        <th class="w-10 p-2.5 text-center border border-[#d1cfc7]">#</th>
        <th class="w-12 p-2.5 text-center border border-[#d1cfc7]">USE</th>
        <th class="p-2.5 min-w-[140px] border border-[#d1cfc7]">${isEn ? 'Sample ID' : '시료/표준 ID'}</th>
    `;
    
    if (hasArea) html += `<th class="p-2.5 text-right text-stone-500 border border-[#d1cfc7]">Weight (mg)</th>`;
    if (hasArea) html += `<th class="p-2.5 text-right text-amber-700 border border-[#d1cfc7]">Area ${l1} (Vs)</th>`;
    html += `<th class="p-2.5 text-right border border-[#d1cfc7]">RAW ${l1}</th><th class="p-2.5 text-right text-stone-500 border border-[#d1cfc7]">1σ SD</th>`;
    
    if (isDual) {
      if (hasArea) html += `<th class="p-2.5 text-right text-amber-700 border border-[#d1cfc7]">Area ${l2} (Vs)</th>`;
      html += `<th class="p-2.5 text-right border border-[#d1cfc7]">RAW ${l2}</th><th class="p-2.5 text-right text-stone-500 border border-[#d1cfc7]">1σ SD</th>`;
    }
    
    html += `</tr>`;
    thead.innerHTML = html;
  }

  function addGridRows(count) {
    const tbody = document.getElementById('grid-body');
    if (!tbody) return;
    
    const preset = typeof PRESETS !== 'undefined' ? PRESETS[window.currentMode] : null;
    if (!preset) return;

    const isDual = preset.elements.length === 2;
    const hasArea = ['linearity', 'blank_lin'].includes(window.areaMode);
    
    for (let i = 0; i < count; i++) {
      const tr = document.createElement('tr');
      tr.className = 'hover:bg-stone-50/50 transition-colors';
      
      let html = `
        <td class="p-2 text-center text-[11px] font-semibold text-stone-400 font-mono row-num select-none border border-[#e5e3dc]"></td>
        <td class="p-2 text-center border border-[#e5e3dc]"><input type="checkbox" checked class="w-3.5 h-3.5 accent-stone-800 cursor-pointer"></td>
        <td class="p-1 border border-[#e5e3dc]"><input type="text" class="w-full h-8 px-2 bg-transparent border border-transparent hover:border-[#e5e3dc] focus:border-stone-500 focus:bg-white focus:outline-none transition"></td>
      `;
      
      const numInput = `<td class="p-1 border border-[#e5e3dc]"><input type="text" class="w-full h-8 px-2 text-right bg-transparent border border-transparent hover:border-[#e5e3dc] focus:border-stone-500 focus:bg-white focus:outline-none font-mono transition"></td>`;
      
      if (hasArea) html += numInput;
      if (hasArea) html += numInput;
      html += numInput + numInput;
      
      if (isDual) {
        if (hasArea) html += numInput;
        html += numInput + numInput;
      }
      
      tr.innerHTML = html;
      tbody.appendChild(tr);
    }
    updateRowNumbers();
  }

  function updateRowNumbers() {
    const tbody = document.getElementById('grid-body');
    if (!tbody) return;
    Array.from(tbody.children).forEach((tr, i) => {
      const cell = tr.querySelector('.row-num');
      if (cell) cell.textContent = String(i + 1).padStart(2, '0');
    });
    document.getElementById('row-count').textContent = `${tbody.children.length} rows`;
  }

  function clearGrid() {
    const tbody = document.getElementById('grid-body');
    if (!tbody) return;
    tbody.querySelectorAll('input[type="text"]').forEach(inp => inp.value = '');
    tbody.querySelectorAll('input[type="checkbox"]').forEach(chk => chk.checked = true);
    if (typeof window.sequenceAuditNotes !== 'undefined') window.sequenceAuditNotes = {};
    document.querySelectorAll('.audit-note-badge').forEach(b => b.remove());
  }

  function deleteSelectedRows() {
    const tbody = document.getElementById('grid-body');
    if (!tbody) return;
    const selected = tbody.querySelectorAll('tr.selected-row, tr.bg-sky-50');
    if (selected.length > 0) {
      selected.forEach(tr => tr.remove());
    } else {
      Array.from(tbody.children).forEach(tr => {
        const inputs = Array.from(tr.querySelectorAll('input[type="text"]'));
        if (inputs.every(inp => inp.value.trim() === '')) {
          tr.remove();
        }
      });
    }
    updateRowNumbers();
    document.getElementById('grid-context-menu')?.classList.add('hidden');
  }

  function setupContextMenu() {
    const gridBody = document.getElementById('grid-body');
    const ctxMenu = document.getElementById('grid-context-menu');
    if (!gridBody || !ctxMenu) return;

    gridBody.addEventListener('contextmenu', (e) => {
      const tr = e.target.closest('tr');
      if (!tr) return;
      e.preventDefault();
      
      document.querySelectorAll('#grid-body tr').forEach(r => r.classList.remove('bg-sky-50', 'selected-row'));
      tr.classList.add('bg-sky-50', 'selected-row');
      
      ctxMenu.style.left = e.clientX + 'px';
      ctxMenu.style.top = e.clientY + 'px';
      ctxMenu.classList.remove('hidden');
    });

    document.addEventListener('click', (e) => {
      if (!e.target.closest('#grid-context-menu')) {
        ctxMenu.classList.add('hidden');
      }
    });

    document.getElementById('ctx-del-rows')?.addEventListener('click', deleteSelectedRows);
    
    document.getElementById('ctx-clear-values')?.addEventListener('click', () => {
      const selected = document.querySelectorAll('#grid-body tr.selected-row');
      selected.forEach(tr => {
        tr.querySelectorAll('input[type="text"]').forEach(inp => inp.value = '');
      });
      ctxMenu.classList.add('hidden');
    });

    document.getElementById('ctx-insert-below')?.addEventListener('click', () => {
      const selected = document.querySelector('#grid-body tr.selected-row');
      if (selected) {
        const clone = selected.cloneNode(true);
        clone.classList.remove('bg-sky-50', 'selected-row');
        clone.querySelectorAll('input[type="text"]').forEach(inp => inp.value = '');
        clone.querySelectorAll('input[type="checkbox"]').forEach(chk => chk.checked = true);
        clone.querySelectorAll('.audit-note-badge').forEach(b => b.remove());
        selected.insertAdjacentElement('afterend', clone);
        updateRowNumbers();
      }
      ctxMenu.classList.add('hidden');
    });
    
    document.getElementById('ctx-toggle-exclude')?.addEventListener('click', () => {
      const selected = document.querySelector('#grid-body tr.selected-row');
      if (selected) {
        const chk = selected.querySelector('input[type="checkbox"]');
        if (chk) {
          chk.checked = !chk.checked;
          chk.dispatchEvent(new Event('change', { bubbles: true }));
        }
      }
      ctxMenu.classList.add('hidden');
    });
  }

  function loadDemoData() {
    clearGrid();
    if (typeof PRESETS === 'undefined' || !PRESETS[window.currentMode]) return;
    
    const preset = PRESETS[window.currentMode];
    const dataKey = ['linearity', 'blank_lin'].includes(window.areaMode) && preset.demoArea ? 'demoArea' : 'demo';
    const demoData = preset[dataKey] || preset.demo;
    
    const tbody = document.getElementById('grid-body');
    if (!tbody) return;

    if (tbody.children.length < demoData.length) {
      addGridRows(demoData.length - tbody.children.length + 5);
    }

    demoData.forEach((rowData, i) => {
      const tr = tbody.children[i];
      if (!tr) return;
      const inputs = tr.querySelectorAll('input[type="text"]');
      rowData.forEach((val, j) => {
        if (inputs[j]) {
          inputs[j].value = val;
          inputs[j].dispatchEvent(new Event('input', { bubbles: true }));
        }
      });
    });
  }

  window.addEventListener('DOMContentLoaded', initApp);
})();
