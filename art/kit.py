# Shared toolkit for plants and homes: shapes made of triangles, leaf cards, bark, and soft shade from the sky.
from figure import *
R=np.random.RandomState(11);OUT={}
W,H=1024,768
class Tree:
    def __init__(s):s.V,s.N,s.K,s.U,s.T,s.n=[],[],[],[],[],0
    def add(s,V,N,K,U,T):V=A(V,float);s.V.append(V);s.N.append(A(N,float));s.K.append(A(K,float));s.U.append(A(U,float));s.T.append(A(T,int)+s.n);s.n+=len(V)
    def save(s,name):
        V,N,K,U,T=[np.concatenate(a) for a in(s.V,s.N,s.K,s.U,s.T)];N=N/np.maximum(np.linalg.norm(N,axis=1,keepdims=True),1e-9);b=lambda a,t:base64.b64encode(a.astype(t).tobytes()).decode()
        OUT[name]=dict(size=float(np.abs(V).max()),v=b(np.round(V/np.abs(V).max()*32767),np.int16),n=b(np.round(N*127),np.int8),c=b(np.round(K.clip(0,1)*255),np.uint8),u=b(np.round(U*16000),np.int16),t=b(T,np.uint16));print(name,'points',len(V),'triangles',len(T))
        me=bpy.data.meshes.new(name);me.from_pydata(B(V).tolist(),[],T.tolist());bpy.context.collection.objects.link(bpy.data.objects.new(name,me))
BARK,CORE=(-1,0),(-2,0)
# how much sky each point sees, when the crown is a cloud of soft balls. This is the shade that gets painted into the tree
DIR=R.normal(size=(70,3));DIR[:,1]=np.abs(DIR[:,1])*1.1+.05;DIR/=np.linalg.norm(DIR,axis=1,keepdims=True)
def sky(P,balls,k=.62,step=.28,reach=12):
    P=A(P,float);d=np.zeros((len(P),len(DIR)));c=A(balls)
    for i in range(1,reach+1):
        q=P[:,None]+DIR[None]*i*step;ins=np.zeros(d.shape,bool)
        for b in c:ins|=((q-b[:3])**2).sum(-1)<(b[3]*.93)**2
        d+=ins*step
    w=DIR[:,1]+.25;return (np.exp(-k*d)*w).sum(1)/w.sum()
# ---------- leafy crowns ----------
CELL={'bread':(0,.86),'broad':(1,.80),'small':(2,.86)}
def crown(t,balls,count,size,kind,dark,light,core=.70,droop=.12,up=.35):
    c=A(balls);dark,light=rgb(dark),rgb(light);c0=c[:,:3].mean(0)-[0,.35*c[0,3],0];x0=CELL[kind][0]/3
    ico=lambda b:[(np.cos(a)*np.sin(p),np.cos(p),np.sin(a)*np.sin(p)) for p in(0,.75,1.5,2.3,3.1416) for a in np.arange(7)*2*np.pi/7+p]
    for b in c:                                      # a dark heart, so you cannot look straight through
        S_=A(ico(b));V=S_*b[3]*core*(1+.12*np.sin(S_[:,:1]*5+S_[:,2:]*4))+b[:3];T=[]
        for r in range(4):
            for i in range(7):a,q,e,f=r*7+i,r*7+(i+1)%7,(r+1)*7+i,(r+1)*7+(i+1)%7;T+=([[a,q,f]] if r<3 else[])+([[a,f,e]] if r>0 else[]);
        L_=sky(V,balls);t.add(V,V-c0,(dark*.55+light*.35)*(.55+.55*L_[:,None]),np.tile(CORE,(len(V),1)),T)
    area=(c[:,3]**2);P=[]
    for b,m in zip(c,np.round(count*area/area.sum()).astype(int)):
        for i in range(m):
            y=1-2*(i+.5)/m;a=i*2.39996+R.rand()*.7;q=np.sqrt(1-y*y);n=A([np.cos(a)*q,y,np.sin(a)*q]);v=b[:3]+n*b[3]*(.80+.2*R.rand())
            if any(o is not b and np.linalg.norm(v-o[:3])<o[3]*.84 for o in c):continue
            P.append((v,n))
    for v,n in P:
        s=size*(.8+.4*R.rand());side=unit(np.cross(R.normal(size=3),n));out=unit(np.cross(side,n)*np.sign(R.rand()-.5)+n*(.12+.55*R.rand()**1.5)+A([0,-droop,0]));side=unit(np.cross(out,unit(n+A([0,up,0])+R.normal(size=3)*.25)));nn=np.cross(side,out);nn=nn*np.sign(nn@n+1e-9)
        base=v-out*s*.42;pts=[];uv=[]
        for f,dip in((0,0),(.52,.02),(1,-.16)):
            for q in(-1,1):pts.append(base+out*s*f+side*q*s*.50+nn*s*dip+A([0,-.06*s*f*f,0]));uv.append((x0+(.02+.96*f)/3,.25+q*.225))
        pts=A(pts);rnd_=unit(v-c0);N=[unit(rnd_*.8+n*.45+unit(p-v)*.28+A([0,.12,0])) for p in pts];L_=sky(pts,balls);h=.5+.5*n[1];j=(R.rand()-.5)*.26
        # each spray is dark at its twig and light at its tips
        K=[(dark+(light-dark)*np.clip(.22+.55*l+.22*h+j,0,1))*(.62+.50*l)*g for l,g in zip(L_,A([.60,.60,.92,.88,1.12,1.12])*(.86+.28*R.rand()))];T=[[0,2,3],[0,3,1],[2,4,5],[2,5,3]];t.add(pts,N,K,uv,T)
def trunk(t,f,lo,hi,step,n,col,balls,floor=.55):
    V,T=sculpt(f,lo,hi,step);V,T=thin('t',V,T,n);N=normals(f,V,.004);fn=np.cross(V[T[:,1]]-V[T[:,0]],V[T[:,2]]-V[T[:,0]]);T=T[:,::-1] if(fn*N[T].sum(1)).sum()<0 else T
    L_=sky(V+N*.05,balls);g=smooth(-.05,floor,V[:,1]);t.add(V,N,rgb(col)*((.45+.75*L_)*(.55+.45*g))[:,None],np.tile(BARK,(len(V),1)),T)
