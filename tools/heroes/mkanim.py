from anim import *
C=dict(idle=('82_08',1.2,6.8,.7),guard=('14_01',3.2,5.6,.4),run=('09_01',.12,1.16,.10),strike=('14_01',12.7,14.1,0),strike2=('14_01',19.0,20.4,0),jump=('13_41',.7,2.7,0),cheer=('79_69',2.2,6.2,0),talk=('13_26',8.8,12.6,0),laugh=('13_14',2,6,0),dance=('05_12',8.2,11.2,0),pose=('54_16',0.6,4.6,0),pose2=('55_22',20.5,24.5,0))
out=dict(bones=B,fps=30,clips={})
for k,(f,a,b,l) in C.items():
    q,p=clip(f,a,b,l);out['clips'][k]=dict(n=len(q),loop=bool(l),q=base64.b64encode(np.int16(np.round(q*32767)).tobytes()).decode(),p=np.round(p,3).tolist())
json.dump(out,open('out/moves.json','w'),separators=(',',':'));import os;print(os.path.getsize('out/moves.json')//1024,'KB',{k:v['n'] for k,v in out['clips'].items()})
