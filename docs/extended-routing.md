# Routing follow-up · December 11, 2026

**The 95% first-choice target remains open.** Of 3,461 confirmation requests, 3,288 must have a labeled skill first to reach it. The strongest new experiment got 2,849, leaving a gap of 439. The current local model got 2,835.

[Decision rules](../bench/extended-protocol.md) · [Measured scores](extended-routing.json) · [Previous comparison](second-stage.md)

## What changed in the experiment

The original model reads the first 256 tokens for semantic similarity. Of the 4,392 public [SkillRet queries](https://huggingface.co/datasets/ThakiCloud/SKILLRET/tree/6583d7d2ed07644d0fb8938ed8178f3a7dc42a12), 2,251 exceed that limit. Lexical matching still uses the entire request.

[Field-Aware Agent Skill Retrieval](https://arxiv.org/abs/2608.02880) motivated scoring a name, description and body separately. [SkillRep](https://arxiv.org/abs/2610.32336) examines complementary representations of requests and documents. We tested the name, description, headings, opening prose, word rarity, a second encoder and the end of a request. We did not reuse reported scores from different corpus sizes or treat recall as first-choice accuracy.

The selection data contain 931 requests in 663 groups sharing no target skills with the confirmation set. Five grouped development folds compared paired and listwise fitting, field choices, outline vectors, ending vectors and score combinations. The selected combination scored 798/931 (85.71%) in development. It averages two paired logistic ranking models. One uses 71 features and one adds 22 lexical signals plus two 22M encoder similarities. The extra comparisons use the card against the full request subject to encoder truncation and against the final 650 characters of requests longer than 720 characters. Short requests use the same input twice.

## Results on all confirmation requests

| Measure | Current local ranker | Two-encoder experiment |
| --- | ---: | ---: |
| Correct first choice | 2,835 / 3,461 | 2,849 / 3,461 |
| First-choice accuracy | 81.91% | 82.32% |
| nDCG@10 | 0.8135 | 0.8186 |
| Single-target first hits | 1,303 / 1,711 | 1,312 / 1,711 |
| Multiple-target first hits | 1,532 / 1,750 | 1,537 / 1,750 |
| Clear-match coverage | 2,024 / 3,461 | 2,065 / 3,461 |
| First hits within the clear subset | 1,982 / 2,024 | 2,028 / 2,065 |

The experiment fixed 41 first choices and broke 27. The paired gain was 0.40 percentage points. The 95% interval ran from −0.06 to +0.88 points, using 2,000 resamples of complete groups with seed 731. The estimate includes zero. The current model remains active under the [decision rule](../bench/extended-protocol.md). The 98.21% accuracy within the new model's clear subset applies to only 59.66% of requests. Every request, including the uncertain ones, counts in the overall score.

This repeats a comparison on a public confirmation set whose earlier results were already known. The query labels identify the intended skills for generated requests. They do not judge all acceptable alternatives, local providers, or task completion. With only 24 candidates available, 119 requests have no labeled candidate in that shortlist. The other 493 misses in the experiment have a relevant candidate but rank a different skill first. Reaching 95% with this same shortlist would require getting 3,288 of the 3,342 recoverable cases right.

## Office behavior

A separate routing issue came from treating a framework mention as enough evidence for every specialty involving that framework. The office now looks for visualization intent before inferring a data visualization specialist. A direct manual selection still takes precedence. Pull-request reviews now route to Backend even when the brief omits the word “code”. The previous phrase matcher sent some of them to General.

The local preview API returned React Best Practices for a form with email validation and Backend for a pull-request review. No task was submitted. All 26 software tests passed. All four department browser journeys passed with simulated providers. The 50 department fixtures still matched their expected sets. They were used during development and measure department routing separately from the public retrieval experiment.

## Reproduce the frozen comparison

Use the [original study](routing-study.md) and [second stage](second-stage.md) commands to generate the public CPU vectors, candidate matrix and current rankings. Keep the same working directory. The comparison used Python 3.11, NumPy 2.4.6, SciPy 1.17.1, scikit-learn 1.6.0 and threadpoolctl. The first command creates the lexical features and additional CPU vectors. It does not make provider calls.

```powershell
rtk proxy node bench/extended.mjs --tail
rtk proxy python -B bench/extended.py
```

The comparison writes its aggregate report to `work/bench/comparison.json`. It leaves the active coefficients unchanged. The extra encoder is unnecessary to use the office.
