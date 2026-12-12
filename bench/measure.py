"""Score the frozen second stage, keeping abstentions in the overall denominator."""
from score import base, dev, groups, truth, n, sizes, discount, np
import json

ids = np.flatnonzero(~dev)
before = np.memmap(base/'candidates.f32', mode='r', dtype='f4', shape=(n, 24, 29))[ids, :, 0].astype(int)
raw = np.array(json.loads((base/'reranked.json').read_text()))
assert raw.shape == (n, 25)
after = raw[ids, 1:]
accepted = raw[ids, 0].astype(bool)
assert np.array_equal(np.sort(before, axis=1), np.sort(after, axis=1))
assert np.all(np.diff(np.sort(before, axis=1), axis=1)>0)
count = sizes[ids]
y = truth[ids]
single = count == 1
_, code = np.unique(groups[ids], return_inverse=True)

def outcomes(order):
    hits = np.take_along_axis(y, order, 1)
    ndcg = (hits[:, :10] @ discount) / np.cumsum(discount)[count-1]
    return hits, ndcg

def summary(hits, ndcg):
    def group(mask):
        a = hits[mask]
        return dict(n=len(a), hits=int(a[:, 0].sum()), hit1=float(a[:, 0].mean()),
                    ndcg10=float(ndcg[mask].mean()),
                    recall10=float((a[:, :10].sum(1) / count[mask]).mean()),
                    anyAt={k: float(a[:, :k].any(1).mean()) for k in [3, 5, 10, 24]},
                    allAt10=float((a[:, :10].sum(1)==count[mask]).mean()))
    return dict(overall=group(count>0), single=group(single), multiple=group(~single),
                accepted=group(accepted), deferred=group(~accepted))

def interval(values, subset):
    counts = np.bincount(code, weights=subset)
    summed = np.bincount(code, weights=values*subset)
    rng = np.random.default_rng(731)
    results = []
    for _ in range(2000):
        indices = rng.integers(len(counts), size=len(counts))
        results.append(summed[indices].sum()/counts[indices].sum())
    return np.quantile(results, [.025, .975]).tolist()

a, b = outcomes(before), outcomes(after)
old, new = a[0][:, 0], b[0][:, 0]
assert old.sum() == 2726 and len(old) == 3461
diff = new.astype(float)-old
res = dict(previous=summary(*a), rerank=summary(*b), clusters=len(set(code)),
           better=int((diff>0).sum()), worse=int((diff<0).sum()), difference=float(diff.mean()),
           deltaCI=interval(diff, count>0), hitCI=interval(new, count>0),
           coverage=float(accepted.mean()), precisionCI=interval(new, accepted),
           correctAutomaticFraction=float((new & accepted).mean()),
           targetReached=bool(new.mean()>=.95))
(base/'followup.json').write_text(json.dumps(res, indent=2)+'\n')
print(json.dumps({k:v for k,v in res.items() if k!='previous'},indent=2))
