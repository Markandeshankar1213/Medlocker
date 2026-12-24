# MedLocker Project 12 — Research Kit (Zero Extra Coding!)

Everything you need to run real, defensible, publication-ready experiments for **Project 12** is inside this folder.

## What's Inside
- `dataset/consultations.json` — **30 realistic consultations** (10 English, 10 Hindi, 10 Hinglish) with gold SOAP notes, tricky negations (`"bukhar nahi hai"`, `"denies chest pain"`, pseudo-negations), allergy risks, and Indian brand names (*Dolo 650, Combiflam, Allegra, Augmentin*).
- `evaluate_research.py` — Pure-Python automated pipeline:
  - Runs the **Ablation Study** (No Guard vs Bilingual NegEx Safety Guard)
  - Computes **Medical Term F1**, **Negation Preservation**, **Critical Safety Flips**, **Bootstrap 95% CI**, and **Wilcoxon signed-rank p-value**
  - Reads your exported `results/runs.csv` from MedLocker UI and generates **Markdown + CSV tables** (plus PNG figures if `matplotlib` is installed!)
- `prepare_noise_variants.py` — Generates `moderate_15db` and `heavy_5db` clinic noise `.wav` files from clean recordings.
- `templates/human_eval_template.csv` — Blind reviewer scoring sheet (1–5 Likert scale).
- `PAPER_TEMPLATE.md` — Complete IEEE/Springer-style draft paper outline.

## 4 Simple Steps (No Coding Required!)

1. **Run the built-in Ablation Study right now:**
   ```powershell
   python research/evaluate_research.py
   ```
   Generates `research/outputs/ablation_report.md` and `ablation_report.json`.

2. **Record audio from `dataset/consultations.json`:**
   - Read each script aloud in a quiet room (phone or laptop mic).
   - *(Optional noise test)* Run:
     ```powershell
     python research/prepare_noise_variants.py --input your_clean_wavs/ --outdir research/audio_noisy
     ```

3. **Run them inside MedLocker (`Ambient Scribe`):**
   - Upload/record in **Browser On-Device Mode** (`tiny` and `base`).
   - Click **`Run Cloud Comparison`** (Tab 2) to measure On-Device vs Cloud Baseline.
   - Rate the draft (`1–5 ⭐`) and click **`Log Benchmark`**.
   - In **Tab 3 (`Research Metrics`)**, click **`Export CSV`** and save it as `research/results/runs.csv`.

4. **Generate final Paper Tables & Graphs:**
   ```powershell
   python -m pip install -r research/requirements.txt   # optional for PNG graphs
   python research/evaluate_research.py --runs research/results/runs.csv
   ```
   Copy tables directly from `research/outputs/summary_table.md` and `ablation_report.md` into **`PAPER_TEMPLATE.md`**!
