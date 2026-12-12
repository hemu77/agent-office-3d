"""Score SkillRet retrieval without involving a provider or sending a request."""
import os
os.environ['OPENBLAS_NUM_THREADS']='4'
import numpy as np
from pathlib import Path
import hashlib,json,sys
base=Path(__file__).resolve().parents[1]/'work'/'bench'
def rows(file):
    with (base/(file+'.jsonl')).open(encoding='utf8') as data:
        for line in data:yield json.loads(line)
docs={row['id']:i for i,row in enumerate(rows('skills'))}
queries={row['id']:row['query'] for row in rows('queries')}
assert len(docs)==6006 and len(queries)==len(set(queries.values()))==4392
n,m=len(queries),len(docs)
gold={k:set() for k in queries}
for row in rows('qrels'):
    assert row['skill_id'] in docs and float(row['relevance'])==1
    gold[row['query_id']].add(row['skill_id'])
assert sum(map(len,gold.values()))==7187 and all(gold.values())
parent={}
def root(x):
    if x not in parent:parent[x]=x
    if x!=parent[x]:parent[x]=root(parent[x])
    return parent[x]
for g in gold.values():
    roots={root(x) for x in g}
    for x in roots:parent[x]=min(roots)
groups=np.array([root(min(g)) for g in gold.values()])
dev=np.array([int(hashlib.sha256(x.encode()).hexdigest()[:8],16)%5==0 for x in groups])
assert set(groups[dev]).isdisjoint(groups[~dev])
sizes=np.array(list(map(len,gold.values())))
truth=np.zeros((n,m),dtype=bool)
for i,targets in enumerate(gold.values()):
    truth[i,[docs[k] for k in targets]]=True
metrics=['ndcg10','hit1','recall5','recall10','full5','full10']
discount=1/np.log2(np.arange(2,12))
def ranks(score):
    order=np.argsort(-score,axis=1,kind='stable')
    z=np.empty_like(order,dtype=np.float32)
    np.put_along_axis(z,order,np.arange(1,m+1)[None,:],axis=1)
    return z
def scores(idx):
    lexical={name:np.memmap(base/(name+'.f32'),dtype=np.float32,mode='r',shape=(n,m)) for name in ['overlap','bm25']}
    vec={}
    for model,width in [('edge22',384),('edge109',768)]:
        x=np.memmap(base/(model+'.f32'),dtype=np.float32,mode='r',shape=(n+m,width))
        assert np.isfinite(x).all() and np.allclose(np.linalg.norm(x,axis=1),1,atol=.001)
        vec[model]=x
    scored={}
    for batch in np.array_split(idx,(len(idx)+191)//192):
        def evaluate(key,s):
            order=np.argsort(-s,axis=1,kind='stable')[:,:10]
            hit=np.take_along_axis(truth[batch],order,axis=1)
            g=sizes[batch]
            h5=hit[:,:5].sum(1)
            h10=hit.sum(1)
            dcg=hit @ discount
            results=np.column_stack([dcg/np.cumsum(discount)[np.minimum(g,10)-1],hit[:,0],h5/g,h10/g,h5==g,h10==g])
            scored.setdefault(key,[]).append(results)
        for key,s in lexical.items():evaluate(key,s[batch])
        b=lexical['bm25'][batch]
        bm25=b/np.maximum(b.max(axis=1,keepdims=True),1.e-8)
        rank=ranks(b)
        for name,v in vec.items():
            dense=v[m+batch] @ v[:m].T
            evaluate(name,dense)
            for a in [.1,.2]:
                evaluate(name+'-mix'+str(int(a*100)),dense*(1-a)+bm25*a)
            evaluate(name+'-rrf',1/(40+ranks(dense))+1/(40+rank))
    return {k:np.concatenate(v) for k,v in scored.items()}
def aggregate(data):
    return {key:dict(zip(metrics,row.mean(0).tolist())) for key,row in data.items()}
def dump(name,obj):
    (base/(name+'.json')).write_text(json.dumps(obj,indent=2)+'\n',encoding='utf8')
def choose(table):
    best=max(row['ndcg10'] for row in table.values())
    candidates=[k for k in table if table[k]['ndcg10']>=best-.005]
    return min(candidates,key=lambda k:(109 if k.startswith('edge109') else 22 if k.startswith('edge22') else 0,-table[k]['hit1'],-table[k]['ndcg10'],k))
if __name__=='__main__':
    confirm='--confirm' in sys.argv
    idx=np.flatnonzero(~dev if confirm else dev)
    print('Queries',len(idx),'components',len(set(groups[idx])),'multi',int(sum(sizes[idx]>1)))
    selected=base/'selection.json'
    if confirm:
        selection=json.loads(selected.read_text())
        winner=selection['choice']
        assert winner==choose(selection['scores'])
    data=scores(idx)
    table=aggregate(data)
    for key,line in table.items(): print(key,*(f'{x:.4f}' for x in line.values()))
    if not confirm:
        choice=choose(table)
        dump('selection',dict(n=len(idx),clusters=len(set(groups[idx])),choice=choice,scores=table))
        print('Choice',choice)
    else:
        diff=data[winner][:,0]-data['bm25'][:,0]
        _,codes=np.unique(groups[idx],return_inverse=True)
        counts=np.bincount(codes)
        summed=np.bincount(codes,weights=diff)
        rng=np.random.default_rng(731)
        estimates=[]
        for _ in range(2000):
            draw=rng.integers(len(counts),size=len(counts))
            estimates.append(summed[draw].sum()/counts[draw].sum())
        interval=np.quantile(estimates,[.025,.975]).tolist()
        multi=sizes[idx]>1
        result=dict(choice=winner,n=len(idx),clusters=len(counts),multi=int(sum(multi)),scores=table,
            multiScores=aggregate({k:v[multi] for k,v in data.items()}),
            delta=float(diff.mean()),ci=interval,better=int(sum(diff>1e-9)),worse=int(sum(diff< -1e-9)),same=int(sum(np.abs(diff)<=1e-9)))
        dump('confirmation',result)
        dump('combined',{k:{m:(selection['scores'][k][m]*selection['n']+v[m]*len(idx))/n for m in metrics}for k,v in table.items()})
        print('vs BM25',result['delta'],interval,'worse',result['worse'])
