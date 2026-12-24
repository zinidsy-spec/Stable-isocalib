/* app-ui.js - IsoCalib v1.5.9 Complete UI, Calculation Pipeline, Bilingual Dynamic Renderer, Qtegra Matcher & Always-On Drift Monitor */

let currentMode = 'CO';
let areaMode = 'off';
let currentLang = localStorage.getItem('isocalib_lang') || 'ko';
let sequenceExportData = [];
let groupedSummaryData = [];
let lastQcSummaryReport = null;

const USER_PRESET_KEY = 'isocalib_user_presets_v1';
const LEGACY_PRESET_KEYS = [
  'isocalib_custom_presets',
  'isocalib_presets',
  'custom_presets',
  'isocalib_saved_presets',
  'user_presets'
];

function isAreaActive() {
  return areaMode !== 'off';
}

function getElementUnit(elIdx) {
  const preset = PRESETS[currentMode];
  if (!preset || !preset.elements[elIdx]) return '‰';
  if (currentMode === 'CO' && elIdx === 1) {
    const scale = document.getElementById('oxygen-scale-select')?.value || 'VPDB';
    return `‰ ${scale}`;
  }
  return preset.elements[elIdx].unit;
}

function normalizeStdToken(str) {
  if (!str) return '';
  return str
    .toString()
    .trim()
    .replace(/^\d+\s*[:.)\-]\s*/, '')
    .replace(/[-_\s]+/g, '')
    .toLowerCase();
}

function isMatchingStandard(rowId, stdName) {
  const normRow = normalizeStdToken(rowId);
  const normStd = normalizeStdToken(stdName);
  if (!normRow || !normStd) return false;
  return normRow.startsWith(normStd);
}

// 1. 한/영 언어 전환 (정적 HTML + 동적 카드·헤더·결과·그래프·세션 버튼 일괄 갱신)
function setLang(lang, rerender = true) {
  currentLang = lang;
  window.currentLang = lang;
  localStorage.setItem('isocalib_lang', lang);
  const isEn = lang === 'en';

  if (typeof TRANSLATIONS !== 'undefined' && TRANSLATIONS[lang]) {
    const dict = TRANSLATIONS[lang];
    document.querySelectorAll('[data-i18n]').forEach(el => {
      const key = el.getAttribute('data-i18n');
      if (dict[key]) el.innerHTML = dict[key];
    });
    document.querySelectorAll('optgroup[data-i18n-label]').forEach(el => {
      const key = el.getAttribute('data-i18n-label');
      if (dict[key]) el.label = dict[key];
    });
  }

  const btnLoadSess = document.getElementById('btn-load-session');
  if (btnLoadSess) btnLoadSess.textContent = isEn ? 'Load Session' : '세션 불러오기';
  const btnSaveSess = document.getElementById('btn-save-session');
  if (btnSaveSess) btnSaveSess.textContent = isEn ? 'Save Session' : '세션 저장';

  const btnKo = document.getElementById('lang-ko');
  const btnEn = document.getElementById('lang-en');
  if (btnKo && btnEn) {
    btnEn.className = isEn
      ? 'px-2 py-0.5 bg-stone-900 text-white transition cursor-pointer'
      : 'px-2 py-0.5 text-stone-600 hover:text-stone-900 transition cursor-pointer';
    btnKo.className = !isEn
      ? 'px-2 py-0.5 bg-stone-900 text-white transition cursor-pointer'
      : 'px-2 py-0.5 text-stone-600 hover:text-stone-900 transition cursor-pointer';
  }

  refreshUserPresetsDropdown();

  if (rerender && typeof PRESETS !== 'undefined' && PRESETS[currentMode]) {
    const preset = PRESETS[currentMode];
    const savedCards = readCurrentStandardCards();
    buildStandardCards(preset, savedCards);
    buildGridHead(preset);

    if (sequenceExportData && sequenceExportData.length > 0) {
      runCalibration(true);
    }
  }
}

function readCurrentStandardCards() {
  const preset = PRESETS[currentMode];
  const isDual = preset ? preset.elements.length === 2 : true;
  const anchors = [];
  document.querySelectorAll('#std-input-container [data-role^="anchor-"]').forEach(card => {
    const inps = card.querySelectorAll('input');
    anchors.push({
      name: inps[0]?.value.trim() || '',
      v1: inps[1]?.value ?? '',
      v2: isDual ? (inps[2]?.value ?? '') : '',
      wt1: inps[isDual ? 3 : 2]?.value ?? '',
      wt2: isDual ? (inps[4]?.value ?? '') : ''
    });
  });
  const qcCard = document.querySelector('#std-input-container [data-role="qc"]');
  let qcStd = null;
  if (qcCard) {
    const inps = qcCard.querySelectorAll('input');
    qcStd = {
      name: inps[0]?.value.trim() || '',
      v1: inps[1]?.value ?? '',
      v2: isDual ? (inps[2]?.value ?? '') : '',
      wt1: inps[isDual ? 3 : 2]?.value ?? '',
      wt2: isDual ? (inps[4]?.value ?? '') : ''
    };
  }
  return { anchors, qcStd };
}

// 2. 사용자 표준물질 프리셋 관리
function migrateLegacyPresetsIfNeeded() {
  let currentMap = {};
  try {
    currentMap = JSON.parse(localStorage.getItem(USER_PRESET_KEY) || '{}');
  } catch (e) {
    currentMap = {};
  }

  let migrated = false;
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (!k || k === USER_PRESET_KEY || k === 'isocalib_longterm_qc_logs_v1' || k === 'isocalib_lang') continue;
    if (LEGACY_PRESET_KEYS.includes(k) || k.toLowerCase().includes('preset')) {
      try {
        const parsed = JSON.parse(localStorage.getItem(k));
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          Object.keys(parsed).forEach(pName => {
            if (!currentMap[pName] && parsed[pName]) {
              currentMap[pName] = parsed[pName];
              migrated = true;
            }
          });
        }
      } catch (e) {}
    }
  }

  if (migrated) {
    localStorage.setItem(USER_PRESET_KEY, JSON.stringify(currentMap));
  }
  return currentMap;
}

function loadUserPresetsMap() {
  return migrateLegacyPresetsIfNeeded();
}

function refreshUserPresetsDropdown() {
  const sel = document.getElementById('user-presets-select');
  if (!sel) return;
  const prevVal = sel.value;
  const map = loadUserPresetsMap();
  const isEn = currentLang === 'en';
  sel.innerHTML = `<option value="">${isEn ? '-- Default Presets --' : '-- 기본 프리셋 선택 --'}</option>`;
  Object.keys(map).forEach(name => {
    const modeTag = map[name].mode || map[name].system || 'CO';
    sel.insertAdjacentHTML('beforeend', `<option value="${name}">${name} (${modeTag})</option>`);
  });
  if (prevVal && map[prevVal]) sel.value = prevVal;
}

function saveCurrentUserPreset() {
  const nameInp = document.getElementById('preset-save-name');
  const name = nameInp?.value.trim();
  const isEn = currentLang === 'en';
  if (!name) {
    alert(isEn ? 'Enter a preset name first.' : '저장할 프리셋 이름을 입력해 주세요.');
    return;
  }
  const saved = readCurrentStandardCards();
  const anchors = saved.anchors.map(a => ({
    name: a.name,
    v1: parseFloat(a.v1),
    v2: parseFloat(a.v2),
    wt1: parseFloat(a.wt1),
    wt2: parseFloat(a.wt2)
  }));
  const qcStd = saved.qcStd ? {
    name: saved.qcStd.name,
    v1: parseFloat(saved.qcStd.v1),
    v2: parseFloat(saved.qcStd.v2),
    wt1: parseFloat(saved.qcStd.wt1),
    wt2: parseFloat(saved.qcStd.wt2)
  } : null;

  const map = loadUserPresetsMap();
  map[name] = { mode: currentMode, anchors, qcStd };
  localStorage.setItem(USER_PRESET_KEY, JSON.stringify(map));
  if (nameInp) nameInp.value = '';
  refreshUserPresetsDropdown();
  const sel = document.getElementById('user-presets-select');
  if (sel) sel.value = name;
}

function applySelectedUserPreset() {
  const sel = document.getElementById('user-presets-select');
  const name = sel?.value;
  if (!name) return;
  const map = loadUserPresetsMap();
  const item = map[name];
  if (!item) return;

  const targetMode = item.mode || item.system || currentMode;
  if (targetMode && targetMode !== currentMode) {
    currentMode = targetMode;
    const sysSel = document.getElementById('isotope-preset');
    if (sysSel) sysSel.value = currentMode;
    updateUIForSystem();
  }

  const preset = PRESETS[currentMode];
  if (!preset) return;
  const anchorList = item.anchors || item.stds || [];
  const qcData = item.qcStd || item.qc || null;
  buildStandardCards(preset, { anchors: anchorList, qcStd: qcData });
}

function deleteSelectedUserPreset() {
  const sel = document.getElementById('user-presets-select');
  const name = sel?.value;
  if (!name) return;
  const map = loadUserPresetsMap();
  delete map[name];
  localStorage.setItem(USER_PRESET_KEY, JSON.stringify(map));
  refreshUserPresetsDropdown();
}

// 3. 분석 체계 / Area 모드 변경 시 카드 & 그리드 초기화
function updateUIForSystem() {
  if (typeof PRESETS === 'undefined' || !PRESETS[currentMode]) return;
  const preset = PRESETS[currentMode];

  const oScaleWrap = document.getElementById('oxygen-scale-wrapper');
  if (oScaleWrap) oScaleWrap.classList.toggle('hidden', currentMode !== 'CO');

  const isEa = ['CN', 'EA_C', 'EA_N', 'CH', 'S'].includes(currentMode);
  const manLin = document.getElementById('manual-linearity-container');
  if (manLin) manLin.classList.toggle('hidden', !isEa || !isAreaActive());

  buildStandardCards(preset);
  buildGridHead(preset);

  const tbody = document.getElementById('grid-body');
  if (tbody) {
    tbody.innerHTML = '';
    if (typeof window.sequenceAuditNotes !== 'undefined') window.sequenceAuditNotes = {};
    addGridRows(30);
  }
}

function buildStandardCards(preset, customState = null) {
  const container = document.getElementById('std-input-container');
  const driftSel = document.getElementById('drift-anchor-select');
  if (!container || !driftSel) return;

  const prevDriftIdx = driftSel.value;
  container.innerHTML = '';
  driftSel.innerHTML = '';

  const isDual = preset.elements.length === 2;
  const l1 = preset.elements[0].label;
  const l2 = isDual ? preset.elements[1].label : '';

  const stdList = (customState && customState.anchors && customState.anchors.length) ? customState.anchors : preset.stds;
  const qcObj = (customState && customState.qcStd) ? customState.qcStd : preset.qcStd;

  stdList.forEach((std, i) => {
    container.insertAdjacentHTML('beforeend', createCardHTML(i + 1, std.name, l1, l2, std.v1, std.v2, false, std.wt1, std.wt2));
    const isSelected = prevDriftIdx !== '' ? (String(i) === prevDriftIdx) : (i === preset.defaultDriftAnchorIdx);
    driftSel.insertAdjacentHTML('beforeend', `<option value="${i}" ${isSelected ? 'selected' : ''}>Anchor ${String(i + 1).padStart(2, '0')} (${std.name})</option>`);
  });

  if (qcObj) {
    container.insertAdjacentHTML('beforeend', createCardHTML('QC', qcObj.name, l1, l2, qcObj.v1, qcObj.v2, true, qcObj.wt1, qcObj.wt2));
  }
}

function addExtraAnchorCard() {
  const container = document.getElementById('std-input-container');
  const driftSel = document.getElementById('drift-anchor-select');
  const preset = PRESETS[currentMode];
  if (!container || !preset) return;

  const anchorCards = container.querySelectorAll('[data-role^="anchor-"]');
  const nextIdx = anchorCards.length + 1;
  const extra = preset.extraStds?.[nextIdx - 3] || { name: `Anchor-${nextIdx}`, v1: 0, v2: 0, wt1: 0, wt2: 0 };
  const isDual = preset.elements.length === 2;
  const l1 = preset.elements[0].label;
  const l2 = isDual ? preset.elements[1].label : '';

  const qcCard = container.querySelector('[data-role="qc"]');
  const html = createCardHTML(nextIdx, extra.name, l1, l2, extra.v1, extra.v2, false, extra.wt1, extra.wt2);
  if (qcCard) qcCard.insertAdjacentHTML('beforebegin', html);
  else container.insertAdjacentHTML('beforeend', html);

  if (driftSel) {
    driftSel.insertAdjacentHTML('beforeend', `<option value="${nextIdx - 1}">Anchor ${String(nextIdx).padStart(2, '0')} (${extra.name})</option>`);
  }
}

function createCardHTML(idx, name, l1, l2, v1, v2, isQc, wt1, wt2) {
  const isEn = currentLang === 'en';
  const title = isQc
    ? `<span class="text-emerald-700">● ${isEn ? 'QC Verification Standard' : '품질관리(QC) 검증 표준'}</span>`
    : `${isEn ? 'Anchor Standard' : '앵커 표준물질'} ${String(idx).padStart(2, '0')}`;
  const certText = isQc ? (isEn ? 'Certified' : '공인값') : (isEn ? 'True Value' : '참값');
  const role = isQc ? 'qc' : `anchor-${idx}`;
  const border = isQc ? 'border-emerald-300 bg-emerald-50/20' : 'border-[#d1cfc7] bg-white';
  const tag = isQc ? 'qc' : `anc${idx}`;
  const wtClass = isAreaActive() ? 'flex' : 'hidden';

  const v2Html = l2 ? `
    <div class="space-y-1">
      <div class="flex justify-between text-[10px] font-mono text-stone-500">
        <span>${l2} ${certText}</span>
        <span>‰</span>
      </div>
      <input type="number" step="0.001" id="std-${tag}-v2" value="${v2 ?? ''}" class="w-full bg-[#fbfaf8] border border-[#c7c5bc] px-2 py-1.5 text-xs font-mono text-stone-900 focus:outline-none focus:border-stone-900 shadow-sm">
    </div>
  ` : '';

  const wtHtml = `
    <div class="${wtClass} items-center gap-3 pt-2 mt-2 border-t border-stone-200">
      <div class="flex-1 flex items-center space-x-1.5">
        <span class="text-[10px] font-mono text-stone-500">wt%₁</span>
        <input type="number" step="0.01" id="std-${tag}-wt1" value="${wt1 ?? ''}" class="w-full bg-[#fbfaf8] border border-[#c7c5bc] px-2 py-1 text-xs font-mono text-stone-900 focus:outline-none">
      </div>
      ${l2 ? `
      <div class="flex-1 flex items-center space-x-1.5">
        <span class="text-[10px] font-mono text-stone-500">wt%₂</span>
        <input type="number" step="0.01" id="std-${tag}-wt2" value="${wt2 ?? ''}" class="w-full bg-[#fbfaf8] border border-[#c7c5bc] px-2 py-1 text-xs font-mono text-stone-900 focus:outline-none">
      </div>` : ''}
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
          <input type="number" step="0.001" id="std-${tag}-v1" value="${v1 ?? ''}" class="w-full bg-[#fbfaf8] border border-[#c7c5bc] px-2 py-1.5 text-xs font-mono text-stone-900 focus:outline-none focus:border-stone-900 shadow-sm">
        </div>
        ${v2Html}
      </div>
      ${wtHtml}
    </div>
  `;
}

// 4. 스프레드시트 그리드
function buildGridHead(preset) {
  const thead = document.getElementById('grid-head');
  if (!thead) return;

  const isEn = currentLang === 'en';
  const isDual = preset.elements.length === 2;
  const l1 = preset.elements[0].label;
  const l2 = isDual ? preset.elements[1].label : '';
  const hasArea = isAreaActive();

  let html = `
    <tr>
      <th class="w-10 p-2.5 text-center border border-[#d1cfc7]">#</th>
      <th class="w-12 p-2.5 text-center border border-[#d1cfc7]">USE</th>
      <th class="p-2.5 min-w-[140px] border border-[#d1cfc7]">${isEn ? 'Sample / Std ID' : '시료/표준 ID'}</th>
  `;
  if (hasArea) {
    html += `<th class="p-2.5 text-right text-stone-500 border border-[#d1cfc7]">Weight (mg)</th>`;
    html += `<th class="p-2.5 text-right text-amber-700 border border-[#d1cfc7]">Area ${l1} (Vs)</th>`;
  }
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
  const preset = PRESETS[currentMode];
  if (!preset) return;

  const isDual = preset.elements.length === 2;
  const hasArea = isAreaActive();

  for (let i = 0; i < count; i++) {
    const tr = document.createElement('tr');
    tr.className = 'hover:bg-stone-50/50 transition-colors';

    let html = `
      <td class="p-2 text-center text-[11px] font-semibold text-stone-400 font-mono row-num select-none border border-[#e5e3dc]"></td>
      <td class="p-2 text-center border border-[#e5e3dc]"><input type="checkbox" checked class="w-3.5 h-3.5 accent-stone-800 cursor-pointer"></td>
      <td class="p-1 border border-[#e5e3dc]"><input type="text" class="w-full h-8 px-2 bg-transparent border border-transparent hover:border-[#e5e3dc] focus:border-stone-500 focus:bg-white focus:outline-none transition"></td>
    `;
    const numInput = `<td class="p-1 border border-[#e5e3dc]"><input type="text" class="w-full h-8 px-2 text-right bg-transparent border border-transparent hover:border-[#e5e3dc] focus:border-stone-500 focus:bg-white focus:outline-none font-mono transition"></td>`;

    if (hasArea) html += numInput + numInput;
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
  const countEl = document.getElementById('row-count');
  if (countEl) countEl.textContent = `${tbody.children.length} rows`;
}

// 5. Qtegra / Isodat 스마트 붙여넣기 필터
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
        const input = targetTr.children[c].querySelector('input');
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

// 6. 핵심 검량 및 QC 연산 엔진 실행
function runCalibration(silent = false) {
  try {
    const preset = PRESETS[currentMode];
    if (!preset) return;

    const isEn = currentLang === 'en';
    const isDual = preset.elements.length === 2;
    const hasArea = isAreaActive();
    const rawSdLimit = parseFloat(document.getElementById('raw-sd-limit')?.value) || 0.100;
    const oScale = document.getElementById('oxygen-scale-select')?.value || 'VPDB';

    const anchors = [];
    document.querySelectorAll('#std-input-container [data-role^="anchor-"]').forEach(card => {
      const inps = card.querySelectorAll('input');
      const name = inps[0]?.value.trim();
      const v1 = parseFloat(inps[1]?.value);
      const v2 = isDual ? parseFloat(inps[2]?.value) : null;
      const wt1 = parseFloat(inps[isDual ? 3 : 2]?.value);
      const wt2 = isDual ? parseFloat(inps[4]?.value) : null;
      if (name && !isNaN(v1)) anchors.push({ name, v1, v2, wt1, wt2 });
    });

    const qcCard = document.querySelector('#std-input-container [data-role="qc"]');
    let qcStd = null;
    if (qcCard) {
      const inps = qcCard.querySelectorAll('input');
      const name = inps[0]?.value.trim();
      const v1 = parseFloat(inps[1]?.value);
      const v2 = isDual ? parseFloat(inps[2]?.value) : null;
      if (name && !isNaN(v1)) qcStd = { name, v1, v2 };
    }

    const rawRows = [];
    let rawSdExceedCount = 0;

    document.querySelectorAll('#grid-body tr').forEach((tr, idx) => {
      const use = tr.querySelector('input[type="checkbox"]')?.checked ?? true;
      const textInps = Array.from(tr.querySelectorAll('input[type="text"]'));
      const id = textInps[0]?.value.trim() || '';
      if (!id) return;

      let c = 1;
      const weight = hasArea ? parseFloat(textInps[c++]?.value) : null;
      const area1 = hasArea ? parseFloat(textInps[c++]?.value) : null;
      const raw1 = parseFloat(textInps[c++]?.value);
      const sd1Inp = textInps[c++];
      const sd1 = parseFloat(sd1Inp?.value);

      const area2 = (isDual && hasArea) ? parseFloat(textInps[c++]?.value) : null;
      const raw2 = isDual ? parseFloat(textInps[c++]?.value) : null;
      const sd2Inp = isDual ? textInps[c++] : null;
      const sd2 = isDual ? parseFloat(sd2Inp?.value) : null;

      const flag1 = !isNaN(sd1) && sd1 > rawSdLimit;
      const flag2 = isDual && !isNaN(sd2) && sd2 > rawSdLimit;
      if (sd1Inp) sd1Inp.classList.toggle('bg-rose-100', flag1);
      if (sd2Inp) sd2Inp.classList.toggle('bg-rose-100', flag2);
      if (use && (flag1 || flag2)) rawSdExceedCount++;

      rawRows.push({
        runNumber: idx + 1,
        rowIdx: idx,
        use,
        id,
        weight,
        area1, raw1, sd1, flag1,
        area2, raw2, sd2, flag2,
        isBlank: isBlankRowId(id)
      });
    });

    if (rawRows.length === 0) {
      if (!silent) alert(isEn ? 'Please enter or load sequence data first.' : '먼저 시퀀스 데이터를 입력하거나 데모 데이터를 로드해 주세요.');
      return;
    }

    const activeBlanks = rawRows.filter(r => r.use && r.isBlank);
    const meanOf = (arr) => arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0;
    const blkArea1 = meanOf(activeBlanks.map(b => b.area1).filter(v => !isNaN(v)));
    const blkDelta1 = meanOf(activeBlanks.map(b => b.raw1).filter(v => !isNaN(v)));
    const blkArea2 = meanOf(activeBlanks.map(b => b.area2).filter(v => !isNaN(v)));
    const blkDelta2 = meanOf(activeBlanks.map(b => b.raw2).filter(v => !isNaN(v)));

    const useBlank = ['blank', 'blank_lin'].includes(areaMode);
    rawRows.forEach(r => {
      r.pre1 = (useBlank && !r.isBlank) ? computeBlankSubtractedDelta(r.area1, r.raw1, blkArea1, blkDelta1) : r.raw1;
      r.pre2 = (isDual && useBlank && !r.isBlank) ? computeBlankSubtractedDelta(r.area2, r.raw2, blkArea2, blkDelta2) : r.raw2;
    });

    const useLin = ['linearity', 'blank_lin'].includes(areaMode);
    const monitorIdx = parseInt(document.getElementById('drift-anchor-select')?.value || '0', 10);
    const monitorAnchor = anchors[monitorIdx] || anchors[0];

    let k1 = 0, k2 = 0, refArea1 = 0, refArea2 = 0;
    let linDiag1 = null, linDiag2 = null;

    if (useLin && monitorAnchor) {
      const monRuns = rawRows.filter(r => r.use && !r.isBlank && isMatchingStandard(r.id, monitorAnchor.name));
      refArea1 = meanOf(monRuns.map(r => r.area1).filter(v => !isNaN(v)));
      refArea2 = meanOf(monRuns.map(r => r.area2).filter(v => !isNaN(v)));

      const linMode = document.getElementById('lin-calc-mode')?.value || 'auto';
      const isManual = linMode === 'manual';
      if (isManual) {
        k1 = parseFloat(document.getElementById('manual-k1')?.value) || 0;
        k2 = parseFloat(document.getElementById('manual-k2')?.value) || 0;
      } else if (monRuns.length >= 2) {
        k1 = calcOLS(monRuns.map(r => r.area1), monRuns.map(r => r.pre1)).slope;
        if (isDual) k2 = calcOLS(monRuns.map(r => r.area2), monRuns.map(r => r.pre2)).slope;
      }

      if (monRuns.length >= 1) {
        linDiag1 = { type: 'linearity', areaArr: monRuns.map(r => r.area1), valArr: monRuns.map(r => r.pre1), name: monitorAnchor.name, slope: k1, meanArea: refArea1, isManual };
        if (isDual) linDiag2 = { type: 'linearity', areaArr: monRuns.map(r => r.area2), valArr: monRuns.map(r => r.pre2), name: monitorAnchor.name, slope: k2, meanArea: refArea2, isManual };
      }

      rawRows.forEach(r => {
        if (!r.isBlank) {
          r.pre1 = computeSizeLinearityNormalizedDelta(r.pre1, r.area1, refArea1, k1);
          if (isDual) r.pre2 = computeSizeLinearityNormalizedDelta(r.pre2, r.area2, refArea2, k2);
        }
      });
    }

    // 3단계: 드리프트 모니터링 및 보정 ('none'일 때도 그래프는 표시하되 데이터 보정은 미적용)
    const driftMode = document.getElementById('drift-mode')?.value || 'none';
    let driftDiag1 = null, driftDiag2 = null;

    if (monitorAnchor) {
      const monRuns = rawRows.filter(r => r.use && !r.isBlank && isMatchingStandard(r.id, monitorAnchor.name));
      const maxRun = rawRows[rawRows.length - 1].runNumber;

      if (monRuns.length >= 2) {
        if (driftMode === 'none') {
          driftDiag1 = { type: 'drift', seqArr: monRuns.map(r => r.runNumber), valArr: monRuns.map(r => r.pre1), name: monitorAnchor.name, mode: 'none', slope: 0, anchorRuns: null, maxRun };
          if (isDual) {
            driftDiag2 = { type: 'drift', seqArr: monRuns.map(r => r.runNumber), valArr: monRuns.map(r => r.pre2), name: monitorAnchor.name, mode: 'none', slope: 0, anchorRuns: null, maxRun };
          }
        } else if (driftMode === 'linear') {
          const dOls1 = calcOLS(monRuns.map(r => r.runNumber), monRuns.map(r => r.pre1));
          const base1 = dOls1.slope * monRuns[0].runNumber + dOls1.intercept;
          driftDiag1 = { type: 'drift', seqArr: monRuns.map(r => r.runNumber), valArr: monRuns.map(r => r.pre1), name: monitorAnchor.name, mode: 'linear', slope: dOls1.slope, anchorRuns: null, maxRun };
          rawRows.forEach(r => { r.pre1 -= (dOls1.slope * r.runNumber + dOls1.intercept - base1); });

          if (isDual) {
            const dOls2 = calcOLS(monRuns.map(r => r.runNumber), monRuns.map(r => r.pre2));
            const base2 = dOls2.slope * monRuns[0].runNumber + dOls2.intercept;
            driftDiag2 = { type: 'drift', seqArr: monRuns.map(r => r.runNumber), valArr: monRuns.map(r => r.pre2), name: monitorAnchor.name, mode: 'linear', slope: dOls2.slope, anchorRuns: null, maxRun };
            rawRows.forEach(r => { r.pre2 -= (dOls2.slope * r.runNumber + dOls2.intercept - base2); });
          }
        } else if (driftMode === 'piecewise') {
          const pts1 = monRuns.map(r => ({ idx: r.runNumber - 1, diff: r.pre1 - monRuns[0].pre1 }));
          driftDiag1 = { type: 'drift', seqArr: monRuns.map(r => r.runNumber), valArr: monRuns.map(r => r.pre1), name: monitorAnchor.name, mode: 'piecewise', slope: 0, anchorRuns: pts1, maxRun };
          rawRows.forEach(r => { r.pre1 -= getInterpolatedDriftOffset(r.runNumber - 1, pts1); });

          if (isDual) {
            const pts2 = monRuns.map(r => ({ idx: r.runNumber - 1, diff: r.pre2 - monRuns[0].pre2 }));
            driftDiag2 = { type: 'drift', seqArr: monRuns.map(r => r.runNumber), valArr: monRuns.map(r => r.pre2), name: monitorAnchor.name, mode: 'piecewise', slope: 0, anchorRuns: pts2, maxRun };
            rawRows.forEach(r => { r.pre2 -= getInterpolatedDriftOffset(r.runNumber - 1, pts2); });
          }
        }
      }
    }

    const wlsPts1 = { x: [], y: [], sd: [], names: [] };
    const wlsPts2 = { x: [], y: [], sd: [], names: [] };
    const noisyAnchorRows = [];

    rawRows.forEach(r => {
      if (!r.use || r.isBlank) return;
      const anc = anchors.find(a => isMatchingStandard(r.id, a.name));
      if (anc) {
        if (r.flag1 || r.flag2) noisyAnchorRows.push(r);
        if (!isNaN(r.pre1)) {
          wlsPts1.x.push(r.pre1);
          wlsPts1.y.push(anc.v1);
          wlsPts1.sd.push(r.sd1 || 0.03);
          wlsPts1.names.push(r.id);
        }
        if (isDual && !isNaN(r.pre2) && anc.v2 !== null) {
          const targetV2 = (currentMode === 'CO' && oScale === 'VSMOW') ? vpdbToVsmow(anc.v2) : anc.v2;
          wlsPts2.x.push(r.pre2);
          wlsPts2.y.push(targetV2);
          wlsPts2.sd.push(r.sd2 || 0.04);
          wlsPts2.names.push(r.id);
        }
      }
    });

    if (wlsPts1.x.length < 2) {
      if (!silent) alert(isEn ? 'At least 2 active anchor standard runs are required for calibration.' : '검량선 산출을 위해 최소 2개 이상의 유효한 앵커 표준물질 런이 필요합니다.');
      return;
    }

    const reg1 = calcWLS(wlsPts1.x, wlsPts1.y, wlsPts1.sd);
    const reg2 = isDual ? calcWLS(wlsPts2.x, wlsPts2.y, wlsPts2.sd) : null;

    let rf1 = null, rf2 = null;
    if (hasArea) {
      const rfList1 = [], rfList2 = [];
      rawRows.forEach(r => {
        if (!r.use || r.isBlank || !r.weight || r.weight <= 0) return;
        const anc = anchors.find(a => isMatchingStandard(r.id, a.name));
        if (anc) {
          if (anc.wt1 > 0 && r.area1 > 0) rfList1.push(r.area1 / (r.weight * (anc.wt1 / 100)));
          if (isDual && anc.wt2 > 0 && r.area2 > 0) rfList2.push(r.area2 / (r.weight * (anc.wt2 / 100)));
        }
      });
      if (rfList1.length) rf1 = meanOf(rfList1);
      if (rfList2.length) rf2 = meanOf(rfList2);
    }

    sequenceExportData = rawRows.map(r => {
      const cal1 = !isNaN(r.pre1) ? (reg1.slope * r.pre1 + reg1.intercept) : null;
      const propSd1 = cal1 !== null ? computeCombinedUncertainty(r.sd1 || 0.03, reg1.slope, reg1.seSlope, reg1.seIntercept, r.pre1) : null;

      const cal2 = (isDual && reg2 && !isNaN(r.pre2)) ? (reg2.slope * r.pre2 + reg2.intercept) : null;
      const propSd2 = cal2 !== null ? computeCombinedUncertainty(r.sd2 || 0.04, reg2.slope, reg2.seSlope, reg2.seIntercept, r.pre2) : null;

      const wt1 = (hasArea && rf1 && !r.isBlank) ? computeElementalContent(r.area1, r.weight, rf1) : null;
      const wt2 = (isDual && hasArea && rf2 && !r.isBlank) ? computeElementalContent(r.area2, r.weight, rf2) : null;
      const atomicCN = (currentMode === 'CN' && wt1 && wt2) ? computeAtomicCNRatio(wt1, wt2) : null;

      const rawSdFlag = (r.flag1 || r.flag2) ? 'WARN_RAW_SD' : 'OK';

      return {
        runNumber: r.runNumber,
        status: r.use ? (r.isBlank ? 'Blank' : 'Active') : 'Excluded',
        rawSdFlag,
        id: r.id,
        weight: r.weight,
        area1: r.area1, raw1: r.raw1, sd1: r.sd1, flag1: r.flag1,
        area2: r.area2, raw2: r.raw2, sd2: r.sd2, flag2: r.flag2,
        cal1, propSd1,
        cal2, propSd2,
        wt1, wt2, atomicCN
      };
    });
    window.sequenceExportData = sequenceExportData;

    renderRegressionCards(preset, reg1, reg2);
    renderResultTables(preset, sequenceExportData);
    renderQcBanner(preset, qcStd, sequenceExportData, rawSdExceedCount, oScale, noisyAnchorRows, wlsPts1.x.length);

    if (typeof drawPlot === 'function') {
      drawPlot('plot-1', `${preset.elements[0].label} Calibration Fit`, wlsPts1, reg1, `Raw ${preset.elements[0].label} (‰)`, `Certified (${getElementUnit(0)})`);
      const p2Box = document.getElementById('plot-2-box');
      if (isDual && reg2) {
        p2Box?.classList.remove('hidden');
        drawPlot('plot-2', `${preset.elements[1].label} Calibration Fit`, wlsPts2, reg2, `Raw ${preset.elements[1].label} (‰)`, `Certified (${getElementUnit(1)})`);
      } else {
        p2Box?.classList.add('hidden');
      }
    }

    const renderDiagBox = (boxId, divId, diag, label) => {
      const box = document.getElementById(boxId);
      if (!box) return;
      if (!diag) {
        box.classList.add('hidden');
        return;
      }
      box.classList.remove('hidden');
      if (diag.type === 'linearity' && typeof drawLinearityPlot === 'function') {
        drawLinearityPlot(divId, diag.areaArr, diag.valArr, diag.name, diag.slope, diag.meanArea, label, diag.isManual);
      } else if (diag.type === 'drift' && typeof drawDriftPlot === 'function') {
        drawDriftPlot(divId, diag.seqArr, diag.valArr, diag.name, diag.mode, diag.slope, diag.anchorRuns, diag.maxRun, label);
      }
    };

    renderDiagBox('plot-drift-box-1', 'plot-drift-1', (driftMode !== 'none' || !linDiag1) ? driftDiag1 : linDiag1, preset.elements[0].label);
    renderDiagBox('plot-drift-box-2', 'plot-drift-2', (driftMode !== 'none' || !linDiag2) ? driftDiag2 : linDiag2, preset.elements[1]?.label || '');

  } catch (err) {
    console.error('Calibration error:', err);
    if (!silent) alert(currentLang === 'en' ? `Calibration error: ${err.message}` : `검량 연산 중 오류가 발생했습니다: ${err.message}`);
  }
}

// 7. 회귀 통계 카드 렌더링
function renderRegressionCards(preset, reg1, reg2) {
  const container = document.getElementById('param-cards-container');
  if (!container) return;

  const makeCard = (el, reg, idx) => {
    const unit = getElementUnit(idx);
    const mswdColor = reg.mswd <= 2.5 ? 'bg-emerald-100 text-emerald-900' : 'bg-amber-100 text-amber-900';
    return `
      <div class="bg-white border border-[#d1cfc7] p-4 space-y-2.5 shadow-xs font-mono text-xs">
        <div class="flex justify-between items-center border-b border-stone-200 pb-1.5">
          <span class="font-bold text-stone-900">${el.label} Model Stats</span>
          <span class="text-[10px] text-stone-400">${unit}</span>
        </div>
        <div class="space-y-1 text-[11px]">
          <div class="flex justify-between"><span class="text-stone-500">Slope (a)</span><span class="font-bold">${reg.slope.toFixed(6)}</span></div>
          <div class="flex justify-between"><span class="text-stone-500">Intercept (b)</span><span class="font-bold">${reg.intercept.toFixed(6)}</span></div>
          <div class="flex justify-between"><span class="text-stone-500">Slope SE</span><span>± ${reg.seSlope.toFixed(6)}</span></div>
          <div class="flex justify-between items-center"><span class="text-stone-500">MSWD</span><span class="px-1.5 py-0.2 rounded font-bold ${mswdColor}">${reg.mswd.toFixed(3)}</span></div>
          <div class="flex justify-between"><span class="text-stone-500">Weighted R²</span><span class="font-bold">${reg.r2.toFixed(5)}</span></div>
        </div>
      </div>
    `;
  };

  container.innerHTML = makeCard(preset.elements[0], reg1, 0) + (reg2 ? makeCard(preset.elements[1], reg2, 1) : '');
}

// 8. 결과 테이블 및 그룹 요약 렌더링 (한/영 완전 지원)
function renderResultTables(preset, rows) {
  const isEn = currentLang === 'en';
  const isDual = preset.elements.length === 2;
  const hasArea = isAreaActive();
  const u1 = getElementUnit(0);
  const u2 = isDual ? getElementUnit(1) : '';

  const resHead = document.getElementById('result-head');
  const resBody = document.getElementById('result-body');
  if (resHead && resBody) {
    resHead.innerHTML = `
      <tr>
        <th class="p-2.5">${isEn ? 'Sample ID' : '시료 ID'}</th>
        <th class="p-2.5 text-right">${isEn ? 'Calibrated' : '보정값'} ${preset.elements[0].label} (${u1})</th>
        <th class="p-2.5 text-right text-stone-500">± 1σ</th>
        ${isDual ? `<th class="p-2.5 text-right">${isEn ? 'Calibrated' : '보정값'} ${preset.elements[1].label} (${u2})</th><th class="p-2.5 text-right text-stone-500">± 1σ</th>` : ''}
        ${hasArea ? `<th class="p-2.5 text-right">%${preset.elements[0].element || 'X1'}</th>` : ''}
        ${isDual && hasArea ? `<th class="p-2.5 text-right">%${preset.elements[1].element || 'X2'}</th>` : ''}
      </tr>
    `;

    resBody.innerHTML = rows.map(r => {
      const dim = r.status === 'Excluded' ? 'opacity-40 line-through' : '';
      const badge1 = r.flag1 ? `<span class="ml-1 px-1 bg-rose-100 text-rose-800 text-[9px] font-mono">▲ Raw ${r.sd1}</span>` : '';
      const badge2 = r.flag2 ? `<span class="ml-1 px-1 bg-rose-100 text-rose-800 text-[9px] font-mono">▲ Raw ${r.sd2}</span>` : '';
      return `
        <tr class="hover:bg-stone-50 ${dim}">
          <td class="p-2.5 font-semibold">${r.id}</td>
          <td class="p-2.5 text-right font-mono font-bold">${r.cal1 !== null ? r.cal1.toFixed(3) : '-'}</td>
          <td class="p-2.5 text-right font-mono ${r.flag1 ? 'text-rose-700 font-bold' : 'text-stone-500'}">${r.propSd1 !== null ? '±' + r.propSd1.toFixed(3) : '-'}${badge1}</td>
          ${isDual ? `
            <td class="p-2.5 text-right font-mono font-bold">${r.cal2 !== null ? r.cal2.toFixed(3) : '-'}</td>
            <td class="p-2.5 text-right font-mono ${r.flag2 ? 'text-rose-700 font-bold' : 'text-stone-500'}">${r.propSd2 !== null ? '±' + r.propSd2.toFixed(3) : '-'}${badge2}</td>
          ` : ''}
          ${hasArea ? `<td class="p-2.5 text-right font-mono">${r.wt1 !== null ? r.wt1.toFixed(2) : '-'}</td>` : ''}
          ${isDual && hasArea ? `<td class="p-2.5 text-right font-mono">${r.wt2 !== null ? r.wt2.toFixed(2) : '-'}</td>` : ''}
        </tr>
      `;
    }).join('');
  }

  const groups = [];
  rows.filter(r => r.status === 'Active').forEach(r => {
    const cleanId = r.id.replace(/^\d+\s*[:.)\-]\s*/, '');
    const base = extractBaseId(cleanId);
    const last = groups[groups.length - 1];
    if (last && last.baseId === base) last.items.push(r);
    else groups.push({ baseId: base, items: [r] });
  });

  const calcMeanSd = (arr) => {
    const valid = arr.filter(v => v !== null && !isNaN(v));
    if (!valid.length) return { mean: null, sd: null };
    const mean = valid.reduce((a, b) => a + b, 0) / valid.length;
    const sd = valid.length > 1 ? Math.sqrt(valid.reduce((s, v) => s + Math.pow(v - mean, 2), 0) / (valid.length - 1)) : 0;
    return { mean, sd };
  };

  groupedSummaryData = groups.map(g => {
    const s1 = calcMeanSd(g.items.map(i => i.cal1));
    const s2 = isDual ? calcMeanSd(g.items.map(i => i.cal2)) : { mean: null, sd: null };
    const sw = calcMeanSd(g.items.map(i => i.weight));
    const sw1 = calcMeanSd(g.items.map(i => i.wt1));
    const sw2 = calcMeanSd(g.items.map(i => i.wt2));
    const scn = calcMeanSd(g.items.map(i => i.atomicCN));
    return {
      baseId: g.baseId,
      n: g.items.length,
      meanWeight: sw.mean,
      mean1: s1.mean, sd1: s1.sd,
      mean2: s2.mean, sd2: s2.sd,
      meanWt1: sw1.mean, meanWt2: sw2.mean, meanAtomicCN: scn.mean
    };
  });
  window.groupedSummaryData = groupedSummaryData;

  const grpHead = document.getElementById('grouped-head');
  const grpBody = document.getElementById('grouped-body');
  if (grpHead && grpBody) {
    grpHead.innerHTML = `
      <tr>
        <th class="p-2.5">${isEn ? 'Group ID' : '그룹 ID'}</th>
        <th class="p-2.5 text-right">n</th>
        <th class="p-2.5 text-right">Mean ${preset.elements[0].label} (${u1})</th>
        <th class="p-2.5 text-right text-stone-500">Rep 1σ</th>
        ${isDual ? `<th class="p-2.5 text-right">Mean ${preset.elements[1].label} (${u2})</th><th class="p-2.5 text-right text-stone-500">Rep 1σ</th>` : ''}
      </tr>
    `;
    grpBody.innerHTML = groupedSummaryData.map(g => `
      <tr class="hover:bg-stone-50">
        <td class="p-2.5 font-semibold">${g.baseId}</td>
        <td class="p-2.5 text-right font-mono">${g.n}</td>
        <td class="p-2.5 text-right font-mono font-bold">${g.mean1 !== null ? g.mean1.toFixed(3) : '-'}</td>
        <td class="p-2.5 text-right font-mono text-stone-500">${g.sd1 !== null ? '±' + g.sd1.toFixed(3) : '-'}</td>
        ${isDual ? `
          <td class="p-2.5 text-right font-mono font-bold">${g.mean2 !== null ? g.mean2.toFixed(3) : '-'}</td>
          <td class="p-2.5 text-right font-mono text-stone-500">${g.sd2 !== null ? '±' + g.sd2.toFixed(3) : '-'}</td>
        ` : ''}
      </tr>
    `).join('');
  }
}

// 9. QC 배너 및 앵커 정밀도 경고 렌더링 (한/영 완전 지원)
function renderQcBanner(preset, qcStd, rows, rawSdExceedCount, oScale, noisyAnchorRows, totalActiveAnchors) {
  const banner = document.getElementById('qc-summary-banner');
  if (!banner) return;
  banner.classList.remove('hidden');

  const isEn = currentLang === 'en';
  const isDual = preset.elements.length === 2;
  const qcRuns = qcStd ? rows.filter(r => r.status === 'Active' && isMatchingStandard(r.id, qcStd.name)) : [];

  let anchorAlertHtml = '';
  if (noisyAnchorRows && noisyAnchorRows.length > 0) {
    const canAutoExclude = totalActiveAnchors - noisyAnchorRows.length >= 2;
    anchorAlertHtml = `
      <div class="p-3 bg-rose-50 border border-rose-300 text-rose-900 font-mono text-xs flex flex-wrap justify-between items-center gap-2">
        <div>
          <strong>⚠️ ${isEn ? 'Anchor Precision Exceeded' : '앵커 표준물질 정밀도 초과'} (${noisyAnchorRows.map(r => r.id).join(', ')}):</strong>
          ${isEn ? 'Active calibration anchor run(s) exceeded the Raw 1σ SD threshold.' : '검량선 회귀에 사용된 앵커 런의 Raw 1σ SD가 허용 기준을 초과했습니다.'}
        </div>
        ${canAutoExclude ? `<button id="btn-auto-exclude-noisy-anchors" type="button" class="px-2.5 py-1 bg-rose-800 hover:bg-rose-900 text-white font-semibold cursor-pointer">${isEn ? 'Auto-Exclude & Recalculate' : '불안정 앵커 자동 제외 후 재계산'}</button>` : ''}
      </div>
    `;
  }

  if (!qcStd || qcRuns.length === 0) {
    banner.className = 'p-4 border border-stone-300 bg-stone-50 space-y-2 text-xs font-mono';
    banner.innerHTML = `${anchorAlertHtml}<div>${isEn ? `No active QC standard (${qcStd?.name || 'N/A'}) runs found in sequence.` : `QC 표준물질(${qcStd?.name || 'N/A'}) 런이 시퀀스에 포함되지 않았습니다.`}</div>`;
    lastQcSummaryReport = null;
    window.lastQcSummaryReport = null;
    bindAnchorAutoExclude(noisyAnchorRows);
    return;
  }

  const calcStats = (arr) => {
    const m = arr.reduce((a, b) => a + b, 0) / arr.length;
    const s = arr.length > 1 ? Math.sqrt(arr.reduce((sum, v) => sum + Math.pow(v - m, 2), 0) / (arr.length - 1)) : 0;
    return { mean: m, sd: s };
  };

  const st1 = calcStats(qcRuns.map(r => r.cal1));
  const bias1 = st1.mean - qcStd.v1;
  const th1 = getElementThreshold(preset.elements[0].label);

  let st2 = null, bias2 = null, true2 = null, th2 = null;
  if (isDual) {
    st2 = calcStats(qcRuns.map(r => r.cal2));
    true2 = (currentMode === 'CO' && oScale === 'VSMOW') ? vpdbToVsmow(qcStd.v2) : qcStd.v2;
    bias2 = st2.mean - true2;
    th2 = getElementThreshold(preset.elements[1].label);
  }

  const pass1 = Math.abs(bias1) <= th1.bias && st1.sd <= th1.sd;
  const pass2 = !isDual || (Math.abs(bias2) <= th2.bias && st2.sd <= th2.sd);
  const overallPass = pass1 && pass2;

  lastQcSummaryReport = {
    qcName: qcStd.name,
    count: qcRuns.length,
    status: overallPass ? 'PASS' : 'WARN',
    true1: qcStd.v1,
    mean1: st1.mean,
    bias1,
    sdQc1: st1.sd,
    true2: isDual ? true2 : null,
    mean2: isDual ? st2.mean : null,
    bias2: isDual ? bias2 : null,
    sdQc2: isDual ? st2.sd : null
  };
  window.lastQcSummaryReport = lastQcSummaryReport;

  const badgeText = overallPass
    ? (isEn ? '● QC PASS · Meets Publication Criteria' : '● QC PASS · 학술 보고 기준 만족')
    : (isEn ? '● QC WARN · Deviation Exceeds Tolerance' : '● QC WARN · 허용 편차 초과 주의');
  const sdBadgeText = isEn
    ? `▲ ${rawSdExceedCount} run(s) exceed Raw 1σ SD`
    : `▲ ${rawSdExceedCount} 개 런 원시 1σ SD 초과`;
  const evalText = isEn
    ? `Evaluated: ${qcRuns.length} active replicates [${qcStd.name}]`
    : `평가 대상: ${qcRuns.length} 회 유효 반복측정 [${qcStd.name}]`;

  banner.className = `p-4 border ${overallPass ? 'border-emerald-400 bg-emerald-50/40' : 'border-amber-400 bg-amber-50/40'} space-y-3 text-xs`;
  banner.innerHTML = `
    ${anchorAlertHtml}
    <div class="flex flex-wrap justify-between items-center gap-2 font-mono">
      <div class="flex items-center space-x-2">
        <span class="px-2 py-0.5 font-bold text-white ${overallPass ? 'bg-emerald-700' : 'bg-amber-700'}">
          ${badgeText}
        </span>
        ${rawSdExceedCount > 0 ? `<span class="px-2 py-0.5 bg-rose-100 border border-rose-300 text-rose-800 font-bold">${sdBadgeText}</span>` : ''}
      </div>
      <span class="text-stone-600">${evalText}</span>
    </div>
    <div class="grid ${isDual ? 'grid-cols-1 md:grid-cols-2' : 'grid-cols-1'} gap-3 font-mono">
      <div class="bg-white border border-stone-200 p-3 space-y-1">
        <div class="flex justify-between text-[11px]"><span class="font-bold">${preset.elements[0].label} ${isEn ? 'Accuracy & Precision' : '정밀도 및 정확도'}</span><span class="text-stone-400">${isEn ? 'Tolerance' : '허용기준'}: ±${th1.bias.toFixed(2)}‰</span></div>
        <div class="flex justify-between pt-1">
          <span>${isEn ? 'Mean' : '평균 보정값'}: <strong>${st1.mean.toFixed(3)} ${getElementUnit(0)}</strong></span>
          <span>${isEn ? 'Bias' : '정확도 편차'}: <strong class="${Math.abs(bias1) <= th1.bias ? 'text-emerald-700' : 'text-rose-700'}">${bias1 >= 0 ? '+' : ''}${bias1.toFixed(3)}‰</strong></span>
          <span>${isEn ? 'Rep 1σ' : '반복 정밀도'}: <strong>±${st1.sd.toFixed(3)}‰</strong></span>
        </div>
      </div>
      ${isDual ? `
      <div class="bg-white border border-stone-200 p-3 space-y-1">
        <div class="flex justify-between text-[11px]"><span class="font-bold">${preset.elements[1].label} ${isEn ? 'Accuracy & Precision' : '정밀도 및 정확도'}</span><span class="text-stone-400">${isEn ? 'Tolerance' : '허용기준'}: ±${th2.bias.toFixed(2)}‰</span></div>
        <div class="flex justify-between pt-1">
          <span>${isEn ? 'Mean' : '평균 보정값'}: <strong>${st2.mean.toFixed(3)} ${getElementUnit(1)}</strong></span>
          <span>${isEn ? 'Bias' : '정확도 편차'}: <strong class="${Math.abs(bias2) <= th2.bias ? 'text-emerald-700' : 'text-rose-700'}">${bias2 >= 0 ? '+' : ''}${bias2.toFixed(3)}‰</strong></span>
          <span>${isEn ? 'Rep 1σ' : '반복 정밀도'}: <strong>±${st2.sd.toFixed(3)}‰</strong></span>
        </div>
      </div>` : ''}
    </div>
  `;
  bindAnchorAutoExclude(noisyAnchorRows);
}

function bindAnchorAutoExclude(noisyAnchorRows) {
  const btn = document.getElementById('btn-auto-exclude-noisy-anchors');
  if (!btn || !noisyAnchorRows) return;
  btn.addEventListener('click', () => {
    const trs = document.querySelectorAll('#grid-body tr');
    noisyAnchorRows.forEach(r => {
      const chk = trs[r.rowIdx]?.querySelector('input[type="checkbox"]');
      if (chk && chk.checked) {
        chk.checked = false;
        chk.dispatchEvent(new Event('change', { bubbles: true }));
      }
    });
    runCalibration();
  });
}

// 10. 그리드 초기화·삭제·데모·컨텍스트 메뉴
function clearGrid() {
  const tbody = document.getElementById('grid-body');
  if (!tbody) return;
  tbody.querySelectorAll('input[type="text"]').forEach(inp => {
    inp.value = '';
    inp.classList.remove('bg-rose-100');
  });
  tbody.querySelectorAll('input[type="checkbox"]').forEach(chk => chk.checked = true);
  if (typeof window.sequenceAuditNotes !== 'undefined') window.sequenceAuditNotes = {};
  document.querySelectorAll('.audit-note-badge').forEach(b => b.remove());
}

function deleteSelectedRows() {
  const tbody = document.getElementById('grid-body');
  if (!tbody) return;
  const selected = tbody.querySelectorAll('tr.selected-row, tr.bg-sky-50');
  if (selected.length > 0) selected.forEach(tr => tr.remove());
  else {
    Array.from(tbody.children).forEach(tr => {
      if (Array.from(tr.querySelectorAll('input[type="text"]')).every(inp => inp.value.trim() === '')) tr.remove();
    });
  }
  updateRowNumbers();
  document.getElementById('grid-context-menu')?.classList.add('hidden');
}

function loadDemoData() {
  clearGrid();
  const preset = PRESETS[currentMode];
  if (!preset) return;
  const dataKey = (isAreaActive() && preset.demoArea) ? 'demoArea' : 'demo';
  const demoData = preset[dataKey] || preset.demo;
  const tbody = document.getElementById('grid-body');
  if (!tbody) return;

  if (tbody.children.length < demoData.length) addGridRows(demoData.length - tbody.children.length + 5);

  demoData.forEach((rowData, i) => {
    const inputs = tbody.children[i]?.querySelectorAll('input[type="text"]');
    if (!inputs) return;
    rowData.forEach((val, j) => {
      if (inputs[j]) {
        inputs[j].value = val;
        inputs[j].dispatchEvent(new Event('input', { bubbles: true }));
      }
    });
  });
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
    if (!e.target.closest('#grid-context-menu')) ctxMenu.classList.add('hidden');
  });

  document.getElementById('ctx-del-rows')?.addEventListener('click', deleteSelectedRows);
  document.getElementById('ctx-clear-values')?.addEventListener('click', () => {
    document.querySelectorAll('#grid-body tr.selected-row input[type="text"]').forEach(inp => inp.value = '');
    ctxMenu.classList.add('hidden');
  });
  document.getElementById('ctx-insert-below')?.addEventListener('click', () => {
    const selected = document.querySelector('#grid-body tr.selected-row');
    if (selected) {
      const clone = selected.cloneNode(true);
      clone.classList.remove('bg-sky-50', 'selected-row');
      clone.querySelectorAll('input[type="text"]').forEach(inp => inp.value = '');
      clone.querySelectorAll('input[type="checkbox"]').forEach(chk => chk.checked = true);
      selected.insertAdjacentElement('afterend', clone);
      updateRowNumbers();
    }
    ctxMenu.classList.add('hidden');
  });
  document.getElementById('ctx-toggle-exclude')?.addEventListener('click', () => {
    const chk = document.querySelector('#grid-body tr.selected-row input[type="checkbox"]');
    if (chk) {
      chk.checked = !chk.checked;
      chk.dispatchEvent(new Event('change', { bubbles: true }));
    }
    ctxMenu.classList.add('hidden');
  });
}

window.addEventListener('DOMContentLoaded', () => {
  document.getElementById('isotope-preset')?.addEventListener('change', (e) => {
    currentMode = e.target.value;
    updateUIForSystem();
  });
  document.getElementById('area-mode')?.addEventListener('change', (e) => {
    areaMode = e.target.value;
    updateUIForSystem();
  });
  document.getElementById('lin-calc-mode')?.addEventListener('change', (e) => {
    document.getElementById('manual-k-inputs')?.classList.toggle('hidden', e.target.value === 'auto');
  });
  document.getElementById('oxygen-scale-select')?.addEventListener('change', () => runCalibration());
  document.getElementById('drift-mode')?.addEventListener('change', () => {
    if (sequenceExportData && sequenceExportData.length > 0) runCalibration(true);
  });
  document.getElementById('drift-anchor-select')?.addEventListener('change', () => {
    if (sequenceExportData && sequenceExportData.length > 0) runCalibration(true);
  });
  document.getElementById('btn-add-anchor')?.addEventListener('click', addExtraAnchorCard);
  document.getElementById('btn-add-row')?.addEventListener('click', () => addGridRows(30));
  document.getElementById('btn-clear')?.addEventListener('click', clearGrid);
  document.getElementById('btn-delete-selected')?.addEventListener('click', deleteSelectedRows);
  document.getElementById('btn-demo')?.addEventListener('click', () => { loadDemoData(); runCalibration(); });
  document.getElementById('btn-calc')?.addEventListener('click', () => runCalibration());

  document.getElementById('btn-save-preset')?.addEventListener('click', saveCurrentUserPreset);
  document.getElementById('btn-load-preset')?.addEventListener('click', applySelectedUserPreset);
  document.getElementById('btn-delete-preset')?.addEventListener('click', deleteSelectedUserPreset);

  document.getElementById('tab-btn-sequence')?.addEventListener('click', () => {
    document.getElementById('tab-content-sequence')?.classList.remove('hidden');
    document.getElementById('tab-content-grouped')?.classList.add('hidden');
  });
  document.getElementById('tab-btn-grouped')?.addEventListener('click', () => {
    document.getElementById('tab-content-grouped')?.classList.remove('hidden');
    document.getElementById('tab-content-sequence')?.classList.add('hidden');
  });

  document.getElementById('btn-toggle-more')?.addEventListener('click', (e) => {
    e.stopPropagation();
    document.getElementById('more-menu-dropdown')?.classList.toggle('hidden');
  });
  document.addEventListener('click', () => document.getElementById('more-menu-dropdown')?.classList.add('hidden'));

  document.getElementById('btn-open-about')?.addEventListener('click', () => document.getElementById('about-modal')?.classList.remove('hidden'));
  document.getElementById('btn-close-about')?.addEventListener('click', () => document.getElementById('about-modal')?.classList.add('hidden'));
  document.getElementById('btn-modal-close-bottom')?.addEventListener('click', () => document.getElementById('about-modal')?.classList.add('hidden'));

  document.getElementById('btn-open-changelog')?.addEventListener('click', () => document.getElementById('changelog-modal')?.classList.remove('hidden'));
  document.getElementById('btn-close-changelog')?.addEventListener('click', () => document.getElementById('changelog-modal')?.classList.add('hidden'));
  document.getElementById('btn-changelog-close-bottom')?.addEventListener('click', () => document.getElementById('changelog-modal')?.classList.add('hidden'));

  document.getElementById('lang-ko')?.addEventListener('click', () => setLang('ko', true));
  document.getElementById('lang-en')?.addEventListener('click', () => setLang('en', true));

  setupContextMenu();
  setupQtegraSmartPaste();
  refreshUserPresetsDropdown();
  setLang(currentLang, false);
  updateUIForSystem();
  loadDemoData();
  runCalibration(true);
});
