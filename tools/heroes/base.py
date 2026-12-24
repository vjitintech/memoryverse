import numpy as np, json, os, glob
D='/home/claude/assets/mh/makehuman/data/'
def load_obj(p):
    V=[];T=[];F=[];FT=[];G=[];g=''
    for l in open(p):
        s=l.split()
        if not s: continue
        if s[0]=='v': V.append([float(x) for x in s[1:4]])
        elif s[0]=='vt': T.append([float(x) for x in s[1:3]])
        elif s[0]=='g': g=s[1]
        elif s[0]=='f':
            a=[x.split('/') for x in s[1:]];F.append([int(x[0])-1 for x in a]);FT.append([int(x[1])-1 if len(x)>1 and x[1] else -1 for x in a]);G.append(g)
    return np.array(V),np.array(T),F,FT,np.array(G)
_c={}
def target(name):
    if name not in _c:
        a=np.array([[float(x) for x in l.split()] for l in open(D+'targets/'+name+'.target') if l.strip() and l[0]!='#'] or [[0,0,0,0]]);_c[name]=(a[:,0].astype(int),a[:,1:4])
    return _c[name]
def apply(V,name,w):
    if w: i,d=target(name);V[i]+=d*w
