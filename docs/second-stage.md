# How often does the first specialist match?

December 11, 2026 · [Decision rules](../bench/rerank-protocol.md) · [All counts and intervals](second-stage.json) · [Previous study](routing-study.md)

**The 95% all-request target remains open.** On the same 3,461 public [SkillRet](https://huggingface.co/datasets/ThakiCloud/SKILLRET/tree/6583d7d2ed07644d0fb8938ed8178f3a7dc42a12) confirmation requests, the new first choice matched a labeled skill 2,835 times (81.91%). The original hybrid had 2,726 hits (78.76%). Moving to 95% requires 3,288 hits, another 453 net corrections.

| Question | Previous hybrid | Second stage |
| --- | ---: | ---: |
| First choice matched any labeled skill | 78.76% | **81.91%** |
| At least one in the top three | 88.90% | 90.23% |
| At least one in the top ten | 94.08% | 95.17% |
| All labeled skills in the top ten | 73.79% | 77.17% |
| Average fraction of labels recovered in ten | 84.59% | 86.89% |
| nDCG@10 | 0.7850 | 0.8135 |

The new model fixed 196 first choices and broke 87 that previously matched. The paired improvement was 3.15 percentage points (95% interval +2.14 to +4.18). First-choice accuracy was 76.15% on 1,711 single-target requests and 87.54% on 1,750 multiple-target requests. The overall interval was 80.42–83.29%. All intervals use 2,000 bootstrap samples of the 2,604 original connected groups. These estimates cover variation in this public benchmark only.

## When should the router defer?

A separate rule looks at how far the top score is above three competitors. The development folds suggested that a large gap could identify reliable suggestions. The cutoff was fixed before evaluating the new model on the confirmation set.

| Decision | Cases | Correct first choice | Accuracy |
| --- | ---: | ---: | ---: |
| Clear enough to suggest automatically | 2,024 (58.48%) | 1,982 | **97.92%** |
| Defer specialist choice | 1,437 (41.52%) | 853 | 59.36% |
| Every request, using the highest score regardless | 3,461 | 2,835 | **81.91%** |

The confidence interval for the clear subset was 97.24–98.56%. There were still 42 incorrect suggestions in that group. If deferrals count as misses, automatic correct suggestions covered **57.27% of all requests**. No benefit from human review has been assumed.

## What changed

1. Keep the local 109M INT8 encoder and BM25. Retrieve 24 candidates from all 6,006 cards using the previous 90/10 score. Reranking cannot recover a missing candidate. In 119 cases there was no labeled skill in those 24. Even a perfect second stage would top out at 96.56% with this shortlist.
2. Compare the brief with both the card and the first 26,000 characters of the skill body. Use 71 numeric features, including word rarity, repeated terms, ordered word pairs, field length and interactions with semantic and lexical scores. The model uses no document or query identifiers as predictive features. Skill text is processed as data, never run as code.
3. Fit a linear pairwise logistic model from relevant and irrelevant candidates for the same development query. The shipped model is a small coefficient vector. Inference needs no new library, network connection, GPU or provider call.
4. Distinguish clear matches using the best score minus 60% of the second, 20% of the third and 20% of the fourth. A margin of 3 or more passes. Fewer than four candidates cannot pass this rule.

## What was tried

Only the 931 development queries were used for tuning. Diagnostic trials explored body and description word pairs, TF-IDF, embedding centering, 22M/109M blending and different margins. The learned comparisons used five folds grouped by shared target skill. Selection scores are exploratory.

| Development approach | First-choice accuracy |
| --- | ---: |
| Original hybrid | 82.17% |
| Pairwise fit, cards only, C=0.3 | 83.67% |
| Pairwise fit, cards and bodies, C=0.3 | 83.89% |
| LambdaRank trees, 145 rounds | 83.89% |
| Tree and linear score blend | 84.53% |
| Pairwise fit with card and body interactions, C=0.3 | **84.85%** |

No candidate reached 95% across development queries. The earlier study had already reported aggregate results on the confirmation split. This is a follow-up comparison on a known benchmark. A clean transfer claim requires new tasks with independently identified, acceptable specialists. Synthetic queries may leave reasonable alternatives unlabeled.

## Research that affected the decision

- [Analysis of fusion functions](https://arxiv.org/abs/2210.11934) motivated checking score combinations. The original hybrid provided a common first stage.
- [SkillRouter](https://arxiv.org/abs/2603.22455) and [SkillSight](https://arxiv.org/abs/2607.18785) informed the use of body text and rarity weighting. The local ablation showed only a small gain from raw body features alone.
- [RankNet and LambdaMART](https://www.microsoft.com/en-us/research/publication/from-ranknet-to-lambdarank-to-lambdamart-an-overview/) motivated testing pairwise comparisons and boosted trees.
- [Selective classification](https://arxiv.org/abs/1705.08500) informed reporting precision alongside coverage. The margin here is empirical. It has no formal risk guarantee.
- [Query-conditioned skill compatibility](https://arxiv.org/abs/2606.03565) highlights why finding one skill differs from assembling a useful team.
- The larger [SkillRet reranker](https://huggingface.co/ThakiCloud/SKILLRET-Reranker-0.6B) reports 95.10% Recall@15 with an 8B first stage. That result does not answer the first-choice question. We did not run those large models here.

## Local behavior and checks

For sufficiently detailed automatic requests, the local service reranks the full brief before attaching an inferred lead specialist. Explicit assignments, selected skills, named roles and technology matches retain precedence. The service adds provider, department, minimum text length, negation and keyword checks that the public retrieval experiment does not simulate. Shorter briefs keep the existing planner. A weak inferred match leaves the department lead in place and can show up to three specialist options. Choosing one gets a new signed preview. Nothing starts until confirmation.

On this machine the department checks remained 50/50 on developer-written prompts, with warm median 13 ms and p95 41 ms. Browser tests observed both the close-match and strong-match paths, including an alternate lead, a fresh confirmation token and no task submissions. These checks do not measure specialist accuracy on the installed catalog, paid provider performance or task completion.

## Reproduce

Generate the public matrices with the [first study](routing-study.md) through the two CPU encoding commands. Use the same work directory. Training used Python 3.11.9, NumPy 2.4.6 and scikit-learn 1.6.0. The first command writes features. Skip the fit command to replay the shipped coefficients.

```powershell
rtk proxy node bench/candidates.mjs
rtk proxy python -B bench/fit.py
rtk proxy node bench/replay.mjs
rtk proxy python -B bench/measure.py
rtk proxy node bench/office.mjs
rtk npm test
rtk npm run test:office
```

The main benchmark reads public inputs only. The office check uses local profile discovery with simulated providers. Generated matrices, skill text, task data and local model binaries are excluded from the project archive.
