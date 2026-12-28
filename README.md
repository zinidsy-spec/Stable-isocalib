# IsoCalib (v1.6.0)

[![DOI](https://zenodo.org/badge/DOI/10.5281/zenodo.24296623.svg)](https://doi.org/10.5281/zenodo.24296623)
[![License: GPL v3](https://img.shields.io/badge/License-GPLv3-blue.svg)](https://www.gnu.org/licenses/gpl-3.0)

**IsoCalib** is an open-source, zero-server web platform for stable isotope data reduction, quality control (QC), and uncertainty propagation. Designed for isotope geochemistry laboratories operating **GasBench II, Kiel IV, EA-IRMS, and CRDS** systems, all calculations execute 100% locally in the browser to guarantee complete data privacy.

---

## Key Features (v1.6.0)

### 1. Calibration & Statistical Rigor
* **Multi-Point Weighted Least Squares (WLS):** Supports 2-point and multi-point (3+ anchors) scale calibration weighted by inverse variance ($w_i = 1/\sigma_i^2$), following York (1968) and Ludwig (2003).
* **Goodness-of-Fit (MSWD):** Evaluates reduced chi-squared ($\chi^2/\nu$) to objectively diagnose analytical scatter vs. unmodeled instrumental variance.
* **GUM Uncertainty Propagation:** Propagates sample internal repeatability ($1\sigma$ SD) with regression slope and intercept standard errors (JCGM 100:2008).
* **10 Isotope Systems:** Pre-configured for Carbonates ($\delta^{13}\text{C}, \delta^{18}\text{O}$ with VPDB/VSMOW toggle), Nitrates ($\delta^{15}\text{N}, \delta^{18}\text{O}$), Waters ($\delta\text{D}, \delta^{18}\text{O}$), EA-IRMS Organics ($\delta^{13}\text{C}, \delta^{15}\text{N}, \delta\text{D}$), and Sulfur ($\delta^{34}\text{S}$).

### 2. Drift Monitoring, Linearity & Elemental Quantification
* **Always-On Anchor Drift Monitoring:** Displays raw monitor-standard sequence trends (Figures 3 & 4) even when drift correction is set to `None (Off)`, alongside **Linear Regression** and **Anchor Bracketing (Piecewise)** correction modes.
* **EA-IRMS Pre-Processing:** Mass-balance capsule blank subtraction (`BLANK`/`BLK`), peak-area size linearity normalization (Auto-Fit OLS or Manual slope), and sample weight (mg)-based **elemental contents (%C, %N)** and **atomic C/N ratio** quantification.

### 3. Quality Control & Lab Workflow
* **Long-Term QC Control Chart (Shewhart):** Tracks cumulative QC standard performance across analytical sessions with dual-element switching ($\delta^{13}\text{C}, \delta^{18}\text{O}$) and instrument filtering (`KIEL+MAT253`, `DELTAQ+GB`, `EA-IRMS`).
* **Smart Paste & Outlier Control:** Supports direct Excel / Qtegra / Isodat clipboard pasting with automatic standard ID normalization, real-time Raw $1\sigma$ SD threshold flagging, and non-destructive outlier exclusion (`Use ✓`).
* **Publication-Ready Outputs:** Exports multi-sheet `.xlsx` reports (ExcelJS) and vector `.svg` plots (Plotly).
* **Bilingual UI & Diagnostics:** Full Korean/English dynamic interface (`KO`/`EN`), local user preset persistence, and a built-in runtime diagnostics panel (`diagnostics.js`).

---

## 주요 기능 요약 (Korean)

* **다점 가중최소자승(WLS) 검량 및 불확도 전파:** 2점 및 3점 이상 앵커 표준물질에 대한 WLS 회귀, 적합도 지수(MSWD), GUM 기반 합성 표준 불확도($\pm 1\sigma$)를 자동 산출합니다.
* **상시 드리프트 모니터링 및 보정:** 드리프트 보정을 적용하지 않은 상태(`None/Off`)에서도 Figure 3·4에서 모니터 앵커의 시퀀스 추이를 사전 점검할 수 있으며, 선형(Linear) 및 앵커 브래케팅(Piecewise) 보정을 지원합니다.
* **EA-IRMS 전처리 및 원소 함량 정량화:** 캡슐 블랭크 차감, 피크 면적 크기 선형성 보정(자동/수동), 시료 무게(mg) 기반 **원소 함량(%C, %N)** 및 **원자 C/N 비** 계산을 제공합니다.
* **장기 QC 관리도 및 로컬 보안:** 이중 원소($\delta^{13}\text{C}, \delta^{18}\text{O}$) 전환이 가능한 Shewhart 관리도를 내장하고 있으며, 외부 서버 전송 없는 100% 브라우저 로컬 연산으로 연구 데이터 보안을 보장합니다.

---

## Citation

If you use **IsoCalib** in your research, please cite the permanent Zenodo archive:

> Yang, Y.-S. (2026). *IsoCalib: A Zero-Server Web Platform for Stable Isotope Calibration, Sequence Drift Correction, and Uncertainty Propagation* (v1.6.0). Zenodo. https://doi.org/10.5281/zenodo.24296623

```bibtex
@software{yang_2026_isocalib,
  author       = {Yang, Yun-Seok},
  title        = {{IsoCalib: A Zero-Server Web Platform for Stable Isotope Calibration, Sequence Drift Correction, and Uncertainty Propagation}},
  month        = dec,
  year         = 2026,
  publisher    = {Zenodo},
  version      = {v1.6.0},
  doi          = {10.5281/zenodo.24296623},
  url          = {[https://doi.org/10.5281/zenodo.24296623](https://doi.org/10.5281/zenodo.24296623)}
}
