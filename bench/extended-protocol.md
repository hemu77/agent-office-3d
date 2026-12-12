# Extended routing check

Use all 3,461 confirmation requests against the same 6,006 public documents. The goal remains 3,288 correct first choices (95%). The earlier aggregate results have been seen. This is a follow-up on a familiar benchmark, not a fresh test set.

Freeze one challenger before computing confirmation results. Retain the initial top 24 retrieved by the 109M + BM25 hybrid. Use separate name and description evidence and an extra 22M embedding for the original request and its last 650 characters when longer than 720 characters. On shorter requests the second input is the original request. Each document gets an extra 22M card embedding. Skills and query text alone supply prediction features. No benchmark IDs, target counts, or other requests enter the model.

The development search used five folds on the original grouped 931 requests. Compared title, description, headings, introductory prose, body-frequency features, ending and outline vectors, pairwise and listwise losses and simple score blends. Select the equal blend of two pairwise fits using Newton updates, one with the original 71 features (C=.30), one with the two extra semantic similarities and 22 lexical features (C=.03). It got 798 development hits. Preserve the existing margin rule of 3.0. For the full-coverage score, rank every request, even if the margin fails.

Use the current production pairwise reranker as the comparator on confirmation. Keep a more expensive challenger only with improved overall Hit@1, improved nDCG@10, positive lower bound on the paired change, and passing integration tests. Report paired changes using 2,000 component resamples at seed 731. Separately test short-form application routing and avoid extrapolating public relevance labels to local task completion.
