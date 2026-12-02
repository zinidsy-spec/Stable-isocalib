# IsoCalib

**A Zero-Server Web Platform for Stable Isotope Calibration, Sequence Drift Correction, Elemental Quantification, and Uncertainty Propagation**

[![DOI](https://zenodo.org/badge/DOI/10.5281/zenodo.24296623.svg)](https://doi.org/10.5281/zenodo.24296623)
[![License: GPL v3](https://img.shields.io/badge/License-GPLv3-blue.svg)](https://www.gnu.org/licenses/gpl-3.0)
[![Version](https://img.shields.io/badge/Version-v1.5.0-111827.svg)](https://zinidsy-spec.github.io/Stable-isocalib/)

* **Live Application:** https://zinidsy-spec.github.io/Stable-isocalib/
* **Bilingual SOP Manual:** https://zinidsy-spec.github.io/Stable-isocalib/manual.html
* **Source Repository:** https://github.com/zinidsy-spec/Stable-isocalib

---

## Overview

**IsoCalib** is an open-source, client-side data reduction and quality control (QC) platform engineered for stable isotope geochemistry laboratories operating **Kiel IV**, **GasBench II**, **EA-IRMS**, and **CRDS** systems. Built on a strict **Zero-Server** architecture, all calculations execute 100% locally within the user's browser memory—guaranteeing total privacy for unpublished analytical datasets while producing peer-review-grade statistical diagnostics.

---

## Key Features (v1.5.0)

1. **York–Ludwig Weighted Least Squares (WLS) & MSWD Diagnostics**
   - Supports 2-point and multi-point (3+ anchor standards) inverse-variance weighted regression ($w_i = 1/\sigma_i^2$) with reduced chi-squared ($\text{MSWD} = \chi^2/\nu$) fit evaluation.
   - Real-time oxygen scale switching between **VPDB** and **VSMOW**.

2. **JCGM GUM First-Order Gaussian Error Propagation**
   - Propagates run-level internal repeatability ($\sigma_{\text{raw}}$) alongside WLS regression slope and intercept standard errors ($\text{SE}_a, \text{SE}_b$) per **JCGM 100:2008 (GUM)**.

3. **EA-IRMS Blank Subtraction, Peak Area Linearity & `%C/%N` Quantification**
   - Sequential 4-stage preprocessing: capsule blank mass-balance subtraction (`BLANK`, `BLK`, `TIN`) $\rightarrow$ peak-area size linearity normalization (`Auto-Fit` or `Manual` slope in $\text{‰/Vs}$) $\rightarrow$ sequence drift correction (`Linear` or `Anchor Bracketing`) $\rightarrow$ WLS scale calibration.
   - Computes instrument Response Factors ($RF$) from certified standards to derive sample `%C`, `%N`, and molar `Atomic C/N` ratios.

4. **`.isocalib` Session Snapshots & Outlier Audit Trail (`session-audit.js`)**
   - Serializes instrument presets, anchor standards, preprocessing settings, sequence rows, outlier checkboxes (`Use ✓`), and clickable reason badges (`[Note]`) into portable `.isocalib` JSON project files.
   - Exports exclusion notes directly to the `Audit_Note` column in Excel reports.

5. **Water Isotope Hydrology Diagnostics (`water-hydrology.js`)**
   - Automatically calculates Deuterium excess ($d = \delta\text{D} - 8 \cdot \delta^{18}\text{O}$) and GUM combined standard uncertainties for `HO` dual water systems.
   - Plots unknown water samples against the **Global Meteoric Water Line** ($\text{GMWL}: \delta\text{D} = 8\delta^{18}\text{O} + 10$) alongside **Local Meteoric Water Line (LMWL)** OLS regression parameters (slope, intercept, $R^2$).

6. **Long-Term Laboratory QC Shewhart Control Chart (`qc-tracker.js`)**
   - Logs longitudinal in-house QC standard runs (`KDO`, `B2151`, `USGS45`, etc.) tagged by instrument/line (`MAT253-Kiel`, `MAT253-GasBench`, `DeltaQ-EA`, `CRDS-Water`) into persistent local storage.
   - Visualizes Shewhart control charts with certified reference lines, $\pm 2\sigma$ warning limits, $\pm 3\sigma$ action limits, and JSON backup/restore.

7. **Quality Protection Guards & Publication Exports**
   - Real-time `Raw SD Limit` highlighting (`▲ Raw SD`) and one-click `Anchor Auto-Exclude` protection.
   - Exports multi-sheet `.xlsx` workbooks (`Grouped_Summary`, `Sequence_Runs`, and `Figures_and_QC` with embedded high-resolution PNG plots) and vector `.svg` figures.

---

## Modular Architecture

```text
Stable-isocalib/
├── index.html            # Main editorial web interface & MathJax equation layout
├── manual.html           # Standalone printable bilingual (KO/EN) SOP manual
├── style.css             # Warm linen & crisp stone editorial stylesheet
├── presets.js            # 10 isotope system presets, QC thresholds & i18n dictionary
├── changelog.js          # Dedicated permanent version history (v1.0.0 – v1.5.0)
├── math-core.js          # WLS regression, MSWD, drift, linearity & GUM error engine
├── plot-export.js        # Plotly interactive figures & ExcelJS report generator
├── app-ui.js             # Interactive spreadsheet grid, clipboard & state controller
├── session-audit.js      # .isocalib session save/restore & outlier audit trail
├── qc-tracker.js         # Long-term Shewhart QC control chart dashboard
├── water-hydrology.js    # Water d-excess calculation & GMWL/LMWL diagnostics
├── CITATION.cff          # GitHub native academic citation metadata
└── LICENSE               # GNU General Public License v3.0 (GPL-3.0)
