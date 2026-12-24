# Privacy-Preserving Ambient Clinical Documentation for Multilingual Indian Healthcare: Evaluating Zero-Cloud Browser-Based Speech Understanding

**Author:** Umashanker Markande  
**System:** MedLocker (Hybrid On-Device + Cloud Baseline Platform)

---

## Abstract
Clinician documentation burden has driven adoption of ambient AI scribes, yet cloud-based pipelines expose sensitive patient audio and consultation text to breach, residency, and consent risks. We present **MedLocker**, an open-source digital health platform featuring a **zero-cloud, browser-executed ambient clinical scribe** paired with a **bilingual (English, Hindi, Hinglish) NegEx-style safety guard**, speaker attribution, and optional opt-in cloud baseline comparison. Using a controlled 30-consultation bilingual benchmark incorporating SOV Hindi negation patterns, pseudo-negations, allergy risks, and Indian brand-name medications, we evaluate documentation quality, negation safety errors, acoustic noise robustness, computational footprint, and clinician usability relative to a cloud baseline.

*(Insert final verified numbers from `research/outputs/ablation_report.md` and `research/outputs/summary_table.md` here after running recorded audio experiments.)*

## 1. Introduction
- Documentation burnout & rise of ambient AI scribes.
- Privacy, consent, and regulatory barriers for cloud audio transmission.
- Specific gap: Western English-only cloud scribes overlook **code-mixed Hindi/Hinglish consultations** and **zero-cloud on-device safety risks** (especially SOV negation flips like *"bukhar nahi hai"*).
- Research Question (Project 12): *Can fully on-device ambient documentation achieve clinical note quality statistically non-inferior to cloud baselines while guaranteeing zero patient audio or text leaves the local device?*

## 2. Related Work
- Cloud ambient scribes (commercial systems).
- On-device speech recognition (quantized Whisper via WebAssembly/ONNX).
- Clinical negation detection (NegEx / ConText) and extension to Hindi/Hinglish SOV clauses.
- Tamper-evident EHR platforms & low-literacy clinical communication.

## 3. System Architecture (MedLocker)
- **Browser On-Device Pipeline (Default — 0 bytes transmitted):**
  - Web Audio 16 kHz resampling → Quantized Whisper (`tiny` / `base`, cached offline) → Speaker Attribution (`Doctor`/`Patient`) → Bilingual NegEx Safety Guard → Structured SOAP Draft → Auto-Fill Prescription + Allergy Conflict Alert.
- **Optional Cloud Baseline (Opt-In Text-Only):**
  - Requires explicit consent; stateless transcript-only summarization for controlled benchmarking.
- **Inclusive Care Outputs:** Wallet-size QR Health Card, Walk-in Registration, Visual Dosage Icons (`Morning/Afternoon/Night`), Hindi/English Voice Read-Aloud.

## 4. Experimental Methodology
- **Dataset:** 30 scripted synthetic consultations (`research/dataset/consultations.json`: 10 EN, 10 HI Devanagari, 10 Hinglish) with gold-standard SOAP notes, negation labels, and Indian brand-name drugs (*Dolo 650, Combiflam, Allegra, Augmentin*).
- **Noise Robustness:** Clean vs Moderate (`15 dB SNR`) vs Heavy (`5 dB SNR`) generated with `research/prepare_noise_variants.py`.
- **Metrics:**
  - Medical Term Precision / Recall / F1
  - Negation Preservation % & Critical Safety Flips
  - Error Taxonomy (`Critical Safety` / `Major Clinical` / `Minor`)
  - Hardware Metrics (`RTF`, `Peak RAM`, `Model Size`, `Battery Drain`)
  - Privacy Audit (`Bytes Sent` via browser DevTools Network tab)
- **Statistical Test:** Paired Bootstrap 95% CI, Wilcoxon Signed-Rank Test (`p`-value), Non-Inferiority Margin `Δ = -0.05`.
- **Human Evaluation:** Blind 1–5 Likert ratings by 2–3 medical reviewers (`research/templates/human_eval_template.csv`).

## 5. Results
- **Table 1 — Ablation Study:** Copy from `research/outputs/ablation_report.md`.
- **Table 2 — On-Device vs Cloud Experimental Comparison:** Copy from `research/outputs/summary_table.md`.
- **Table 3 — Hardware & Privacy Audit:** Fill measured values from Laptop + Mobile DevTools.
- **Figures:** Include `research/outputs/fig_ablation_safety.png` + generated charts.

## 6. Discussion & Error Taxonomy
- Which elements degrade most under compression (e.g., Indian brand names, dosage numbers, SOV negation)?
- Clinical safety value of the Bilingual NegEx guard + Allergy Conflict Alert.

## 7. Threats to Validity & Limitations
- Synthetic scripted recordings vs unconstrained real hospital OPD audio.
- Sample size (`n = 30`) and speaker diversity.
- Browser memory limits preventing larger on-device LLMs on low-end phones.

## 8. Ethics & Privacy Statement
- Zero real patient recordings collected; all benchmark scripts are synthetic.
- On-device mode verified to transmit `0 bytes` of patient audio or consultation text.

## 9. Conclusion
- Summarize verified findings against the non-inferiority hypothesis and highlight real-world deployment readiness in low-resource multilingual clinics.
