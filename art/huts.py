# The first two village homes of First Fire, made with Blender (needs leaves.png from leaves.py). Writes huts.js.
# Each home is a list of steps, so the game can let it grow: 0 marked ground, 1 posts, 2 frame, 3 walls, 4 roof, 5 bed and belongings.
# Directions: y = up, the open front looks towards +z.
from kit import *
W2,D2_=1.62,1.25;FRONT,BACK,RIDGE=2.28,1.72,3.05;RZ=-.1
def tube(t,a,b,r0,r1,col,m=6,cap=None):
    a,b=A(a,float),A(b,float);d=unit(b-a);s=unit(np.cross(d,[.3,.1,1.] if abs(d[2])<.9 else [1.,.2,0]));u=np.cross(d,s);V=[];N=[];T=[]
    for p,r in((a,r0),(b,r1)):
        for j in range(m):w=j*2*np.pi/m;n=s*np.cos(w)+u*np.sin(w);V.append(p+n*r);N.append(n)
    for j in range(m):k=(j+1)%m;T+=[[j,m+j,m+k],[j,m+k,k]]
    v=R.uniform(.88,1.1);t.add(V,N,np.tile(rgb(col)*v,(len(V),1)),np.tile(BARK,(len(V),1)),T)
    for p,n,r,o in((a,-d,r0,0),(b,d,r1,1)):                      # cut ends, light wood
        t.add([p]+[p+(s*np.cos(j*2*np.pi/m)+u*np.sin(j*2*np.pi/m))*r for j in range(m)],[n]*(m+1),np.tile(rgb(cap or col)*v,(m+1,1)),np.tile(CORE,(m+1,1)),[[0,1+j,1+(j+1)%m] if o else [0,1+(j+1)%m,1+j] for j in range(m)])
def plank(t,P,n,col,uv=CORE):P=A(P,float);t.add(P,[n]*4,np.tile(rgb(col),(4,1)),np.tile(uv,(4,1)),[[0,1,2],[0,2,3]])
def leafcard(t,mid,along,side,n,L_,w,col,tip,cell=None,sag=0.):       # one palm leaf (or a sprig) lying in a plane
    mid,along,side,n=[A(x,float) for x in(mid,along,side,n)];V=[];U=[];K=[];u0,du,v0,dv=(.012,.965,.75,.228) if cell is None else(cell/3+.007,.32,.25,.225)
    for f in(0,.5,1):
        for q in(-1,1):V.append(mid+along*(f-.5)*L_+side*q*w-n*sag*(2*f-1)**2);U.append((u0+du*f,v0+dv*q));K.append(rgb(col)+(rgb(tip)-rgb(col))*f)
    t.add(V,[unit(n+A([0,.3,0]))]*6,A(K)*R.uniform(.82,1.1),U,[[0,2,3],[0,3,1],[2,4,5],[2,5,3]])
def steps(name,make,over):
    sets=[]
    for k,f in enumerate(make):
        t=Tree();f(t);sets.append([np.concatenate(x) for x in(t.V,t.N,t.K,t.U,t.T)])
    # soft shade: how much is each point shut in by the finished house?
    allV=np.concatenate([s[0] for s in sets]);off=np.cumsum([0]+[len(s[0]) for s in sets]);bv=BVHTree.FromPolygons([Vector(v) for v in allV],np.concatenate([s[4]+o for s,o in zip(sets,off)]).tolist())
    whole=Tree();parts=[]
    for V,N,K,U,T in sets:
        sh=[]
        for v,n in zip(V,N):
            D=DIR[:44];h=A([1 if bv.ray_cast(Vector(v+n*.03+d*.02),Vector(d),1.6)[3] is not None else 0 for d in D]);w=D[:,1]+.25;sh.append(1-over*(h*w).sum()/w.sum())
        whole.add(V,N,K*(A(sh)*(.72+.28*smooth(-.05,.5,V[:,1])))[:,None],U,T);parts.append(len(T))
    whole.save(name);OUT[name]['parts']=parts
corners=[(x,z) for x in(-W2,W2) for z in(D2_,-D2_)]
top=lambda x,z:RIDGE-(RIDGE-FRONT)*(z-RZ)/(D2_-RZ) if z>RZ else RIDGE-(RIDGE-BACK)*(RZ-z)/(D2_+RZ)
def marks(t):
    for x,z in corners:tube(t,[x,-.2,z],[x+.03,.34,z],.035,.028,'#8a6a48',5,'#d9b382')
    for a,b in((0,1),(1,3),(3,2),(2,0)):tube(t,[corners[a][0],.24,corners[a][1]],[corners[b][0],.24,corners[b][1]],.009,.009,'#d8c48a',4)
def posts(r,col):
    def f(t):
        for x,z in corners:tube(t,[x,-.45,z],[x+R.uniform(-.03,.03),top(x,z)+.02,z],r*1.12,r*.92,col,8,'#d9b382')
        for x in(-W2,W2):tube(t,[x,-.45,RZ],[x,RIDGE+.03,RZ],r*1.1,r*.85,col,8,'#d9b382')
    return f
def frame(r,col):
    def f(t):
        for z,y in((D2_,FRONT),(-D2_,BACK),(RZ,RIDGE)):tube(t,[-W2-.32,y+.03,z],[W2+.32,y+.05,z],r*.9,r*.8,col,7,'#d9b382')
        for x in np.linspace(-W2-.2,W2+.2,6):
            for z in(D2_+.42,-D2_-.34):tube(t,[x,RIDGE+.09,RZ],[x+R.uniform(-.04,.04),top(x,z)+.09,z],r*.55,r*.45,col,5,'#d9b382')
        for x,z in corners+[(-W2,RZ),(W2,RZ)]:
            for k in(0,1):tube(t,[x-.10,top(x,z)-.05-.045*k,z+.09],[x+.10,top(x,z)-.02-.045*k,z+.09],.016,.016,'#d8c48a',4)
    return f
def roof(a,b,ridge):
    def f(t):
        for s,ze in((1,D2_+.62),(-1,-D2_-.50)):
            y=top(0,ze);d=unit(A([0,y-RIDGE,ze-RZ]));n=unit(A([0,abs(d[2]),-d[1]*np.sign(d[2])*1.]));n=n if n[1]>0 else -n;L_=np.hypot(y-RIDGE,ze-RZ);p0=A([0,RIDGE+.13,RZ]);x=W2+.46
            q=[p0+[-x,0,0],p0+[x,0,0],p0+[x,0,0]+d*(L_-.12),p0+[-x,0,0]+d*(L_-.12)];plank(t,q,n,'#5a4526')
            rows=6
            for i in range(rows):
                c=p0+d*(L_*(1-i/rows)-.12)+n*(.05+.014*i)
                for k,(m,l) in enumerate(((-.98,2.45),(1.0,2.45),(0,2.3))):
                    g=1 if (i+k)%2 else -1;leafcard(t,c+A([m+R.uniform(-.1,.1),0,0])+n*.018*k,[g,R.uniform(-.03,.03),0],d,unit(n+d*.12),l,.40,a if R.rand()<.7 else b,b,sag=.03)
        for k,m in enumerate((-1.05,0,1.05)):
            for s in(-1,1):leafcard(t,A([m,RIDGE+.20+.01*k,RZ+s*.15]),[1 if k%2 else -1,0,0],unit(A([0,-.62,s*1.])),unit(A([0,1,s*.6])),1.75,.24,ridge,b)
        tube(t,[-W2-.42,RIDGE+.27,RZ],[W2+.42,RIDGE+.29,RZ],.035,.03,'#7d6244',6,'#d9b382')
    return f
WALLS=[([-W2,0,-D2_],[W2,0,-D2_],BACK,[0,0,-1]),([-W2,0,-D2_],[-W2,0,D2_-.12],None,[-1,0,0]),([W2,0,-D2_],[W2,0,D2_-.12],None,[1,0,0])]
def wattle(t):                                      # thin canes woven round stakes
    for a,b,h,n in WALLS:
        a,b,n=A(a,float),A(b,float),A(n,float);L_=np.linalg.norm(b-a);d=(b-a)/L_;m=int(L_/.27)
        for i in range(1,m):p=a+d*L_*i/m;tube(t,p-[0,.1,0],p+[0,(h or top(0,p[2]))-.02,0],.024,.02,'#8f7046',5)
        rows=15
        for r in range(rows):
            y=.06+.105*r;V=[];K=[];N=[];T=[];c=rgb(['#c9a765','#b8935a','#d3b577','#ab8850'][R.randint(4)])
            for i in range(2*m+1):
                p=a+d*L_*i/(2*m)+n*(.036*np.cos(np.pi*(i/2+r)));o=n*np.sign(np.cos(np.pi*(i/2+r))+1e-6)
                for q in(-.047,.047):V.append(p+[0,y+q,0]);N.append(unit(n+[0,q*9,0]));K.append(c*(1-.22*(q<0)))
            for i in range(2*m):T+=[[2*i,2*i+2,2*i+3],[2*i,2*i+3,2*i+1]]
            t.add(V,N,K,np.tile(CORE,(len(V),1)),T)
def logs(t):
    for a,b,h,n in WALLS:
        a,b=A(a,float),A(b,float);d=unit(b-a);rows=8 if h else 9
        for r in range(rows):
            y=.12+.215*r;k=0
            if h is None and r==8:b=A([b[0],0,.35])
            tube(t,a-d*(.2+R.uniform(0,.08))+[0,y+(.05 if h is None else 0),0],b+d*(.2 if h else .02)+[0,y+(.05 if h is None else 0),0],.118,.108,['#c79c72','#d6aa7c','#b88f68'][R.randint(3)],7,'#d6ae7c')
def daub(t):                                        # canes with clay pressed over them by hand, open to the eaves
    for a,b,h,n in WALLS:
        a,b,n=A(a,float),A(b,float),A(n,float);d=b-a;m,rows=18,9;hi=1.30
        for f in(1,-1):
            V=[];N=[];K=[];T=[]
            for r in range(rows+1):
                for i in range(m+1):
                    y=hi*r/rows*(1+.02*np.sin(i*1.3));w=.055+.016*np.sin(i*1.7+r*2.1)*np.sin(r*1.4+i*.6)-.018*(r==rows);V.append(a+d*i/m+[0,y,0]+n*f*w);N.append(unit(n*f+d/np.linalg.norm(d)*.28*np.cos(i*1.7+r*2.1)+A([0,.22*np.cos(r*1.4+i*.6)+(.7 if r==rows else 0),0])));K.append(rgb('#cf9268')*(1.+.07*np.sin(i*2.3+r*3.1))*(1 if .16<y/hi<.88 or f<0 else .80))
            for r in range(rows):
                for i in range(m):q=r*(m+1)+i;T+=[[q,q+1,q+m+2],[q,q+m+2,q+m+1]]
            t.add(V,N,K,np.tile(CORE,(len(V),1)),T)
        V=[];q=[a+n*.05+[0,hi-.01,0],b+n*.05+[0,hi-.01,0],b-n*.05+[0,hi-.01,0],a-n*.05+[0,hi-.01,0]];plank(t,q,[0,1,0],'#b87d57')
def bed(t,c1,c2,pillow):
    for x in(-1.05,1.05):
        for z in(-.30,-1.0):tube(t,[x,-.1,z],[x,.36,z],.05,.05,'#7a5c40',6,'#d9b382')
    for z in(-.30,-1.0):tube(t,[-1.13,.36,z],[1.13,.36,z],.045,.045,'#7a5c40',6,'#d9b382')
    m=13
    for i in range(m):
        x=-1.05+2.1*(i+.5)/m;y=.415+.006*(i%2);plank(t,[[x-.078,y,-.26],[x+.078,y,-.26],[x+.078,y,-1.05],[x-.078,y,-1.05]],[0,1,0],c1 if i%2 else c2);plank(t,[[x-.078,y,-.26],[x+.078,y,-.26],[x+.078,y-.06,-.255],[x-.078,y-.06,-.255]],[0,0,1],c1)
    P=[];Nn=[];T=[]
    for i in range(5):
        for j in range(9):a=j*np.pi/4;f=i/4*np.pi/2;o=A([np.cos(a)*np.cos(f),np.sin(f),np.sin(a)*np.cos(f)]);P.append(A([-.86,.42,-.65])+o*[.14,.085,.27]);Nn.append(o)
    for i in range(4):
        for j in range(8):q=i*9+j;T+=[[q,q+9,q+10],[q,q+10,q+1]]
    t.add(P,Nn,np.tile(rgb(pillow),(len(P),1)),np.tile(CORE,(len(P),1)),T)
def lump(t,c,r,col,m=7):
    V=[];N=[];T=[]
    for i in range(m//2+1):
        for j in range(m+1):f=(i/(m//2)-.5)*np.pi;a=j*2*np.pi/m;o=A([np.cos(a)*np.cos(f),np.sin(f),np.sin(a)*np.cos(f)]);V.append(A(c)+o*r);N.append(o)
    for i in range(m//2):
        for j in range(m):q=i*(m+1)+j;T+=[[q,q+m+1,q+m+2],[q,q+m+2,q+1]]
    t.add(V,N,np.tile(rgb(col)*R.uniform(.88,1.1),(len(V),1)),np.tile(CORE,(len(V),1)),T)
def iola_home(t):
    bed(t,'#b9b06a','#d3c088','#c8674a')
    for i in range(9):leafcard(t,[-1.45+i*.36+R.uniform(-.05,.05),FRONT-.21,D2_+.02],[0,-1,.02],[np.cos(i),0,np.sin(i)],[np.sin(i),.1,np.cos(i)],.42,.15,['#5f8a3a','#7d8f4a','#a98f4f'][i%3],'#8fae55',2) if i not in(4,) else None
    tube(t,[-W2,FRONT-.03,D2_+.02],[W2,FRONT-.03,D2_+.02],.008,.008,'#d8c48a',4)
    for i in range(12):lump(t,[W2+.22+.02*np.sin(i*2),.05,D2_-.1-i*.17],[.05,.045,.055],'#8a858c')            # she counts the days with stones
    for x,c in((-W2-.28,'#a4572f'),(-W2-.34,'#b3683c')):
        z=D2_-.25 if c=='#a4572f' else D2_-.75;lump(t,[x,.13,z],[.16,.15,.16],c,10)
        for k in range(3):leafcard(t,[x,.42,z],[.25*np.cos(k*2.1),1,.25*np.sin(k*2.1)],[np.sin(k*2.1),0,-np.cos(k*2.1)],[np.cos(k*2.1),.3,np.sin(k*2.1)],.5,.22,'#4f7d33','#86ad4a',1)
def jo_home(t):
    bed(t,'#a98058','#94704c','#6f8a9a')
    for r in range(4):
        for i in range(5-r):tube(t,[W2+.36+r*.0,.1+r*.17,-1.0+i*.21+r*.105],[W2+.95,.1+r*.17,-1.0+i*.21+r*.105],.095,.09,'#7a5c40',6,'#dcb684')
    tube(t,[-W2-.55,-.1,D2_-.1],[-W2-.55,.42,D2_-.1],.21,.19,'#6d5138',9,'#d9b382')                          # chopping block
    tube(t,[-1.05,-.05,.75],[-1.05,.40,.75],.17,.16,'#7a5c40',9,'#d9b382')                                       # a stool
    for i in range(5):lump(t,[-W2+.13,1.02-.02*i,.55-.13*i],[.05,.10,.05],'#e0b93a',6)                           # bananas, of course
def pot_(t,c,r,col,lip=None):                       # a round clay pot, turned on its own axis
    P=[(.55,0),(.92,.35),(1.,.75),(.86,1.15),(.56,1.42),(.62,1.62),(.50,1.62),(.42,1.35)];m=12;V=[];N=[];T=[]
    for i,(x,y) in enumerate(P):
        x2,y2=P[min(i+1,7)];x1,y1=P[max(i-1,0)]
        for j in range(m):w=j*2*np.pi/m;V.append(A(c)+A([np.cos(w)*x,y,np.sin(w)*x])*r);N.append(unit([np.cos(w)*(y2-y1),x1-x2,np.sin(w)*(y2-y1)]))
    for i in range(7):
        for j in range(m):k=(j+1)%m;T+=[[i*m+j,i*m+m+j,i*m+m+k],[i*m+j,i*m+m+k,i*m+k]]
    K=np.tile(rgb(col)*R.uniform(.9,1.1),(len(V),1));K[3*m:4*m]*=.62;K[-m:]*=.4;t.add(V,N,K,np.tile(CORE,(len(V),1)),T)
def odile_home(t):
    bed(t,'#c9a24a','#b0453a','#efe3c8')
    plank(t,[[-1.50,1.36,-1.16],[1.50,1.36,-1.16],[1.50,1.36,-.86],[-1.50,1.36,-.86]],[0,1,0],'#a98058');tube(t,[-1.55,1.335,-.86],[1.55,1.335,-.86],.028,.028,'#d0a67a',5,'#d9b382')
    for i,(x,r,c) in enumerate(((-1.25,.10,'#b5613b'),(-.86,.075,'#a4502f'),(-.52,.10,'#c4774a'),(-.1,.085,'#8f452c'),(.32,.11,'#b5613b'),(.74,.075,'#c4774a'),(1.14,.10,'#a4502f'))):pot_(t,[x,1.365,-1.01],r,c)
    for x,z,r,c in((-W2-.34,D2_-.2,.23,'#b5613b'),(-W2-.38,D2_-.85,.17,'#c4774a'),(W2+.34,D2_-.15,.19,'#a4502f')):pot_(t,[x,0,z],r,c)
    for k in range(4):leafcard(t,[W2+.34,.52,D2_-.15],[.3*np.cos(k*1.6),1,.3*np.sin(k*1.6)],[np.sin(k*1.6),0,-np.cos(k*1.6)],[np.cos(k*1.6),.3,np.sin(k*1.6)],.5,.2,'#4f7d33','#86ad4a',1)
    for i in range(6):leafcard(t,[-1.3+i*.5,FRONT-.2,D2_+.02],[0,-1,.02],[np.cos(i),0,np.sin(i)],[np.sin(i),.1,np.cos(i)],.36,.12,['#7d8f4a','#a9543f','#5f8a3a'][i%3],'#8fae55',2)
steps('iola',[marks,posts(.075,'#e0b98a'),frame(.065,'#e6c493'),wattle,roof('#a88b48','#c9ad66','#8f7a3e'),iola_home],.62)
steps('josiah',[marks,posts(.115,'#c79a70'),frame(.09,'#d0a67a'),logs,roof('#7f8a45','#a89a55','#8f7a3e'),jo_home],.62)
steps('odile',[marks,posts(.09,'#d3a67a'),frame(.075,'#dcb283'),daub,roof('#9a8f48','#c2ab62','#8f7a3e'),odile_home],.62)
open(HERE+'/../huts.js','w').write('// The village homes. Made in Blender by art/huts.py, do not edit by hand.\nwindow.HUTS='+json.dumps(OUT,separators=(',',':'))+';\n')
print('huts.js',os.path.getsize(HERE+'/../huts.js'),[OUT[k]['parts'] for k in OUT]);bpy.ops.wm.save_as_mainfile(filepath=HERE+'/huts.blend',compress=True)
