# Builds the player's character with Blender: one recipe, two bodies. Writes art/woman.blend + woman.js, or art/man.blend + man.js
# Run with:  python art/you.py woman     and     python art/you.py man     (needs: pip install bpy scikit-image scipy)
# Skin, hair and cloth are left white here: the game multiplies in the colours that the player picks.
from figure import *
WHO=sys.argv[1];F=WHO=='woman';by=lambda f,m:f if F else m
H=by(1.19,1.17);EYE=by((1.6175,.0738),(1.6185,.0745));HS.v=H
skeleton(shoulder=by(.157,.188),hip=by(.084,.094),upper=by(.27,.287),fore=by(.245,.262),foot=by(.09,.106),knee=by(.09,.102),eye=EYE,big=H)
sh,el,wr=J['uarmL'],J['farmL'],J['handL'];FX=J['footL'][0];KX=J['shinL'][0]
SHOW=dict(skin='#7d5644',hair='#1f1613',cloth='#3d7f88',trim='#d9a441',fixed='#ffffff')      # only for looking at it in Blender
def piece(slot,tag,*a,**k):
    n=len(PARTS);a=list(a);a.insert(6,'#ffffff');part(*a,**k)
    for p in PARTS[n:]:p.update(slot=slot,tag=tag)
mul=lambda K,c,w:K*(1+(A(c)-1)*w[:,None])
# ---------- clothes ----------
R0,R1,R2=by((.060,.056,.062),(.075,.068,.076))
def sleeve(P):M=mir(P);return add(ell(M,sh+[-.008,-.006,0],[R0,R0+.004,R0]),cap(M,sh,sh+ARM*.24,R1,R2),.03)
def torso(P):
    M=mir(P)
    if F:d=ell(P,[0,1.245,-.006],[.141,.15,.099]);d=add(d,ell(M,[.05,1.243,.056],[.060,.055,.045]),.05);d=add(d,ell(P,[0,1.06,0],[.112,.15,.088]),.08);return add(d,ell(P,[0,.93,-.006],[.147,.10,.111]),.09)
    d=ell(P,[0,1.25,-.006],[.176,.158,.113]);d=add(d,ell(M,[.07,1.275,.058],[.082,.062,.046]),.04);d=add(d,ell(M,[.112,1.2,-.028],[.07,.13,.076]),.06);d=add(d,ell(P,[0,1.04,0],[.136,.16,.099]),.08);return add(d,ell(P,[0,.93,-.004],[.143,.10,.110]),.08)
def top(P,d):                                          # shoulders and sleeves, the same for both outfits
    M=mir(P);d=add(d,cap(M,[0,1.396,-.018],[sh[0]*.82,1.367,-.014],by(.046,.05),by(.052,.063)),.045);return add(d,sleeve(P),.03)
HEM=by(.62,.69)
def tunic0(P,bare=False):
    d=torso(P);y=P[...,1];u=np.clip((.99-y)/.38,0,1);a=by(.139,.149)+by(.070,.062)*u;c=by(.107,.112)+by(.052,.048)*u;fold=1+.018*u*np.sin(np.arctan2(P[...,2],P[...,0])*11)
    d=add(d,np.maximum((np.hypot(P[...,0]/a,(P[...,2]+.004)/c)-fold)*np.minimum(a,c),y-1.0),.05)
    return d if bare else top(P,d)+.0022*np.sin(y*90+P[...,0]*30)*smooth(1.12,1.02,y)*smooth(.94,1.0,y)
def shirt0(P,bare=False):
    d=torso(P);y=P[...,1];u=np.clip((1.02-y)/.17,0,1);a=by(.120,.142)+by(.053,.042)*u;c=by(.098,.106)+by(.034,.034)*u;d=add(d,np.maximum((np.hypot(P[...,0]/a,(P[...,2]+.002)/c)-1-.012*np.sin(np.arctan2(P[...,2],P[...,0])*9)*u)*c,np.maximum(y-1.03,.80-y)),.07)
    return d if bare else top(P,d)+.0028*np.sin(y*70+P[...,0]*24+2*np.sin(P[...,2]*22))*smooth(1.16,1.0,y)
neckhole=lambda P:ell(P,[0,1.452,.034],by([.062,.078,.078],[.072,.080,.080]))
far=lambda P:(mir(P)[...,0]>sh[0]-.02)&(P[...,1]>1.02)
def garment(f,hem):return lambda P:cut(both(P,both(P,f(P),np.where(far(P),(mir(P)-sh)@ARM-by(.215,.20),-1.)),hem-P[...,1]),neckhole(P))
def edging(f,hem):
    def g(P):
        t=(mir(P)-sh)@ARM;d=f(P);d=np.maximum(d-.0035,-d-.007);h=np.abs(P[...,1]-hem-.015)-.014;c=np.where(far(P),np.abs(t-by(.205,.19))-.0115,1.);return both(P,d,np.minimum(np.minimum(h,c),np.abs(neckhole(P))-.0075),.006)
    return g
def sash(P):
    a,c=by((.123,.099),(.147,.110));r=(np.hypot(P[...,0]/a,(P[...,2]+.002)/c)-1)*.108;d=both(P,np.abs(r)-.009,np.abs(P[...,1]-1.03)-.026,.008);z=c-.014
    d=add(d,ell(P,[-.05,1.03,z],[.02,.021,.016]),.008);return add(d,add(cap(P,[-.052,1.015,z+.007],[-.062,.90,z+.03],.009,.014),cap(P,[-.047,1.015,z+.009],[-.036,.925,z+.034],.009,.013),.004),.008)
def legs0(P,g):                                       # g: how loose
    M=mir(P);w=by(0,.006);d=ell(P,[0,.92,-.006],[by(.128,.134),.085,.094]);g=g*smooth(.93,.74,P[...,1]);return add(d,cap(M,J['thighL']+[0,-.03,0],J['shinL'],.076+w+g,.053+w+g),.04)
def leggings(P):return both(P,both(P,legs0(P,.0)+.0015*np.sin(P[...,1]*85+P[...,2]*30),.565-P[...,1]),P[...,1]-.80)
def shorts(P):
    d=legs0(P,.017)+.0035*np.sin(P[...,1]*70+mir(P)[...,0]*30+P[...,2]*24)*smooth(.8,.6,P[...,1]);c=both(P,d-.0045,np.abs(P[...,1]-.535)-.017,.008);return np.minimum(both(P,both(P,d,.52-P[...,1]),P[...,1]-.90),c)
# ---------- skin ----------
KH=by(.88,1.)
def arm(P):
    if F:d=cap(P,sh+ARM*.09,el,.045,.037);d=add(d,cap(P,el,wr,.037,.0252),.03);d=add(d,ell(P,el+ARM*.06+[.006,.004,.004],[.035,.053,.035]),.03)
    else:d=cap(P,sh+ARM*.07,el,.054,.044);d=add(d,ell(P,sh+ARM*.17+Z*.016,[.045,.06,.040]),.04);d=add(d,cap(P,el,wr,.044,.0295),.03);d=add(d,ell(P,el+ARM*.065+[.010,.006,.006],[.041,.058,.041]),.035)
    n=A([ARM[1],-ARM[0],0]);return add(d,fingers(np.full(P.shape[:-1],9.),(P-wr)/KH+wr,wr,n)*KH,.022)
def leg_(P):
    k=by(.91,1.);w=by(0,.006);d=cap(P,[J['thighL'][0],.80,0],J['shinL'],.068+w,.047+w);d=add(d,ell(P,J['shinL']+[0,.0,.016],[.034+w,.044,.032+w]),.025);d=add(d,ell(P,[KX+.002,.37,-.024],[.043+w,.105,.045+w]),.04)
    d=add(d,cap(P,J['shinL'],[FX,.14,-.013],.046+w,.031+w*.6),.03);d=add(d,foot((P-A([FX,0,-.015]))/k+A([.112,0,-.015]))*k,.03);return both(P,d,P[...,1]-.60)
def head0(P,ears=True):
    M=mir(P);U=P.copy();U[...,1]-=by(7,8)*P[...,0]**2
    if F:
        d=ell(P,[0,1.641,-.014],[.087,.102,.104]);d=add(d,ell(P,[0,1.569,.024],[.060,.056,.062]),.045);d=add(d,ell(M,[.042,1.589,.057],[.031,.026,.028]),.03);d=add(d,ell(P,[0,1.5255,.063],[.025,.019,.022]),.03);d=add(d,ell(M,[.03,1.643,.082],[.028,.007,.011]),.02);d=cut(d,ell(M,[.034,1.6155,.112],[.0255,.017,.024]),.02)
        d=add(d,cap(P,[0,1.622,.092],[0,1.590,.1045],.0066,.0112),.014);d=add(d,ell(M,[.0112,1.5850,.1005],[.0102,.0080,.0105]),.008);d=add(d,ell(U,[0,1.5565,.0845],[.0265,.0070,.0112]),.006);d=add(d,ell(U,[0,1.5435,.0832],[.0235,.0086,.0118]),.006)
    else:
        d=ell(P,[0,1.640,-.014],[.0875,.104,.106]);d=add(d,ell(P,[0,1.564,.025],[.069,.062,.067]),.05);d=add(d,ell(M,[.045,1.584,.055],[.030,.027,.029]),.03);d=add(d,ell(P,[0,1.5190,.066],[.036,.0235,.026]),.03);d=add(d,ell(M,[.03,1.642,.082],[.029,.0098,.014]),.018);d=cut(d,ell(M,[.034,1.6155,.112],[.0245,.0168,.024]),.02)
        d=add(d,cap(P,[0,1.629,.092],[0,1.587,.110],.0084,.0125),.014);d=add(d,ell(M,[.0122,1.5815,.102],[.0112,.0088,.0115]),.008);d=add(d,ell(U,[0,1.5520,.0875],[.0300,.0068,.0118]),.007);d=add(d,ell(U,[0,1.5400,.0862],[.0265,.0082,.0124]),.006)
    if not ears:return d
    e=ell(M,[.091,1.605,-.012],[.012,.029,.0192]);return add(d,cut(e,ell(M,[.1005,1.607,-.006],[.0077,.0165,.0103]),.006),.01)
def head(P):
    d=add(head0(big(P))*H,cap(P,[0,1.36,-.012],[0,1.55,-.006],by(.050,.066),by(.046,.060)),.03);return add(d,ell(P,[0,1.350,.012],by([.078,.045,.040],[.092,.047,.053])),.035)
def faceP(V,N,K):
    Q=big(V);U=Q.copy();U[:,1]-=by(7,8)*Q[:,0]**2;M=mir(Q);a,b=by((1.5565,1.5435),(1.5520,1.5400));w=by(.0275,.029);lip=np.minimum(ell(U,[0,a,.087],[w,.0076,.016]),ell(U,[0,b,.0855],[w-.003,.0094,.0165]))
    K=mul(K,by([1.0,.80,.78],[.98,.84,.83]),smooth(.0025,-.001,lip));K=mul(K,[.52,.44,.46],smooth(.0020,.0005,np.abs(U[:,1]-(a+b)/2))*smooth(w+.001,w-.005,np.abs(Q[:,0]))*(Q[:,2]>.07));K=mul(K,[1.14,1.02,1.02],.8*smooth(.03,.0,np.linalg.norm(M-[.045,1.591,.08],axis=1)))
    return mul(K,[.72,.66,.68],by(.55,.4)*smooth(.016,.004,np.abs(np.linalg.norm(M[:,:2]-[.035,EYE[0]],axis=1)-.0215))*(Q[:,2]>.06)*(Q[:,1]>1.612))
def palm(V,N,K):t=(V-wr)@ARM;return mul(K,[1.30,1.22,1.20],.75*smooth(.1,.7,N@A([ARM[1],-ARM[0],0]))*smooth(.0,.03,t))
def bracelet(P):
    c=wr-ARM*.035;v=P-c;h=v@ARM;r=np.linalg.norm(v-h[...,None]*ARM,axis=-1);return np.hypot(r-by(.031,.036),h/1.25)-.0078
# ---------- hair: 0 short, 1 afro, 2 locs, 3 ponytail, 4 headwrap ----------
def hairline(Q,up=0):M=mir(Q);f=smooth(-.01,.05,Q[...,2]);return f*(by(1.698,1.694)+up-1.75*np.maximum(M[...,0]-.024,0)**1.32)+(1-f)*(1.645-smooth(0,-.07,Q[...,2])*.09)
def scalp(P,grow,tex=0.,up=0):Q=big(P);return both(P,head0(Q,False)*H-grow-tex,hairline(Q,up)-Q[...,1],.012)
curl=lambda P,f:np.sin(P[...,0]*f+2*np.sin(P[...,1]*f*.45))*np.sin(P[...,1]*f*1.04+1)*np.sin(P[...,2]*f*.97)
def short(P):
    Q=big(P);M=mir(Q);d=head0(Q,False)*H-by(.0125,.0095)-by(.012,.015)*smooth(1.66,1.76,Q[...,1])-.0030*curl(P,190);burn=np.maximum(np.maximum(np.abs(M[...,2]-.016)-.010,by(1.600,1.582)-Q[...,1]),.06-M[...,0]);return both(P,d,add(hairline(Q)-Q[...,1],burn,.014),.012)
def afro(P):
    Q=big(P);d=add(ell(Q,[0,1.715,-.040],[.150,.132,.142]),ell(Q,[0,1.655,-.062],[.140,.105,.115]),.05);d=add(d,ell(Q,[0,1.74,.018],[.112,.082,.085]),.05)*H-.0045*curl(P,95)-.002*curl(P[...,::-1],190)
    M=mir(Q);face=np.maximum(np.maximum(M[...,0]-.094,Q[...,1]-(1.702-1.2*M[...,0]**1.6)),.012-Q[...,2]);d=cut(d,face*H,.02);return add(d,scalp(P,.012),.01)
ROOT=[]
for ring,(n,el_,l0) in enumerate([(9,.35,.30),(12,.80,.27),(13,1.20,.22)]):
    for i in range(n):
        a=-np.pi/2+(i+.5*(ring%2))*2*np.pi/n                    # angle round the head; the front stays open
        if np.sin(a)>[.30,.10,-.05][ring]:continue
        ROOT.append((a,el_,l0+.03*np.sin(i*2.4+ring)))
def locs(P):
    d=scalp(P,.0125,.0015*np.sin(np.arctan2(P[...,0],P[...,2]+.02)*24))
    for a,e,l in ROOT:
        o=A([np.cos(a),0,np.sin(a)]);c=A([0,1.645,-.018]);pt=lambda r,y:C0+(c+[o[0]*r[0],y,o[2]*r[1]]-C0)*H;k=e
        p0=pt((.088*np.sin(k),.104*np.sin(k)),.106*np.cos(k));p1=pt((.101,.116),.012+.02*np.cos(k*2));p2=pt((.108+.010*np.sin(a*5),.124),-.075);p3=p2+A([o[0]*.004-.006*np.sin(a*3),-(l-.12),o[2]*.002])
        w=.0016*np.sin(P[...,1]*150+a*7);d=add(d,np.minimum(np.minimum(cap(P,p0,p1,.0125,.0135),cap(P,p1,p2,.0135,.0128)),cap(P,p2,p3,.0128,.0095))+w,.004)
    return d
def tail(P):
    Q=big(P);a=np.arctan2(Q[...,0],Q[...,2]+.13);d=scalp(P,.0098,.0014*np.sin(a*30));c=C0+(A([0,1.700,-.150])-C0)*H;t=add(ell(P,c+[0,-.012,-.050],[.060,.066,.055]),ell(P,c+[0,-.105,-.062],[.050,.085,.046]),.05);t=add(t,ell(P,c+[0,-.195,-.052],[.027,.055,.026]),.05)-.0035*curl(P,120)
    return add(d,t,.012)
def tie(P):c=C0+(A([0,1.700,-.150])-C0)*H;ax=unit([0,.12,-1]);v=P-c-[0,0,.001];h=v@ax;r=np.linalg.norm(v-h[...,None]*ax,axis=-1);return np.hypot(r-.032,h/1.4)-.0115
def wrap(P):
    Q=big(P);M=mir(Q);y=Q[...,1];z=Q[...,2];line=1.690+.0*z-smooth(.03,-.09,z)*.075;tilt=y+.42*z+.10*np.abs(Q[...,0]);d=add(head0(Q,False),ell(Q,[0,1.715,-.045],[.102,.085,.105]),.04)*H-.016-.0032*np.sin(tilt*170);d=both(P,d,(line-y)*H,.012)
    k=lambda *c:C0+(A(c)-C0)*H;b=ell(P,k(.0,1.800,.022),[.050,.034,.036]);b=add(b,ell(P,k(.040,1.812,.000),[.040,.030,.034]),.012);b=add(b,ell(P,k(-.040,1.812,.000),[.040,.030,.034]),.012);b=add(b,ell(P,k(0,1.828,-.024),[.046,.032,.036]),.014)-.0022*np.sin(P[...,0]*130+P[...,1]*90);return add(d,b,.014)
X0=[-.24,1.24,-.36];X1=[.24,1.98,.19]
sx=by(.40,.46)
for tag,f,hem in(('o0',tunic0,HEM),('o1',shirt0,.835)):
    piece('cloth',tag,'tunic',garment(f,hem),[-sx,hem-.03,-.2],[sx,1.46,.2],.008,2300 if tag=='o0' else 2000);piece('trim',tag,'trim',edging(f,hem),[-sx,hem-.03,-.2],[sx,1.46,.2],.0055,1500)
piece('trim','o0','sash',sash,[-.18,.86,-.14],[.18,1.1,.17],.005,650)
piece('cloth','o0','trousersA',leggings,[-.2,.54,-.14],[.2,.84,.14],.0075,700,paint=lambda V,N,K:K*.52);piece('trim','o1','trousersB',shorts,[-.24,.49,-.16],[.24,.99,.16],.0075,1200)
piece('skin','','arm',arm,[.16,.74,-.1],[.66,1.36,.11],.0042,by(1150,1250),mirror=True,paint=palm);piece('trim','','bracelet',bracelet,[wr[0]-.09,wr[1]-.04,-.06],[wr[0]+.05,wr[1]+.09,.05],.004,170,mirror=True)
piece('skin','','leg',leg_,[.0,-.01,-.09],[.2,.72,.2],.0052,by(1000,1050),mirror=True);piece('skin','','head',head,[-.16,1.26,-.15],[.16,1.8,.17],.0042,2500,paint=faceP)
piece('hair','h0','hair',short,X0,X1,.005,1300);piece('hair','h1','hair',afro,X0,X1,.0065,2400);piece('hair','h2','hair',locs,X0,X1,.0042,3800);piece('hair','h3','hair',tail,X0,X1,.005,2000);piece('trim','h3','tie',tie,X0,X1,.0045,240);piece('trim','h4','hair',wrap,X0,X1,.005,1900)
n0=len(PARTS);eyes('#4a2c1a','#1c1514','#ddd2d0','#c4c4c4',(by(.0350,.0342),*EYE),by(.0218,.0205),(lambda P,q:np.minimum(cap(big(P),[q*.0170,1.6535,.0985],[q*.038,1.6590,.0930],.0024,.0032),cap(big(P),[q*.038,1.6590,.0930],[q*.060,1.6530,.0735],.0032,.0016))*H) if F else (lambda P,q:np.minimum(cap(big(P),[q*.0160,1.6530,.0995],[q*.037,1.6570,.0960],.0040,.0046),cap(big(P),[q*.037,1.6570,.0960],[q*.060,1.6510,.0770],.0046,.0024))*H))
for p in PARTS[n0:]:p.update(slot=dict(lid='skin',brow='hair').get(p['name'],'fixed'),tag='')
for q in by((-1,1),()):V,N,T,K,_=ball(C0+(A([q*.0985,1.571,-.006])-C0)*H,.0095,'#d9b26a',6,9);PARTS.append(dict(name='earring',V=V,N=N,T=T,K=K,bone='head',slot='fixed',tag=''))
for p in PARTS:p['tint']=rgb(SHOW[p['slot']])
def sees(p,q):
    if q is p:return True
    if p['name'][:3]=='leg':return q['tag']=='' or q['name']=='trousersB'
    return q['tag'] in('',p['tag']) or (p['tag'][:1]!='o' and q['tag']=='o0')
shade(sees)
# ---------- your own two hands, close up: seen all the time, so they get more detail ----------
def close(f,lo,hi,n,paint,br):
    V,T=sculpt(f,lo,hi,.0034);V,T=thin('close',V,T,n);N=normals(f,V);K=paint(V,N,np.ones((len(V),3)));b0,b1,r=br;ax=unit(A(b1)-A(b0));mid=A(b0)
    def ring(P):v=P-mid;h=v@ax;q=np.linalg.norm(v-h[...,None]*ax,axis=-1);return np.hypot(q-r,h/1.3)-.0085
    W,S=sculpt(ring,mid-.07,mid+.07,.004);W,S=thin('ring',W,S,320);M=normals(ring,W);V2,N2,K2,T2=np.concatenate([V,W]),np.concatenate([N,M]),np.concatenate([K,np.ones((len(W),3))]),np.concatenate([T,S+len(V)])
    fn=np.cross(V2[T2[:,1]]-V2[T2[:,0]],V2[T2[:,2]]-V2[T2[:,0]]);bad=(fn*N2[T2].sum(1)).sum(1)<0;T2[bad]=T2[bad][:,::-1];tr=BVHTree.FromPolygons([Vector(v) for v in V2],T2.tolist())
    for i,(v,nn) in enumerate(zip(V2,N2)):
        D=DIR_*np.sign(DIR_@nn)[:,None];w=D@nn;h=A([1-x/.07 if (x:=tr.ray_cast(Vector(v+nn*.002),Vector(d),.07)[3]) else 0 for d in D]);K2[i]*=1-.6*(w*h).sum()/w.sum()
    print('close hand',len(V2),len(T2));return dict(v=b64(np.round(V2*16000).astype('<i2')),n=b64(np.round(N2*127).astype('i1')),c=b64(np.round(np.clip(K2/1.5,0,1)*255).astype('u1')),t=b64(T2.astype('<u2')),skin=len(V))
import figure;DIR_=figure.DIR;g=by(.90,1.04)
def nail(V,K,at,w=1.):return mul(K,[1.35,1.22,1.20],w*smooth(.0085,.0065,np.linalg.norm(V-A(at),axis=1)))
def fist(P):                                             # x right, y up, z towards you. The handle stands along y, through x=z=0
    W=A([.050,-.112,.058]);d=cap(P,[.115,-.46,.30],W,.056*g,.032*g);d=add(d,ell(P,[.083,-.29,.185],[.052*g,.12,.055*g]),.04);d=add(d,ell(P,[.036,-.062,.022],[.021*g,.044,.038]),.03)
    for i in range(4):
        y=-.018-.0212*i;k=A([.038,y,-.024+.003*abs(i-1)]);l=[1,1.04,1.,.86][i];a=A([.012,y-.002,-.0385*l]);b=A([-.0265*l,y-.003,-.021]);c=A([-.0285,y-.004,.006*l]);d=add(d,cap(P,W+[-.004,.018-.006*i,-.012],k,.017*g,.0142*g),.02)
        f=np.minimum(cap(P,k,a,.0138*g,.0126*g),np.minimum(cap(P,a,b,.0126*g,.0116*g),cap(P,b,c,.0116*g,.0098*g)));d=add(d,f,.006)
    t=add(cap(P,W+[-.004,.022,.0],[.027,-.050,.047],.021*g,.0175*g),cap(P,[.027,-.050,.047],[.002,-.030,.0415],.0175*g,.0142*g),.01);t=np.minimum(t,cap(P,[.002,-.030,.0415],[-.024,-.022,.027],.0142*g,.0112*g));return add(d,t,.012)
def fistP(V,N,K):return mul(nail(V,K,[-.021,-.0175,.0385*by(.97,1.02)],.8),[.86,.80,.80],.6*smooth(.012,.0,np.linalg.norm(V-[.002,-.030,.056],axis=1)))
hands=dict(fist=close(fist,[-.06,-.47,-.08],[.19,.02,.37],1900,fistP,([.0575,-.150,.0845],[.050,-.112,.058],by(.0335,.0385))))
# ---------- which bone moves what ----------
arms=['uarm','farm','hand','fing'];ALLOW={'trousersA':['hips','thighR','thighL','shinR','shinL'],'trousersB':['hips','thighR','thighL','shinR','shinL']}
for s in'RL':ALLOW['arm'+s]=[b+s for b in arms];ALLOW['leg'+s]=[b+s for b in('thigh','shin','foot','toe')]
def headW(W,I,V,y):a=smooth(1.455,1.53,y);b=smooth(1.38,1.44,y);W[:,I('head')]=a;W[:,I('neck')]=(1-a)*b;W[:,I('chest')]=(1-a)*(1-b)
def only(**k):
    def f(W,I,V,y):
        for b in k:W[:,I(b)]=k[b]
    return f
def cloth(W,I,V,y):
    W[:]=0;k=smooth(-.012,.04,torso(V)-sleeve(V))*(y>1.05);up=smooth(1.24,1.35,y)
    for s,q in(('R',-1),('L',1)):
        on=V[:,0]*q>0;W[:,I('uarm'+s)]=np.where(on,k,0);W[:,I('clav'+s)]=np.where(on,(1-k)*up*.6*smooth(.03,.11,V[:,0]*q),0)
    low=1-W.sum(1);a=smooth(1.10,1.20,y);b=smooth(.97,1.07,y);h=smooth(.79,.97,y);l=smooth(-.055,.055,V[:,0])
    W[:,I('chest')]=low*a;W[:,I('spine')]=low*(1-a)*b;r=low*(1-a)*(1-b);W[:,I('hips')]=r*h;W[:,I('thighL')]=r*(1-h)*l;W[:,I('thighR')]=r*(1-h)*(1-l)
def sashW(W,I,V,y):h=smooth(1.02,.90,y)*.35;W[:,I('spine')]=.55*(1-h);W[:,I('hips')]=.45*(1-h);W[:,I('thighR')]=h
build(WHO,ALLOW,dict(hair=only(head=1),tie=only(head=1),head=headW,tunic=cloth,trim=cloth,sash=sashW,braceletR=only(farmR=1),braceletL=only(farmL=1)))
for p in PARTS:
    p['o'].hide_viewport=p['o'].hide_render=p['tag'] not in('','o0','h0');p['K']=p['K']/1.5
# ---------- movements ----------
OUT_=by(9,13);SW=by(1.,.55)
def idle(t):
    b=S_(t,2);w=S_(t);return dict(hips=[.013*w,-.010-.002*b,0],hipsR=[0,-3*w,1.6*w*SW],spine=[1-.7*b,1*w,-1.1*w*SW],chest=[-1-1.3*b,2*w,-.7*w*SW],neck=[2,0,0],head=[-1+.6*b,-2*w,1.2*w*SW],footR=(by(.012,-.02),-.02,0,0,by(-3,-6)),footL=(by(-.012,.02),.03,0,0,5),armR=dict(swing=3+1.5*w,out=OUT_+.6*b,elbow=19,shrug=.8*b),armL=dict(swing=1-1.5*w,out=OUT_+.6*b,elbow=21,shrug=.8*b))
def wave(t):
    o=idle(t);w=S_(t,2);o['armR']=dict(to=[-.31-.075*w,1.60-.012*abs(w),.17],pole=[-.75,-.65,-.05],dir=[-.32*w,1,.05],palm=[.1,-.05,1],curl=-20,shrug=5);o['head']=[-2,-3,-4+1.5*w];o['chest'][2]=1.5;return o
def walk(t):
    c=S_(t,1,.25);zR,yR,pR=leg(t,.6,.375,.066,16,41);zL,yL,pL=leg(t+.5,.6,.375,.066,16,41);b=np.cos(4*np.pi*t);side=S_(t,1,-.02);f=by(.026,.010)
    return dict(hips=[-.019*side,-.045-.018*b,0],hipsR=[3,8*c,-3.6*side*SW],spine=[1,-3*c,2.3*side*SW],chest=[0,-9*c,1.6*side],neck=[-1,3*c,0],head=[-2,1*c,0],footR=(f,zR,yR,pR,0),footL=(-f,zL,yL,pL,0),armR=dict(swing=-25*c+2,out=OUT_,elbow=25-14*c),armL=dict(swing=25*c+2,out=OUT_,elbow=25+14*c))
def run(t):
    c=S_(t,1,.22);zR,yR,pR=leg(t,.38,.39,.22,6,50);zL,yL,pL=leg(t+.5,.38,.39,.22,6,50);b=np.cos(4*np.pi*(t-.17));f=by(.03,.022)
    return dict(hips=[0,-.052-.034*b,0],hipsR=[8,10*c,0],spine=[4,-5*c,0],chest=[2,-14*c,0],neck=[-5,4*c,0],head=[-8,4*c,0],footR=(f,zR-.02,yR+max(0,-b)*.03,pR,0),footL=(-f,zL-.02,yL+max(0,-b)*.03,pL,0),armR=dict(swing=-42*c+4,out=OUT_+1,elbow=87-14*c,**{'in':.3}),armL=dict(swing=42*c+4,out=OUT_+1,elbow=87+14*c,**{'in':.3}))
def sit(t):                                              # in the boat
    b=.5-.5*np.cos(4*np.pi*t);w=S_(t);sx_=by(-.03,.02);h=lambda q:dict(to=[q*by(.125,.17),.62,.335],pole=[q*.8,-.35,-.4],dir=[-q*.1,-.35,1],palm=[-q*.1,-1,-.35],curl=-10,shrug=1.5*b)
    return dict(hips=[0,-.47,0],knee=[by(.12,.22),1,.2],hipsR=[-4,0,1*w],spine=[7-1.5*b,0,-1*w],chest=[4-2.5*b,0,-1*w],neck=[2,0,0],head=[-4+b,3*w,0],footR=(-sx_,.47,0,0,-5) if F else (-.03,.47,0,0,-8),footL=(sx_,.47,0,0,5) if F else (.03,.47,0,0,8),armR=h(-1),armL=h(1))
def swim(t):                                             # breaststroke, made standing up; the game lays the body flat
    def k(ax,ay,az,fx,fh,fz,p,kn,hd,ch,d):return dict(ax=ax,ay=ay,az=az,fx=fx,fh=fh,fz=fz,p=p,kn=kn,hd=hd,ch=ch,d=d)
    G_=k(.07,1.90,.10,-.045,-.05,-.03,62,[.2,0,1.],-30,-4,[-.1,1,.05]);K=[(0,G_),(.10,G_),(.32,k(.50,1.56,.10,-.04,-.04,-.05,62,[.2,0,1.],-34,-8,[.5,.6,.5])),(.48,k(.17,1.26,.24,.0,.12,-.10,50,[.6,0,1.],-40,-14,[-.5,.6,.4])),(.62,k(.06,1.44,.23,.05,.33,-.10,30,[1.,0,.8],-34,-10,[-.2,1,.2])),(.76,k(.06,1.74,.15,.17,.20,-.10,15,[1.,0,.5],-26,-5,[-.1,1,.1])),(1,G_)]
    o=keys(K,t);up=float(smooth(1.4,1.8,o['ay']));a=lambda q:dict(to=[q*o['ax'],o['ay'],o['az']],pole=[q*1.,-.35,-.25+.1*up],dir=[q*o['d'][0],o['d'][1],o['d'][2]],palm=[-q*.35,-.25,.9],curl=-18,shrug=16*up)
    return dict(hipsR=[-2,0,0],spine=[-3,0,0],chest=[float(o['ch']),0,0],neck=[-14,0,0],head=[float(o['hd']),0,0],knee=list(o['kn']),footR=(-float(o['fx']),float(o['fz']),float(o['fh']),float(o['p']),0),footL=(float(o['fx']),float(o['fz']),float(o['fh']),float(o['p']),0),armR=a(-1),armL=a(1))
TILT=rx(.42)@rz(.10)
def hold(t):o=idle(0);o['prop']=[A([by(-.215,-.25),1.10,.30]),TILT];o['armR']=dict(to=[0,0,0],on=1,grip=[0,1,0],pole=[-.55,-.8,-.25],curl=6);return o
D,X=pose(hold(0));inv=D['handR'].T;grip=[*np.round(inv@(X['prop']-X['handR']),4).tolist(),*np.round(quat(inv@TILT),5).tolist()]
v=t=0;sets=[]
for p in PARTS:sets.append([p['name'],p['tag'],p['slot'],v,len(p['V']),t,len(p['T'])]);v+=len(p['V']);t+=len(p['T'])
CLIPS={'idle':(idle,4.4,24,1),'wave':(wave,1.3,24,1),'walk':(walk,1.,24,1),'run':(run,.68,20,1),'swim':(swim,1.9,36,1),'sit':(sit,5.,20,1),'hold':(hold,1.,1,0)}
finish(WHO,CLIPS,None,dict(sets=sets,grip=grip,**hands))
