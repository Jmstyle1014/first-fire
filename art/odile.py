# Builds Miss Odile with Blender. Writes art/odile.blend (open this in Blender) and odile.js (what the game loads)
# Run with:  python art/odile.py     (needs: pip install bpy scikit-image scipy)
from figure import *
SKIN,HAIR,CLOTH,DARK,GOLD='#694332','#bdb7b0','#a8475a','#efe3c8','#d9a441'
skeleton(shoulder=.156,hip=.092,upper=.27,fore=.245,foot=.088,knee=.088,eye=(1.6170,.0735),big=1.2);HS.v=1.2;H=1.2
sh,el,wr=J['uarmL'],J['farmL'],J['handL']
# ---------- clothes ----------
def sleeve(P):M=mir(P);return add(ell(M,sh+[-.008,-.006,0],[.060,.064,.060]),cap(M,sh,sh+ARM*.24,.062,.066),.03)
def tunic0(P,bare=False):
    M=mir(P);y=P[...,1];d=ell(P,[0,1.245,-.006],[.150,.155,.112]);d=add(d,ell(M,[.056,1.212,.066],[.070,.066,.056]),.05);d=add(d,ell(P,[0,1.06,.010],[.146,.15,.124]),.08)
    d=add(d,ell(P,[0,.93,-.004],[.178,.12,.146]),.09);u=np.clip((1.0-y)/.78,0,1);a=.172+.066*u;c=.140+.056*u;fold=1+.026*u*np.sin(np.arctan2(P[...,2],P[...,0])*13)
    skirt=np.maximum((np.hypot(P[...,0]/a,(P[...,2]+.004)/c)-fold)*np.minimum(a,c),y-1.02);d=add(d,skirt,.05)
    if bare:return d
    d=add(d,cap(M,[0,1.396,-.018],[.128,1.366,-.014],.046,.052),.045);d=add(d,sleeve(P),.03)
    d=d+.0022*np.sin(y*90+P[...,0]*30)*smooth(1.12,1.02,y)*smooth(.94,1.0,y);return d
neckhole=lambda P:ell(P,[0,1.452,.034],[.062,.078,.078])
def tunic(P):
    M=mir(P);t=(M-sh)@ARM;d=both(P,tunic0(P),np.where((M[...,0]>.13)&(P[...,1]>1.02),t-.215,-1.));d=both(P,d,.225-P[...,1]);y=P[...,1];w=.121+.03*np.clip((1.0-y)/.6,0,1)      # the dress steps back under the apron, so it never pokes through
    hid=np.maximum(np.maximum(np.abs(P[...,0])-w,np.maximum(.408-y,y-1.075)),np.maximum(.05-P[...,2],-tunic0(P)-.028));d=both(P,d,-hid,.006);return cut(d,neckhole(P))
def trim(P):
    M=mir(P);t=(M-sh)@ARM;d=tunic0(P);d=np.maximum(d-.0035,-d-.007);hem=np.abs(P[...,1]-.243)-.016;cuff=np.where((M[...,0]>.13)&(P[...,1]>1.02),np.abs(t-.205)-.0115,1.);neck=np.abs(neckhole(P))-.0075
    return both(P,d,np.minimum(np.minimum(hem,cuff),neck),.006)
def apron(P):                                       # tied at the waist, with a pocket
    y=P[...,1];d=tunic0(P);w=.128+.03*np.clip((1.0-y)/.6,0,1);shell=np.maximum(d-.0105,-d-.006);panel=np.maximum(np.maximum(np.abs(P[...,0])-w,np.maximum(.40-y,y-1.09)),.03-P[...,2]);bandy=np.abs(y-1.075)-.021
    k=both(P,shell,np.minimum(panel,bandy),.008);pk=np.maximum(np.maximum(d-.017,-d-.004),np.maximum(np.abs(P[...,0]-.0)-.072,np.maximum(.70-y,y-.835)));pk=np.maximum(pk,.03-P[...,2]);return add(k,pk,.004)
# ---------- skin ----------
def arm(P):
    d=cap(P,sh+ARM*.09,el,.053,.043);d=add(d,cap(P,el,wr,.043,.0265),.03);d=add(d,ell(P,el+ARM*.06+[.006,.004,.004],[.034,.052,.034]),.03)
    k=.87;n=A([ARM[1],-ARM[0],0]);h=fingers(np.full(P.shape[:-1],9.),(P-wr)/k+wr,wr,n)*k;return add(d,h,.022)
def foot_(P):k=.9;return foot((P-A([.088,0,-.015]))/k+A([.112,0,-.015]))*k
def head0(P,ears=True):
    M=mir(P);d=ell(P,[0,1.642,-.014],[.086,.103,.104]);d=add(d,ell(P,[0,1.566,.024],[.066,.056,.062]),.045);d=add(d,ell(M,[.045,1.584,.058],[.033,.028,.031]),.03)
    d=add(d,ell(P,[0,1.524,.064],[.023,.019,.022]),.03);d=add(d,ell(M,[.03,1.643,.082],[.028,.007,.011]),.02);d=cut(d,ell(M,[.034,1.615,.112],[.025,.0165,.024]),.02)
    d=add(d,cap(P,[0,1.627,.092],[0,1.591,.105],.0068,.0105),.014);d=add(d,ell(M,[.0105,1.5855,.101],[.0098,.0078,.0105]),.008)
    U=P.copy();U[...,1]-=7*P[...,0]**2;d=add(d,ell(U,[0,1.5565,.0845],[.0255,.0072,.0112]),.006);d=add(d,ell(U,[0,1.5435,.0832],[.0225,.0090,.0118]),.006)
    if not ears:return d
    e=ell(M,[.090,1.606,-.012],[.0115,.028,.0185]);return add(d,cut(e,ell(M,[.0995,1.608,-.006],[.0075,.016,.010]),.006),.01)
def head(P):
    d=add(head0(big(P))*H,cap(P,[0,1.36,-.012],[0,1.55,-.006],.053,.050),.03);return add(d,ell(P,[0,1.350,.012],[.078,.045,.050]),.035)
def faceP(V,N,K):
    Q=big(V);U=Q.copy();U[:,1]-=7*Q[:,0]**2;M=mir(Q);lip=np.minimum(ell(U,[0,1.5565,.0865],[.0275,.0078,.016]),ell(U,[0,1.5435,.085],[.0245,.0098,.0165]))
    K=mix(K,'#8c4d45',smooth(.0025,-.001,lip));K=mix(K,'#3a1c1a',smooth(.0020,.0005,np.abs(U[:,1]-1.5500))*smooth(.030,.025,np.abs(Q[:,0]))*(Q[:,2]>.07));K=mix(K,'#95604f',.6*smooth(.03,.0,np.linalg.norm(M-[.045,1.592,.08],axis=1)))
    return mix(K,'#5d3a30',.55*smooth(.016,.004,np.abs(np.linalg.norm(M[:,:2]-[.035,1.617],axis=1)-.0215))*(Q[:,2]>.06)*(Q[:,1]>1.612))
def hair(P):                                        # grey hair, showing under the head tie
    Q=big(P);M=mir(Q);f=smooth(-.01,.05,Q[...,2]);line=f*(1.690-1.5*np.maximum(M[...,0]-.02,0)**1.3)+(1-f)*(1.632-smooth(0,-.07,Q[...,2])*.07);a=np.arctan2(Q[...,0],Q[...,2]);d=head0(Q,False)*H-.0095-.0022*np.sin(a*38)*np.sin(Q[...,1]*170);d=both(P,d,line-Q[...,1],.012);return both(P,d,Q[...,1]-1.72)
def tie(P):                                         # a head tie wound round and knotted at the front
    Q=big(P);y=Q[...,1];z=Q[...,2];low=1.686-smooth(.09,-.10,z)*.055;f=np.sin((y-z*.35)*95+Q[...,0]*14)
    d=np.minimum(ell(Q,[0,1.696,-.020],[.101,.088,.117]),99);d=add(d,ell(Q,[0,1.752,-.045],[.080,.052,.086]),.04)-.0018*f;d=both(P,d,low-y,.012);a=ell(Q,[.020,1.735,.082],[.020,.018,.018])
    for x,yy,r in((-.012,1.742,1.05),(.054,1.744,-1.15)):
        v=Q-A([x,yy,.078]);c,s_=np.cos(r),np.sin(r);X=v[...,0]*c+v[...,1]*s_;Y=-v[...,0]*s_+v[...,1]*c;a=add(a,ell(np.stack([X,Y,v[...,2]],-1),[0,0,0],[.017,.030,.012]),.012)
    return add(d,a,.010)*H
def madras(V,N,K):                                  # checks of red, gold and green, like the island's festival cloth
    Q=big(V);u=np.arctan2(Q[:,0],Q[:,2]+.02)*3.0;v=(Q[:,1]-Q[:,2]*.35)*30;s_=lambda t,w:smooth(w+.10,w-.10,np.abs((t%1)-.5));K=mix(K,'#c2402f',.85*s_(u,.17));K=mix(K,'#b8372c',.75*s_(v,.17));K=mix(K,'#2f6b4a',.9*s_(u+.5,.06));return mix(K,'#2f6b4a',.9*s_(v+.5,.07))
def glasses(P):
    Q=big(P);M=mir(Q);v=M-A([.0365,1.6140,.1010]);n=unit([.22,.05,1.]);h=v@n;r=np.linalg.norm(v-h[...,None]*n,axis=-1);d=np.hypot(r-.0265,h)-.0026
    d=np.minimum(d,cap(P,[0,1.6215,.1075],[.0125,1.6200,.1065],.0024,.0024) if 0 else cap(M,[0,1.6225,.1080],[.0120,1.6210,.1070],.0024,.0024));return np.minimum(d,cap(M,[.0620,1.6190,.0945],[.0905,1.6200,.010],.0022,.0022))*H
part('tunic',tunic,[-.4,.2,-.26],[.4,1.46,.26],.0085,3000,CLOTH);part('trim',trim,[-.4,.2,-.26],[.4,1.46,.26],.0062,1900,GOLD);part('apron',apron,[-.24,.38,-.2],[.24,1.12,.26],.0058,1700,DARK)
palm=lambda V,N,K:mix(K,'#a8776a',.7*smooth(.1,.7,N@A([ARM[1],-ARM[0],0]))*smooth(.0,.03,(V-wr)@ARM))
part('arm',arm,[.16,.8,-.09],[.6,1.34,.1],.0042,1150,SKIN,True,palm);part('foot',foot_,[.02,-.01,-.09],[.16,.29,.18],.0048,480,SKIN,True)
part('head',head,[-.15,1.26,-.15],[.15,1.8,.16],.0042,2700,SKIN,False,faceP);part('hair',hair,[-.14,1.5,-.2],[.14,1.80,.16],.0045,1100,HAIR);part('tie',tie,[-.15,1.6,-.2],[.15,1.93,.18],.0045,1900,'#e3b04a',False,madras);part('glasses',glasses,[-.13,1.55,-.03],[.13,1.68,.17],.0021,900,GOLD)
eyes('#4a2c1a','#120b0a','#6d4839',HAIR,(.0345,1.6170,.0735),.0215,lambda P,q:np.minimum(np.minimum(cap(big(P),[q*.0175,1.6520,.0985],[q*.032,1.6580,.0950],.0026,.0033),cap(big(P),[q*.032,1.6580,.0950],[q*.045,1.6582,.0880],.0033,.0030)),cap(big(P),[q*.045,1.6582,.0880],[q*.061,1.6510,.0725],.0030,.0016))*H)
for q in(-1,1):V,N,T,K,_=ball(C0+(A([q*.0965,1.573,-.006])-C0)*H,.0125,GOLD,7,10);PARTS.append(dict(name='earring',V=V,N=N,T=T,K=K,bone='head'))
shade()
for p in PARTS:                                      # whatever shows between apron and dress has the colour of the apron
    if p['name']=='tunic':V=p['V'];on=(np.abs(V[:,0])<.133+.03*np.clip((1.0-V[:,1])/.6,0,1))&(V[:,1]>.40)&(V[:,1]<1.08)&(V[:,2]>.045);p['K'][on]=rgb(DARK)*.86
# ---------- which bone moves what ----------
ALLOW={'tunic':['spine','chest','clavR','clavL','uarmR','uarmL','hips','thighR','thighL','shinR','shinL'],'trim':['spine','chest','clavR','clavL','uarmR','uarmL','hips','thighR','thighL','shinR','shinL'],'armR':['uarmR','farmR','handR','fingR'],'armL':['uarmL','farmL','handL','fingL'],'footR':['shinR','footR','toeR'],'footL':['shinL','footL','toeL']}
def headW(W,I,V,y):a=smooth(1.455,1.53,y);b=smooth(1.38,1.44,y);W[:,I('head')]=a;W[:,I('neck')]=(1-a)*b;W[:,I('chest')]=(1-a)*(1-b)
def only(**k):
    def f(W,I,V,y):
        for b in k:W[:,I(b)]=k[b]
    return f
def cloth(W,I,V,y):                                # tunic and trim share one rule, so that they stay together
    W[:]=0;k=smooth(-.012,.04,tunic0(V,True)-sleeve(V))*(y>1.05);up=smooth(1.24,1.35,y)
    for s,q in(('R',-1),('L',1)):
        on=V[:,0]*q>0;W[:,I('uarm'+s)]=np.where(on,k,0);W[:,I('clav'+s)]=np.where(on,(1-k)*up*.6*smooth(.03,.11,V[:,0]*q),0)
    low=1-W.sum(1);a=smooth(1.10,1.20,y);b=smooth(.97,1.07,y);h=smooth(.74,.97,y);l=smooth(-.09,.09,V[:,0]);g=smooth(.60,.42,y)
    W[:,I('chest')]=low*a;W[:,I('spine')]=low*(1-a)*b;r=low*(1-a)*(1-b);W[:,I('hips')]=r*h;r=r*(1-h)
    for s,q in(('L',l),('R',1-l)):W[:,I('thigh'+s)]=r*q*(1-g);W[:,I('shin'+s)]=r*q*g
build('Odile',ALLOW,dict(hair=only(head=1),tie=only(head=1),glasses=only(head=1),head=headW,tunic=cloth,trim=cloth,apron=cloth))

# ---------- movements: most are shared with Iola, only slower and rounder ----------
exec(open(os.path.join(HERE,'iola.py')).read().split('# ---------- movements ----------')[1].split('\nCLIPS=')[0])
def rounder(o):
    for q in('armR','armL'):
        a=o.get(q,{})
        if 'to' not in a:a['out']=a.get('out',9)+9
    return o
_idle,_walk,_run=idle,walk,run
def idle(t):o=rounder(_idle(t));return o
def walk(t):
    c=S_(t,1,.25);zR,yR,pR=leg(t,.64,.235,.045,10,30);zL,yL,pL=leg(t+.5,.64,.235,.045,10,30);b=np.cos(4*np.pi*t);side=S_(t,1,-.02)
    return dict(hips=[-.030*side,-.030-.012*b,0],hipsR=[2,5*c,-5*side],spine=[2,-2*c,4*side],chest=[1,-6*c,2.5*side],neck=[0,2*c,0],head=[-1,1*c,-2*side],footR=(.0,zR,yR,pR,-6),footL=(-.0,zL,yL,pL,6),armR=dict(swing=-17*c+2,out=20,elbow=30-9*c),armL=dict(swing=17*c+2,out=20,elbow=30+9*c))
_eat=eat
def eat(t):o=_eat(t);a=o['armR'];a['to']=A(a['to'],float)-[0,.115*np.clip((a['to'][1]-.615)/.47,0,1),0];return o
def sniff(t):                                       # still sitting in the stone, but the nose is awake
    a=.5-.5*np.cos(4*np.pi*t);o=sit(a,True);o['head']=[-6-8*a,7*S_(t),4*S_(t)];o['neck']=[2-4*a,0,0];o['chest']=[4-6*a,0,0];o['lids']=48;return o
def stir(t):                                        # a long spoon, round and round; now and then a taste
    o=idle(0);a=2*np.pi*t*3;s=float(smooth(.66,.74,t)*smooth(.96,.88,t));x,z=.075*np.cos(a)*(1-s),.05*np.sin(a)*(1-s);p0=A([-.02+x,.86,.44+z]);p1=A([-.10,1.33,.30]);o['prop']=[p0+(p1-p0)*s,rx(-.20-.10*np.sin(a)*(1-s)+1.35*s)@rz(.18*np.cos(a)*(1-s)+.5*s)]
    o['hipsR']=[8*(1-s),0,0];o['spine']=[8*(1-s),5*np.cos(a)*(1-s),0];o['chest']=[6*(1-s),0,0];o['head']=[12-16*s,0,5*s];o['footR']=(.0,-.06,0,0,-8);o['footL']=(0,.08,0,0,8)
    o['armR']=dict(to=[0,.08,0],on=1,grip=[0,1,0],pole=[-.85,-.5,-.25],curl=0);o['armL']=dict(to=[.19,1.0,.13],pole=[1.,-.1,-.5],dir=[-.8,-.35,.35],palm=[-.4,-.3,-.8],curl=-6);return o
def shape(t):                                       # sitting on the log, both hands round a turning lump of clay
    o=SITTING(t);u=S_(t,2);r=.105+.022*S_(t,1);y=.80+.045*S_(t,1,.2);o['spine']=[13,0,0];o['chest']=[13,3*S_(t),0];o['neck']=[6,0,0];o['head']=[8,4*S_(t,1,.3),0];o['lids']=0;o['knee']=[.42,1,.2]
    for s,q in(('R',-1),('L',1)):o['arm'+s]=dict(to=[q*(r+.012*u),y+q*.014*u,.40+q*.02*S_(t,2,.25)],pole=[q*1.,-.3,-.35],dir=[-q*.35,-.25,.9],palm=[-q*1.,-.1,-.25],curl=10)
    o['prop']=[A([0,.76,.44]),np.eye(3)];return o
CLIPS={'idle':(idle,4.8,24,1),'talk':(talk,3.4,36,1),'walk':(walk,1.,24,1),'asleep':(asleep,7.,20,1),'sniff':(sniff,3.,32,1),'plant':(plant,5.6,48,1),'eat':(eat,7.,48,1),'lie':(lie,5.4,16,1),'weave':(weave,3.6,48,1),'carry':(carry,1.,24,1),'stir':(stir,7.,60,1),'shape':(shape,4.,48,1)}
finish('odile',CLIPS,sit(0,True))
