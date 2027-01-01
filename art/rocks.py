# Rocks of First Fire, made with Blender: boulders, the spring, the tower of lava columns and the ruin on top. Writes rocks.js.
from kit import *
R=np.random.RandomState(23);bvh=lambda V,T:BVHTree.FromPolygons([Vector(v) for v in V],[list(map(int,t)) for t in T])
def noise(P,k,s=0.):P=A(P,float)*k+s;return (np.sin(P[...,0]*1.7+np.sin(P[...,1]*2.1+1.3)*1.2)*np.cos(P[...,2]*1.9+np.sin(P[...,0]*1.3+.5))+.5*np.sin(P[...,1]*3.7+P[...,2]*2.9+np.cos(P[...,0]*3.3)))/1.5
# light from the sky that reaches each point: rays that hit rock or ground are lost
def sunk(V,N,T,ground=None,far=2.5,n=44):
    b=bvh(V,T);out=[]
    for v,m in zip(V,N):
        w=t_=0.
        for d in DIR[:n]:
            k=max(0,float(d@m))+.12;t_+=k
            if d@m>0 and b.ray_cast(Vector(v+m*.02+d*.01),Vector(d),far)[3] is None:w+=k
        g=1 if ground is None else .45+.55*smooth(ground-.05,ground+.55,v[1]);out.append(w/t_*g)
    return A(out)
def paint(V,N,L_,base,seed=0,lichen=.5,wet=None):
    K=rgb(base)*(1+.16*noise(V,2.2,seed)+.08*noise(V,6,seed+3))[:,None];K=K*(1+.10*A([.6,.1,-.5])*noise(V,1.1,seed+7)[:,None])
    li=smooth(.25,.7,noise(V,3.1,seed+11))*np.clip(N[:,1]*.8+.35,0,1)*lichen;K=K+(rgb('#a7a48f')-K)*(li*.55)[:,None]
    if wet:K=K*(1-.5*smooth(wet[0],wet[1],V[:,1]))[:,None]+0*K if wet[0]>wet[1] else K
    return K*(.34+.80*L_)[:,None]
# a rock: a solid cut by flat planes, with worn edges, cracks and a rough skin
def stone(seed,cuts=15,flat=.85,crack=2,soft_=.10):
    r=np.random.RandomState(seed);D=r.normal(size=(cuts,3));D[:,1]=np.abs(D[:,1])*.8-.1;D/=np.linalg.norm(D,axis=1,keepdims=True);h=r.uniform(.66,.95,cuts)*np.where(np.abs(D[:,1])>.6,flat,1);D[0]=unit(A([r.uniform(-.35,.35),1,r.uniform(-.35,.35)]));h[0]=.80*flat;C_=[(unit(r.normal(size=3)*[1,.35,1]),r.uniform(-.35,.35),r.uniform(.05,.09)) for _ in range(crack)]
    def f(P):
        P=A(P,float);m=(P@D.T-h);k=soft_*.35;q=k*np.log(np.exp(np.clip(m/k,-40,40)).sum(-1));q=np.maximum(q,-P[...,1]-.45);q=q+.035*noise(P,3.3,seed)+.012*noise(P,9,seed+2)
        for n,o,w in C_:d=np.abs(P@n-o+.05*noise(P,2.5,seed+5));q=q+w*np.exp(-(d/.035)**2)
        return q
    return f
def rock(t,f,n,base,seed,M=None,p=(0,0,0),lo=(-1.25,-.5,-1.25),hi=(1.25,1.2,1.25),step=.05,ground=0.,lichen=.5):
    V,T=sculpt(f,list(lo),list(hi),step);V,T=thin('r',V,T,n);N=normals(f,V,.012);fn=np.cross(V[T[:,1]]-V[T[:,0]],V[T[:,2]]-V[T[:,0]]);T=T[:,::-1] if(fn*N[T].sum(1)).sum()<0 else T
    if M is not None:V=V@M.T+A(p);N=N@np.linalg.inv(M);N/=np.linalg.norm(N,axis=1,keepdims=True)
    t.add(V,N,np.tile(rgb(base),(len(V),1)),np.tile(CORE,(len(V),1)),T);return len(V)
def light(t,base,seed,ground=0.,lichen=.5,far=2.5):                # paint everything in t at once, so neighbours shade each other
    V,N,T=[np.concatenate(a) for a in(t.V,t.N,t.T)];L_=sunk(V,N,T,ground,far);K=np.concatenate(t.K);own=K/np.maximum(rgb(base),.01);t.K=[paint(V,N,L_,base,seed,lichen)*own]
# ---------- three boulders ----------
for i,(s,c,fl) in enumerate([(4,13,.95),(17,17,.72),(29,11,1.12)]):
    t=Tree();rock(t,stone(s,c,fl,2+i%2),360,'#6a6462',s);light(t,'#6a6462',s);V=np.concatenate(t.V);print('size',V.min(0).round(2),V.max(0).round(2));t.save('rock%d'%(i+1))
# ---------- the spring: a mossy ledge with the water running over it (towards -z), and stones round the pool ----------
def spring():
    t=Tree();G_='#5f5e5a';F=[stone(40+i,12,.8,1) for i in range(4)]
    put=lambda k,x,y,z,s,a,n,c=G_:rock(t,F[k],n,c,k,ry(a)@np.diag(A(s,float)),(x,y,z),step=.085)
    put(0,-.74,.0,1.72,(.78,1.85,.74),.4,230);put(1,.78,.0,1.78,(.78,2.15,.72),2.1,230,'#6a6a5c');put(2,0,.25,2.02,(.80,1.95,.66),1.2,200);put(3,.02,.72,1.42,(.66,1.12,.56),.2,170,'#55564f')
    for i in range(12):
        a=.62+i*(2*np.pi-1.24)/11;q=1.32+.12*np.sin(i*2.3);s=.27+.10*((i*5)%4)/3;put(i%4,np.sin(a)*q,-.04,np.cos(a)*q,(s*1.15,s*.95,s),i*1.7,62,['#6b6963','#5f605a','#74706a'][i%3])
    light(t,G_,5,None,.35,1.6);V=np.concatenate(t.V);K=t.K[0];N=np.concatenate(t.N);g=smooth(.35,.95,N[:,1])*smooth(-.35,.35,noise(V,2.7,2))*.75;K+=(rgb('#5d7434')*(.55+.6*K.mean(1,keepdims=True)/.35)-K)*g[:,None]   # moss
    w=np.exp(-(V[:,0]/.36)**2)*(V[:,2]>.7)*(V[:,2]<2.0)*(1-.0*V[:,1]);K*=(1-.45*w)[:,None];t.save('spring')
spring()
# ---------- the tower: lava that cooled slowly and cracked into six-sided columns. a = towards the beach, b = to the side ----------
Q=.92;cols=[];J=np.random.RandomState(8)
for i in range(-7,8):
    for j in range(-7,8):
        a=(i+(j&1)*.5)*1.732*Q+1.03;b=j*1.5*Q;d=np.hypot(a,b)
        if d>7.95:continue
        face=a>6.2 and abs(b)<1.5;top=-J.rand()*.05 if d<6.35 or face else -.9-J.rand()*7.5*(d-5.9)/1.6;cols.append((a,b,top,d))
cols.sort(key=lambda c:-c[3])                                # outermost first: what stands in front is drawn first, so hidden columns cost little
P2=A([(c[0],c[1]) for c in cols]);LOWEST=-18.;ledges=[]
def tower():
    t=Tree();ang=[k*np.pi/3 for k in range(6)]              # flat sides look along these directions
    for n,(a,b,top,d) in enumerate(cols):
        nb=[]
        for w in ang:
            q=np.hypot(P2[:,0]-a-1.732*Q*np.cos(w),P2[:,1]-b-1.732*Q*np.sin(w));m=int(q.argmin());nb.append(cols[m][2] if q[m]<.2 else LOWEST)
        col=rgb(['#63666e','#54575f','#707279','#5b5d65','#686a70'][(n*7)%5])*J.uniform(.9,1.08);cx=A([a,0,b])
        sk=J.uniform(0,1,2);skin=lambda h,y_:((h*.36+sk[0])/4,(y_*.32+4+sk[1])/4)             # where the picture of the stone skin lies on this column
        cr=[w+np.pi/6 for w in ang];Rr=Q*.992
        # joints: the heights where a column cracked across while it cooled
        ys=[top];y=top
        while y>LOWEST:y-=J.uniform(1.1,3.9)*(.7 if J.rand()<.3 else 1);ys.append(max(y,LOWEST))
        jit=[J.uniform(-.018,.018,2) for _ in ys];rs=[Rr*J.uniform(.975,1.) for _ in ys]
        for s,w in enumerate(ang):
            low=nb[s]
            if low>=top-.03:continue
            o=A([np.cos(w),0,np.sin(w)]);side=A([-np.sin(w),0,np.cos(w)])
            for k in range(len(ys)-1):
                hi_,lo_=ys[k],ys[k+1]
                if hi_<=low:break
                lo_=max(lo_,low-.02);c=cx+[jit[k][0],0,jit[k][1]];r=rs[k];g=min(.05,(hi_-lo_)*.3);V=[];N=[];K=[]
                for y_,f in((hi_,.955),(hi_-g,1.),(lo_+g,1.),(lo_,.955)):
                    for q in(-1,1):V.append(c+o*r*.866*f+side*q*r*.5*f+[0,y_,0]);N.append(unit(o+side*q*.30+[0,.5*(f<1)*(1 if y_>(hi_+lo_)/2 else -1),0]));K.append(col*(.74 if f<1 else 1)*J.uniform(.93,1.06))
                t.add(V,N,K,[skin(q*r*.5+s*Q,v_[1]) for v_,q in zip(V,[-1,1]*4)],[q for m in range(3) for q in([m*2,m*2+1,m*2+3],[m*2,m*2+3,m*2+2])])
        if min(nb)<top-.03:                                    # a dark heart, so no light shines through the joints
            for s,w in enumerate(ang):o=A([np.cos(w),0,np.sin(w)]);e=A([-np.sin(w),0,np.cos(w)]);t.add([cx+o*Q*.79+e*q*Q*.456+[0,y_,0] for y_ in(top-.06,LOWEST) for q in(-1,1)],[o]*4,np.tile(col*.5,(4,1)),np.tile(CORE,(4,1)),[[0,1,3],[0,3,2]])
        c=cx+[jit[0][0],0,jit[0][1]];r=rs[0];V=[c+[0,top+(.0 if d<6.4 else J.uniform(-.1,.12)),0]];N=[[0,1,0]];K=[col*1.12]      # the top
        for f,dy in((.80,.0),(.988 if d<6.4 else .955,-.012)):
            for w in cr:V.append(c+A([np.cos(w),0,np.sin(w)])*r*f+[0,top+dy,0]);N.append(unit(A([np.cos(w)*(.05 if f<.9 else .7),1,np.sin(w)*(.05 if f<.9 else .7)])));K.append(col*(1.1 if f<.9 else .7))
        t.add(V,N,K,[skin(v_[0]-a,v_[2]-b) for v_ in V],[[0,1+(k+1)%6,1+k] for k in range(6)]+[q for k in range(6) for q in([1+k,1+(k+1)%6,7+(k+1)%6],[1+k,7+(k+1)%6,7+k])])
        if top<-1.2:ledges.append([round(float(x),2) for x in(a,top,b)])
    # make every triangle look outwards
    V,N,T=[np.concatenate(x) for x in(t.V,t.N,t.T)];fn=np.cross(V[T[:,1]]-V[T[:,0]],V[T[:,2]]-V[T[:,0]]);bad=(fn*N[T].sum(1)).sum(1)<0;T[bad]=T[bad][:,::-1];t.T=[T]
    L_=sunk(V,N,T,None,3.,40);K=np.concatenate(t.K);v=noise(V*[1,.18,1],1.6,4);K*=(1+.14*v+.07*noise(V,3.5,9))[:,None]
    pale=smooth(.2,.8,noise(V*[1,.12,1],2.4,21))*smooth(-9,-.5,V[:,1])*.38;K+=(rgb('#a8a294')-K)*pale[:,None]                     # pale streaks below the edge
    damp=smooth(-9.5,-15.5,V[:,1])*(.55+.45*smooth(-.4,.5,noise(V,1.5,31)));damp=np.clip(damp,0,1);K+=(rgb('#4b5236')-K)*(damp*.6)[:,None]     # moss where it stays wet
    t.K=[K*(.30+.86*L_)[:,None]];t.save('tower');OUT['tower']['ledges']=ledges;print(len(cols),'columns, ledges',len(ledges))
tower()
# a broken piece of column, lying on its side
def piece():
    t=Tree();m=6;V=[];N=[];T=[];K=[]
    for k in range(m):
        w=k*np.pi/3+np.pi/6;o=A([0,np.sin(w+.52),np.cos(w+.52)]);s=A([0,np.cos(w+.52),-np.sin(w+.52)]);b=len(V)
        for x,f in((-.86,.93),(-.80,1.),(.10,1.),(.16,.95),(.22,1.),(.78+.12*np.sin(k*2),.98)):
            for q in(-1,1):V.append(A([x,.40,0])+o*.433*f+s*q*.25*f);N.append(unit(o+s*q*.35));K.append(rgb('#63666e')*(.7 if f<.96 else 1))
        for r in range(5):T+=[[b+r*2,b+r*2+1,b+r*2+3],[b+r*2,b+r*2+3,b+r*2+2]]
    for x,d,i0 in((-.86,-1,0),(.80,1,10)):
        b=len(V);V.append(A([x+.1*d*(d>0),.40,0]));N.append([d,0,0]);K.append(rgb('#74767c'))
        for k in range(m):V.append(V[k*12+i0]);N.append([d,.0,0]);K.append(rgb('#74767c'))
        T+=[[b,b+1+k,b+1+(k+1)%m] for k in range(m)]
    V,N,K,T=A(V),A(N,float),A(K),A(T);fn=np.cross(V[T[:,1]]-V[T[:,0]],V[T[:,2]]-V[T[:,0]]);bad=(fn*N[T].sum(1)).sum(1)<0;T[bad]=T[bad][:,::-1];K=K*(.45+.65*sunk(V,N,T,0.))[:,None];t.add(V,N,K,np.tile(CORE,(len(V),1)),T);t.save('piece')
piece()
# ---------- the listening station: walls of cut stone, broken by the ash. +z looks towards the beach ----------
def block(t,c,half,yaw,col,j=.018,tip=(0,0)):
    M=ry(yaw)@rx(tip[0])@rz(tip[1]);X=A([[x,y,z] for x in(-1,1) for y in(-1,1) for z in(-1,1)],float)*A(half)+R.uniform(-j,j,(8,3));X=X@M.T+A(c)
    for a,s in((0,-1),(0,1),(1,-1),(1,1),(2,-1),(2,1)):
        i=[k for k in range(8) if((k>>(2-a))&1)==(s>0)];p=X[i];n=M[:,a]*s;e=p-p.mean(0);u=unit(e[0]);w=np.cross(n,u);o=np.argsort([np.arctan2(q@w,q@u) for q in e]);t.add(p[o],[unit(n+unit(q)*.22) for q in e[o]],np.tile(col*R.uniform(.96,1.04),(4,1)),np.tile(CORE,(4,1)),[[0,1,2],[0,2,3]])
def wall(t,p0,yaw,length,height,hole=None):                 # height(x) = how much still stands
    d=A([np.cos(yaw),0,-np.sin(yaw)]);H=.235;row=0;y=0.
    while y<2.7:
        x=-(.22 if row%2 else 0)
        while x<length:
            w=R.uniform(.34,.60);x0,x1=max(x,0),min(x+w,length);x+=w;m=(x0+x1)/2
            if x1-x0<.10 or y+H*.6>height(m)+R.uniform(-.10,.10):continue
            if hole and hole[0]<m<hole[1] and hole[2]<y+H/2<hole[3]:continue
            block(t,A(p0)+d*m+[0,y+H/2,0],[(x1-x0)/2-.008,H/2-.007,.165+R.uniform(-.012,.012)],yaw,rgb(['#a79c8f','#978c81','#b0a598','#8f867f','#a19283'][R.randint(5)]))
        y+=H;row+=1
def ruin():
    t=Tree();prof=lambda pts:(lambda x:np.interp(x,[p[0] for p in pts],[p[1] for p in pts]))
    wall(t,[-3.35,0,-5.5],0,6.65,prof([(0,1.7),(.9,2.05),(1.5,1.9),(1.7,1.05),(2.5,1.2),(2.8,2.3),(4.1,2.45),(4.4,1.6),(5.6,1.75),(5.8,.8),(6.65,.6)]),(3.15,3.85,.9,1.85))
    wall(t,[-3.3,0,-5.33],-np.pi/2,2.4,prof([(0,1.8),(1.0,1.5),(1.3,.85),(2.4,.45)]));wall(t,[3.25,0,-5.33],-np.pi/2,1.5,prof([(0,.9),(.9,.75),(1.5,.3)]))
    block(t,[.17,2.0,-5.5],[.52,.11,.18],0,rgb('#8c8279'))                                                            # the stone over the window
    block(t,[0,.86,-3.2],[.86,.075,.41],0,rgb('#a59a8e'),.012)                                                        # the desk
    for q in(-1,1):
        for k in range(3):block(t,[q*.6,.13+.26*k,-3.2],[.12+.01*(k%2),.125,.31],0,rgb(['#8f857c','#9b9187'][k%2]))
    for i in range(15):                                      # blocks that fell
        a=R.uniform(0,6.28);x=[-2.6,-1.6,-.2,1.6,2.6][i%5]+R.uniform(-.5,.5);z=-4.75+R.uniform(-.25,1.0)*(1 if abs(x)>1.2 else .1);block(t,[x,.09,z],[R.uniform(.13,.24),.10,R.uniform(.11,.16)],a,rgb(['#a0958a','#8a8178'][i%2]),.02,(R.uniform(-.25,.25),R.uniform(-.25,.25)))
    V,N,T=[np.concatenate(x) for x in(t.V,t.N,t.T)];fn=np.cross(V[T[:,1]]-V[T[:,0]],V[T[:,2]]-V[T[:,0]]);bad=(fn*N[T].sum(1)).sum(1)<0;T[bad]=T[bad][:,::-1];t.T=[T];K=np.concatenate(t.K);L_=sunk(V,N,T,0.,1.6)
    K*=(1+.12*noise(V,2.6,3))[:,None];g=smooth(.0,-.3,V[:,1]-.45+.3*noise(V,2,8))*.4;K+=(rgb('#6b7050')-K)*g[:,None];t.K=[K*(.38+.74*L_)[:,None]];t.save('ruin')
ruin()
def tube(t,a,b,r0,r1,col,m=6):
    a,b=A(a,float),A(b,float);d=unit(b-a);s=unit(np.cross(d,[.3,.1,1.] if abs(d[2])<.9 else [1.,.2,0]));u=np.cross(d,s);V=[];N=[];T=[]
    for p,r in((a,r0),(b,r1)):
        for j in range(m):w=j*2*np.pi/m;n=s*np.cos(w)+u*np.sin(w);V.append(p+n*r);N.append(n)
    for j in range(m):k=(j+1)%m;T+=[[j,m+j,m+k],[j,m+k,k]]
    t.add(V,N,np.tile(rgb(col)*R.uniform(.88,1.1),(2*m,1)),np.tile(CORE,(2*m,1)),T)
def mast():                                                  # three rusty legs with cross bars, snapped over near the top
    t=Tree();r='#80523c';top=A([2.95,3.55,-4.7]);end=A([4.55,4.35,-4.55]);legs=[A([2.6+.34*np.cos(k*2.094),0,-4.7+.34*np.sin(k*2.094)]) for k in range(3)];up=[top+A([.09*np.cos(k*2.094),0,.09*np.sin(k*2.094)]) for k in range(3)];tip=[end+(u-top)*.7 for u in up]
    for k in range(3):
        tube(t,legs[k],up[k],.030,.024,r,5);tube(t,up[k],tip[k],.022,.016,'#8d5c42',5)
        for i in range(6):f,g_=i/6,(i+1)/6;a=legs[k]+(up[k]-legs[k])*f;b=legs[(k+1)%3]+(up[(k+1)%3]-legs[(k+1)%3])*g_;tube(t,a,b,.011,.011,'#754a37',4)
        for i in range(3):f=(i+.5)/3;tube(t,up[k]+(tip[k]-up[k])*f,up[(k+1)%3]+(tip[(k+1)%3]-up[(k+1)%3])*(f+.2),.009,.009,'#754a37',4)
    tube(t,end,end+[.55,-.12,.05],.013,.008,r,4)
    for z in(-.35,.35):tube(t,end+[.1,0,-z],end+[.1,0,z],.011,.011,r,4)
    w=[end,end+[.05,-1.2,.1],end+[-.12,-2.3,.3],end+[-.5,-3.2,.35]]                                # a loose wire
    for a,b in zip(w,w[1:]):tube(t,a,b,.007,.007,'#2d2725',3)
    t.save('mast')
mast()
def ring():                                                  # stones round the signal fire
    t=Tree();F=[stone(60+i,11,.9,0) for i in range(3)]
    for i in range(12):a=i*.5236;s=.20+.04*(i%3);rock(t,F[i%3],64,'#5b5759',i,ry(i*1.9)@np.diag([s*1.1,s*.95,s]),(np.cos(a)*.98,.03,np.sin(a)*.98),step=.12)
    light(t,'#5b5759',3,None,.2,1.);t.save('ring')
ring()
open(HERE+'/../rocks.js','w').write('// Boulders, the spring, the lava tower and its ruin. Made in Blender by art/rocks.py, do not edit by hand.\nwindow.ROCKS='+json.dumps(OUT,separators=(',',':'))+';\n')
print('rocks.js',os.path.getsize(HERE+'/../rocks.js'));bpy.ops.wm.save_as_mainfile(filepath=HERE+'/rocks.blend',compress=True)
