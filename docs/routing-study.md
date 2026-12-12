# Choosing a skill router for Agent Office

December 11, 2026 · [Protocol](../bench/protocol.md) · [Raw aggregate scores](routing-scores.json) · [Research notes](routing-papers.md) · [Screening ledger](screening.csv)

**Decision.** Use SkillRet Edge 109M with local INT8 inference and a small BM25 contribution. Across 3,461 held-out queries, the first suggestion matched a labeled skill 2,726 times. BM25 alone got 2,249. The hybrid led the ten tested configurations on the primary metric, nDCG@10. It still missed the first choice 735 times. Keep the editable team preview.

## What runs in the office

The old classifier stopped at the first department keyword match, then added ready built-in roles and recent custom roles from that section. This could route a mixed brief solely to Research and leave an installed specialist unused.

1. A hand-picked team bypasses ranking. An explicit department limits automatic selection. Exclude signed-out providers, missing skill revisions and raw imported CLI roles from automatic selection.
2. [The planner](../planner.js) separates up to twelve clauses, handles simple negation and identifies likely departments with English rules. Name matches and a selected matching skill get priority. It ranks local specialist names and descriptions, excluding the common instruction footer. The full skill instructions are attached only for the selected team.
3. For each clause, compute **0.90 × cosine similarity + 0.10 × BM25 / max(BM25)**. A zero lexical maximum contributes zero. The [encoder](../semantic.js) runs on CPU and caches role embeddings in memory. A missing or failed model, or three outstanding requests, gives the next preview BM25 only. GitHub Pages always uses the keyword path.
4. Exact names, technology matches, department rules and evidence thresholds constrain the ranking. Thresholds are heuristics. They are not calibrated probabilities. Reserve places for relevant departments before extra specialists, then prefer a peer from another ready provider. Six people maximum. A lone provider can cover several roles. The last member of a team reviews, including work missing from their own specialty.
5. The preview shows names, routing reasons, departments, planned calls, skills and providers. The server binds the proposed work and team to the confirmation token. No provider call occurs until Start task. A question always pauses execution. The plan approval setting remains under the user's control.

This solves skill selection and roster coverage. Choosing the highest-quality provider would require paired success, cost and latency measurements for actual provider outputs. We have no such comparison for these local accounts.

## Why test these alternatives

Screened **185 unique arXiv records**, selected **128** for individual notes across four areas. This included abstracts and relevant method and result passages, with closer checks on the benchmark, releases and principal papers. This was a targeted screen, not a full reading of every manuscript or a meta-analysis.

| Evidence | Design consequence |
| --- | --- |
| [LLMRouterBench](https://arxiv.org/abs/2601.07206) found that some complex model routers struggle against simple baselines. | Keep overlap and BM25 in a like-for-like test. Do not assume model size wins. |
| [SkillRet](https://arxiv.org/abs/2605.05726) supplies a skill-retrieval task with multiple targets per query. | Measure both first suggestion and recovery of the full target set. |
| [Compositional Skill Routing](https://arxiv.org/abs/2606.18051) studies decomposition and composition. | Check mixed deliverables separately from single-skill relevance. |
| [SkillSight](https://arxiv.org/abs/2607.18785) studies bias from generic content. | Strip the shared footer and keep a department fallback. Short generic local descriptions can still score highly on unrelated prompts. |
| [SkillRouter](https://arxiv.org/abs/2603.22455) reports important signal in the full skill body. | Treat this name-and-description experiment as limited. Body-aware reranking remains untested here. |
| [AgentSearchBench](https://arxiv.org/abs/2604.22436) distinguishes matching from agent behavior. | Separate retrieval scores, office tests and live execution evidence. |

## Public benchmark

Used the pinned [SkillRet release](https://huggingface.co/datasets/ThakiCloud/SKILLRET/tree/6583d7d2ed07644d0fb8938ed8178f3a7dc42a12), with 4,392 unique synthetic queries, 6,006 evaluation skills and 7,187 binary relevance labels. Each ranking considered the whole evaluation catalog. The original test data are public. This local split holds out queries from configuration selection only. It cannot establish that the underlying models have never encountered similar examples.

The [protocol](../bench/protocol.md) grouped queries that shared any labeled skill, including transitive links. Of 3,267 groups, 663 went to selection (931 queries) and 2,604 to confirmation (3,461 queries). No labeled target crossed the split. We fixed the choice before confirmation. Within 0.005 nDCG of the best selection score the smaller model would have won, then higher Hit@1. The winner cleared that margin.

| Candidate | Selection nDCG@10 | Confirmation nDCG@10 | Hit@1 | Recall@5 | Recall@10 | All@10 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Unique word overlap | .3470 | .3371 | 26.44% | 36.53% | 44.30% | 31.32% |
| BM25 | .6725 | .6536 | 64.98% | 66.30% | 72.49% | 59.84% |
| 22M cosine | .7519 | .7356 | 74.28% | 74.16% | 79.91% | 66.08% |
| 22M + 10% BM25 | .7774 | .7581 | 76.48% | 76.70% | 82.17% | 69.63% |
| 22M + 20% BM25 | .7804 | .7621 | 76.80% | 76.97% | 82.49% | 70.59% |
| 22M reciprocal ranks | .7499 | .7318 | 72.46% | 74.13% | 80.54% | 68.42% |
| 109M cosine | .7843 | .7725 | 77.38% | 78.09% | 83.81% | 72.46% |
| **109M + 10% BM25** | **.8070** | **.7850** | **78.76%** | **79.63%** | **84.59%** | 73.79% |
| 109M + 20% BM25 | .7991 | .7782 | 77.61% | 78.88% | 84.32% | **74.05%** |
| 109M reciprocal ranks | .7636 | .7439 | 73.91% | 75.30% | 81.48% | 70.27% |

Hit@1 counts any labeled skill at rank one. Recall averages the fraction of targets found per query. All@10 requires every target in the first ten. Binary nDCG rewards relevant skills at higher positions and normalizes by an ideal ranking. The first numeric column is selection. All remaining results in the table are confirmation.

**Effect and failures.** Against BM25, mean nDCG@10 rose by 0.1314, with a paired 95% percentile interval of +0.1219 to +0.1414 from 2,000 resamples of complete groups (seed 731). The hybrid improved 1,421 queries, tied 1,692 and ranked worse on 348. This interval measures uncertainty against BM25 on this benchmark only. The difference between the two hybrid weights is descriptive. The heavier lexical weight recovered every target slightly more often at ten.

**Multiple skills.** Among 1,750 confirmation queries with several targets, the chosen hybrid recovered every target within five for 46.80% and within ten for 57.43%. BM25 reached 34.06% and 43.71%. A correct first match alone can miss much of the job. Ten listed skills also exceed the office's six-person cap.

**Cross-check.** Over all 4,392 queries, including selection, the hybrid scored 0.789641 nDCG@10 with 3,491 first hits. Independent scoring code in JavaScript replayed the saved CPU vectors through the production ranking functions and matched Python's first-hit count and mean nDCG to within 0.000001. Both use the same input embeddings. These figures cover retrieval before the office's routing rules.

## Office checks

Fifty [developer-written prompts](../bench/office.json) cover four departments, including ten multi-department requests. The test discovered 287 eligible profiles on one machine, simulated two available providers and created no tasks. The prompts informed development. These are regression checks, so the numbers cannot predict accuracy for new user requests.

| Path | Correct lead department | Exact department set | Exact mixed set |
| --- | ---: | ---: | ---: |
| Previous first-match rules | 31/50 | 26/50 | 0/10 |
| New planner with BM25 | 49/50 | 49/50 | 10/10 |
| New planner with hybrid | 50/50 | 50/50 | 10/10 |

Most of the department gain came from the new planner. Matching the right department does not establish the best individual specialist. In this run indexing took 8.61 s, then median preview time was 14 ms and the 95th percentile was 32 ms, measured in process without browser rendering or provider calls. The exact times and matches depend on the installed catalog. One Windows run stalled on shutdown after writing its scores. The direct Node rerun shown here exited normally and reproduced the same counts.

The local browser preview for a React dashboard, REST API and competitor research showed all three departments, four people and six planned calls without submitting a task. The four simulated department journeys included lead, review and result. No live two-provider completion test was part of this benchmark.

## Reproduce

Use Windows x64, Node.js 24.12+, RTK and Python 3.11 with NumPy 2.4.6 available to the scoring interpreter. Start with a clean checkout. The setup command downloads public files into the ignored work directory. [Setup](../router-runtime/setup.mjs) and [encoder](../semantic.js) pin source revisions and artifact digests. [22M](https://huggingface.co/ThakiCloud/SKILLRET-Edge-22M) uses its original ONNX weights. [109M](https://huggingface.co/ThakiCloud/SKILLRET-Edge-109M) uses per-channel dynamic signed INT8 MatMul weights, with one input per batch. Conversion reproduced the expected digest on a second run. Both use bare queries, normalized CLS vectors and a 256-token limit. The model cards describe other configurations, so published scores are not directly interchangeable.

```powershell
rtk npm ci --ignore-scripts
rtk proxy node router-runtime/setup.mjs --bench
rtk proxy node bench/sparse.mjs
rtk proxy node bench/encode.mjs edge22 cpu
rtk proxy node bench/encode.mjs edge109 cpu
rtk proxy python -B bench/score.py
rtk proxy python -B bench/score.py --confirm
rtk proxy node bench/check.mjs
rtk proxy node bench/office.mjs
rtk npm test
rtk npm run test:office
```

The CPU encoders resume from local checkpoints. Start from a clean work directory when changing model, corpus or preprocessing. The office check uses the locally discovered catalog. No benchmark needs a signed-in provider. The public bundle contains only the browser demo, sample profiles and static assets.
