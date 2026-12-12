"""One fixed comparison with the current pairwise reranker. See extended-protocol.md."""
from score import base, dev, groups, truth, n, m, sizes, discount, np
from scipy.special import expit
from sklearn.model_selection import GroupKFold
from threadpoolctl import threadpool_limits
import json

def solve(x, y, c):
    # Both orientations of each within-query pair contribute equally.
    i, j, k = np.nonzero(y[:, :, None] & ~y[:, None, :])
    v = x[i, j] - x[i, k]
    scale = v.std(0).clip(.0001)
    v /= scale
    d = x.shape[-1]
    w = np.zeros(d)
    for _ in range(16):
        f = expit(-v @ w)
        gradient = w * .5 / c - f @ v
        hessian = (v.T * (f*(1-f))) @ v + np.eye(d) * .5 / c
        step = np.linalg.solve(hessian, gradient)
        w -= step
        if step @ gradient < 1e-6:
            return w / scale
    raise RuntimeError('Fit did not converge')

def read(key, shape):
    v = np.fromfile(base/(key+'.f32'), dtype='f4').reshape(shape)
    assert np.isfinite(v).all()
    return v

def interval(x):
    _, code = np.unique(groups[~dev], return_inverse=True)
    counts = np.bincount(code)
    summed = np.bincount(code, weights=x)
    rng = np.random.default_rng(731)
    values = []
    for _ in range(2000):
        sample = rng.integers(len(counts), size=len(counts))
        values.append(summed[sample].sum() / counts[sample].sum())
    return np.quantile(values, [.025, .975]).tolist()

def summarize(labels, accepted):
    hit = labels[:, 0]
    ndcg = (labels[:, :10] @ discount) / np.cumsum(discount)[sizes[~dev]-1]
    return dict(n=len(hit), hits=int(hit.sum()), hit1=float(hit.mean()), ndcg10=float(ndcg.mean()),
                accepted=int(accepted.sum()), acceptedHits=int(hit[accepted].sum()),
                singleHits=int(hit[sizes[~dev]==1].sum()), multiHits=int(hit[sizes[~dev]>1].sum()),
                deferredHits=int(hit[~accepted].sum()))

def main():
    data = read('candidates', (n, 24, 29))
    ids = data[:, :, 0].astype(int)
    a = data[:, :, 2:].astype(float)
    x = np.concatenate((a, a[:, :, 5:] * a[:, :, [0]], a[:, :, 5:] * a[:, :, [1]]), axis=2)
    enc = read('edge22', (m+n, 384))
    tail = read('tail', (n, 384))
    fields = read('extended', (n, 24, 22))
    def similarity(q):
        result = np.empty(ids.shape, dtype='f4')
        for rows in np.array_split(np.arange(n), 16):
            result[rows] = np.einsum('ij,ikj->ik', q[rows], enc[ids[rows]])
        return result
    scores = np.stack([similarity(enc[m:]), similarity(tail)], axis=2)
    z = np.concatenate((x, scores, fields), axis=2)
    y = np.take_along_axis(truth, ids, axis=1)
    def fit_predict(tr, te):
        left = solve(x[tr], y[tr], .3)
        right = solve(z[tr], y[tr], .03)
        return .5 * (x[te] @ left + z[te] @ right)
    train, check = np.flatnonzero(dev), np.flatnonzero(~dev)
    cv = np.empty((len(train), 24))
    for tr, va in GroupKFold(5).split(train, groups=groups[train]):
        cv[va] = fit_predict(train[tr], train[va])
    hits = int(y[train, cv.argmax(1)].sum())
    assert hits == 798 and len(check) == 3461
    p = fit_predict(train, check)
    rank = np.argsort(-p, axis=1, kind='stable')
    s = np.take_along_axis(p, rank, axis=1)
    clear = s[:, 0] - s[:, 1:4] @ np.array([.6, .2, .2]) >= 3
    new = np.take_along_axis(y[check], rank, axis=1)
    production = np.array(json.loads((base/'reranked.json').read_text()))[check]
    assert np.array_equal(np.sort(ids[check], axis=1), np.sort(production[:, 1:], axis=1))
    old = np.take_along_axis(truth[check], production[:, 1:], axis=1)
    assert old[:, 0].sum() == 2835
    delta = new[:, 0].astype(int) - old[:, 0]
    report = dict(developmentHits=hits, developmentN=len(train),
                  current=summarize(old, production[:, 0].astype(bool)), challenger=summarize(new, clear),
                  better=int((delta>0).sum()), worse=int((delta<0).sum()),
                  difference=float(delta.mean()), deltaCI=interval(delta),
                  targetReached=bool(new[:, 0].mean()>=.95))
    (base/'comparison.json').write_text(json.dumps(report, indent=2)+'\n')
    print(json.dumps(report, indent=2))

if __name__ == '__main__':
    with threadpool_limits(limits=2):
        main()
