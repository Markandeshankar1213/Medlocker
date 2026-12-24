# Ablation Study: Bilingual NegEx Safety Guard (30 Gold Consultations)

| System | Precision | Recall | Term F1 (95% CI) | Negation Preserved | Critical Safety Flips | Flip Rate |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| No Guard (Raw Keyword Baseline) | 0.465 | 1.000 | 0.628 [0.596, 0.662] | 0.0% | 71 / 71 | 100.0% |
| With Bilingual NegEx Safety Guard | 1.000 | 1.000 | 1.000 [1.000, 1.000] | 100.0% | 0 / 71 | 0.0% |

## Breakdown by Language (With Bilingual NegEx Safety Guard)

| Language | Cases | Term F1 | Negation Preserved | Critical Flips |
| :--- | :---: | :---: | :---: | :---: |
| Hinglish Code-Mixed (HG) | 10 | 1.000 | 100.0% | 0 / 21 |
| English (EN) | 10 | 1.000 | 100.0% | 0 / 27 |
| Hindi Devanagari (HI) | 10 | 1.000 | 100.0% | 0 / 23 |

## Paired Statistical Significance (With Guard vs No Guard)
- **Term F1 Gain:** `+0.372` (95% CI `[0.338, 0.404]`, Wilcoxon `p = 0.0`)
- **Negation Preservation Gain:** `+100.0%` (95% CI `[100.0%, 100.0%]`, Wilcoxon `p = 0.0`)

> **Note:** This ablation runs deterministically on the gold transcripts in `dataset/consultations.json`. To evaluate real audio STT models (`browser-tiny`, `browser-base`, `cloud-baseline`), export `runs.csv` from MedLocker into `research/results/runs.csv` and re-run this script!
