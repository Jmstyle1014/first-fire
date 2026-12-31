# Builds Iola with Blender. Writes art/iola.blend (open this in Blender) and iola.js (what the game loads)
# Run with:  python art/iola.py     (needs: pip install bpy scikit-image scipy)
from figure import *
SKIN,HAIR,CLOTH,DARK,GOLD='#7d5644','#1f1613','#3d7f88','#24444b','#d9a441'
skeleton(shoulder=.156,hip=.082,upper=.27,fore=.245,foot=.088,knee=.088,eye=(1.6170,.0735),big=1.2);HS.v=1.2;H=1.2
sh,el,wr=J['uarmL'],J['farmL'],J['handL']
# ---------- clothes ----------
def sleeve(P):M=mir(P);return add(ell(M,sh+[-.008,-.006,0],[.060,.064,.060]),cap(M,sh,sh+ARM*.24,.056,.062),.03)
def tunic0(P,bare=False):
    M=mir(P);y=P[...,1];d=ell(P,[0,1.245,-.006],[.140,.15,.098]);d=add(d,ell(M,[.05,1.243,.058],[.06,.055,.046]),.05);d=add(d,ell(P,[0,1.06,0],[.110,.15,.086]),.08)
    d=add(d,ell(P,[0,.93,-.006],[.146,.10,.110]),.09);u=np.clip((.99-y)/.38,0,1);a=.138+.070*u;c=.106+.052*u;fold=1+.018*u*np.sin(np.arctan2(P[...,2],P[...,0])*11)
    skirt=np.maximum((np.hypot(P[...,0]/a,(P[...,2]+.004)/c)-fold)*np.minimum(a,c),y-1.0);d=add(d,skirt,.05)
    if bare:return d
    d=add(d,cap(M,[0,1.396,-.018],[.128,1.366,-.014],.046,.052),.045);d=add(d,sleeve(P),.03)
    d=d+.0022*np.sin(y*90+P[...,0]*30)*smooth(1.12,1.02,y)*smooth(.94,1.0,y);return d
neckhole=lambda P:ell(P,[0,1.452,.034],[.062,.078,.078])
def tunic(P):
    M=mir(P);t=(M-sh)@ARM;d=both(P,tunic0(P),np.where((M[...,0]>.13)&(P[...,1]>1.02),t-.215,-1.));d=both(P,d,.60-P[...,1]);return cut(d,neckhole(P))
def trim(P):
    M=mir(P);t=(M-sh)@ARM;d=tunic0(P);d=np.maximum(d-.0035,-d-.007);hem=np.abs(P[...,1]-.615)-.014;cuff=np.where((M[...,0]>.13)&(P[...,1]>1.02),np.abs(t-.205)-.0115,1.);neck=np.abs(neckhole(P))-.0075
    return both(P,d,np.minimum(np.minimum(hem,cuff),neck),.006)
def sash(P):
    r=(np.hypot(P[...,0]/.121,(P[...,2]+.002)/.097)-1)*.108;d=both(P,np.abs(r)-.009,np.abs(P[...,1]-1.045)-.026,.008);d=add(d,ell(P,[.066,1.045,.083],[.02,.021,.016]),.008)
    return add(d,add(cap(P,[.068,1.03,.09],[.080,.90,.118],.009,.014),cap(P,[.062,1.03,.092],[.052,.93,.122],.009,.013),.004),.008)
def leggings(P):
    M=mir(P);d=ell(P,[0,.92,-.006],[.128,.085,.094]);d=add(d,cap(M,J['thighL']+[0,-.03,0],J['shinL'],.078,.053),.04);d=add(d,ell(M,[.09,.36,-.022],[.044,.1,.046]),.04);d=add(d,cap(M,J['shinL'],[.088,.2,-.012],.053,.037),.03)
    d=d+.0018*np.sin(P[...,1]*85+P[...,2]*30)*smooth(.1,.03,np.abs(P[...,1]-.49));d=both(P,d,.235-P[...,1]);return both(P,d,P[...,1]-.75)      # the tunic hides the rest
# ---------- skin ----------
def arm(P):
    d=cap(P,sh+ARM*.09,el,.045,.0365);d=add(d,cap(P,el,wr,.0365,.0245),.03);d=add(d,ell(P,el+ARM*.06+[.006,.004,.004],[.034,.052,.034]),.03)
    k=.87;n=A([ARM[1],-ARM[0],0]);h=fingers(np.full(P.shape[:-1],9.),(P-wr)/k+wr,wr,n)*k;return add(d,h,.022)
def foot_(P):k=.9;return foot((P-A([.088,0,-.015]))/k+A([.112,0,-.015]))*k
def head0(P,ears=True):
    M=mir(P);d=ell(P,[0,1.642,-.014],[.086,.103,.104]);d=add(d,ell(P,[0,1.568,.024],[.058,.056,.062]),.045);d=add(d,ell(M,[.041,1.590,.057],[.029,.024,.028]),.03)
    d=add(d,ell(P,[0,1.524,.064],[.023,.019,.022]),.03);d=add(d,ell(M,[.03,1.643,.082],[.028,.007,.011]),.02);d=cut(d,ell(M,[.034,1.615,.112],[.025,.0165,.024]),.02)
    d=add(d,cap(P,[0,1.627,.092],[0,1.591,.105],.0068,.0105),.014);d=add(d,ell(M,[.0105,1.5855,.101],[.0098,.0078,.0105]),.008)
    U=P.copy();U[...,1]-=7*P[...,0]**2;d=add(d,ell(U,[0,1.5565,.0845],[.0255,.0072,.0112]),.006);d=add(d,ell(U,[0,1.5435,.0832],[.0225,.0090,.0118]),.006)
    if not ears:return d
    e=ell(M,[.090,1.606,-.012],[.0115,.028,.0185]);return add(d,cut(e,ell(M,[.0995,1.608,-.006],[.0075,.016,.010]),.006),.01)
def head(P):
    d=add(head0(big(P))*H,cap(P,[0,1.36,-.012],[0,1.55,-.006],.049,.045),.03);return add(d,ell(P,[0,1.350,.012],[.078,.045,.050]),.035)
def faceP(V,N,K):
    Q=big(V);U=Q.copy();U[:,1]-=7*Q[:,0]**2;M=mir(Q);lip=np.minimum(ell(U,[0,1.5565,.0865],[.0275,.0078,.016]),ell(U,[0,1.5435,.085],[.0245,.0098,.0165]))
    K=mix(K,'#8c4d45',smooth(.0025,-.001,lip));K=mix(K,'#3a1c1a',smooth(.0020,.0005,np.abs(U[:,1]-1.5500))*smooth(.030,.025,np.abs(Q[:,0]))*(Q[:,2]>.07));K=mix(K,'#95604f',.6*smooth(.03,.0,np.linalg.norm(M-[.045,1.592,.08],axis=1)))
    return mix(K,'#5d3a30',.55*smooth(.016,.004,np.abs(np.linalg.norm(M[:,:2]-[.035,1.617],axis=1)-.0215))*(Q[:,2]>.06)*(Q[:,1]>1.612))
def hair(P):
    Q=big(P);M=mir(Q);f=smooth(-.01,.05,Q[...,2]);line=f*(1.700-1.7*np.maximum(M[...,0]-.02,0)**1.3)+(1-f)*(1.640-smooth(0,-.07,Q[...,2])*.085)
    B0=A([0,1.752,-.062]);v=Q-B0;a=np.arctan2(v[...,0],v[...,2]+.25*v[...,1]);d=head0(Q,False)*H-.0105-.0016*np.sin(a*46);d=both(P,d,line-Q[...,1],.012)
    b=ell(Q,B0+[0,.024,-.012],[.066,.060,.064])*H-.0035*np.sin(Q[...,0]*150+3*np.sin(Q[...,1]*70))*np.sin(Q[...,1]*140)*np.sin(Q[...,2]*150+1);d=add(d,b,.02)
    return d
def band(P):
    v=(big(P)-A([0,1.744,-.058]))*H;ax=unit([0,.93,-.36]);h=v@ax;r=np.linalg.norm(v-h[...,None]*ax,axis=-1);return np.hypot(r-.056*H,h/1.5)-.0105
part('tunic',tunic,[-.38,.58,-.2],[.38,1.46,.2],.008,2500,CLOTH);part('trim',trim,[-.38,.58,-.2],[.38,1.46,.2],.0055,1700,GOLD);part('sash',sash,[-.16,.86,-.13],[.16,1.1,.16],.005,700,GOLD)
part('trousers',leggings,[-.2,.21,-.14],[.2,.98,.14],.0075,1200,DARK)
palm=lambda V,N,K:mix(K,'#a8776a',.7*smooth(.1,.7,N@A([ARM[1],-ARM[0],0]))*smooth(.0,.03,(V-wr)@ARM))
part('arm',arm,[.16,.8,-.09],[.6,1.34,.1],.0042,1150,SKIN,True,palm);part('foot',foot_,[.02,-.01,-.09],[.16,.29,.18],.0048,480,SKIN,True)
part('head',head,[-.15,1.26,-.15],[.15,1.8,.16],.0042,2600,SKIN,False,faceP);part('hair',hair,[-.14,1.5,-.23],[.14,1.93,.16],.0045,1700,HAIR);part('band',band,[-.1,1.73,-.18],[.1,1.87,.04],.0045,400,GOLD)
eyes('#4a2c1a','#120b0a','#6d4839',HAIR,(.0345,1.6170,.0735),.0215,lambda P,q:np.minimum(np.minimum(cap(big(P),[q*.0175,1.6520,.0985],[q*.032,1.6580,.0950],.0026,.0033),cap(big(P),[q*.032,1.6580,.0950],[q*.045,1.6582,.0880],.0033,.0030)),cap(big(P),[q*.045,1.6582,.0880],[q*.061,1.6510,.0725],.0030,.0016))*H)
for q in(-1,1):V,N,T,K,_=ball(C0+(A([q*.0965,1.573,-.006])-C0)*H,.0125,GOLD,7,10);PARTS.append(dict(name='earring',V=V,N=N,T=T,K=K,bone='head'))
shade()
# ---------- which bone moves what ----------
ALLOW={'tunic':['spine','chest','clavR','clavL','uarmR','uarmL','hips'],'trim':['spine','chest','clavR','clavL','uarmR','uarmL','hips'],'trousers':['hips','thighR','thighL','shinR','shinL'],'armR':['uarmR','farmR','handR','fingR'],'armL':['uarmL','farmL','handL','fingL'],'footR':['shinR','footR','toeR'],'footL':['shinL','footL','toeL']}
def headW(W,I,V,y):a=smooth(1.455,1.53,y);b=smooth(1.38,1.44,y);W[:,I('head')]=a;W[:,I('neck')]=(1-a)*b;W[:,I('chest')]=(1-a)*(1-b)
def only(**k):
    def f(W,I,V,y):
        for b in k:W[:,I(b)]=k[b]
    return f
def cloth(W,I,V,y):                                # tunic and trim share one rule, so that they stay together
    W[:]=0;k=smooth(-.012,.04,tunic0(V,True)-sleeve(V))*(y>1.05);up=smooth(1.24,1.35,y)
    for s,q in(('R',-1),('L',1)):
        on=V[:,0]*q>0;W[:,I('uarm'+s)]=np.where(on,k,0);W[:,I('clav'+s)]=np.where(on,(1-k)*up*.6*smooth(.03,.11,V[:,0]*q),0)
    low=1-W.sum(1);a=smooth(1.10,1.20,y);b=smooth(.97,1.07,y);h=smooth(.79,.97,y);l=smooth(-.055,.055,V[:,0])
    W[:,I('chest')]=low*a;W[:,I('spine')]=low*(1-a)*b;r=low*(1-a)*(1-b);W[:,I('hips')]=r*h;W[:,I('thighL')]=r*(1-h)*l;W[:,I('thighR')]=r*(1-h)*(1-l)
def sashW(W,I,V,y):h=smooth(1.02,.90,y)*.35;W[:,I('spine')]=.6*(1-h);W[:,I('hips')]=.4*(1-h);W[:,I('thighL')]=h
build('Iola',ALLOW,dict(hair=only(head=1),band=only(head=1),head=headW,tunic=cloth,trim=cloth,sash=sashW))

# ---------- movements ----------
def idle(t):
    b=S_(t,2);w=S_(t);return dict(hips=[.014*w,-.010-.002*b,0],hipsR=[0,-3*w,1.8*w],spine=[1-.7*b,1*w,-1.2*w],chest=[-1-1.2*b,2*w,-.8*w],neck=[2,0,0],head=[-1+.6*b,-2*w,1.5*w],footR=(.012,-.02,0,0,-3),footL=(-.012,.03,0,0,6),armR=dict(swing=3+1.5*w,out=9+.6*b,elbow=18,shrug=.8*b),armL=dict(swing=1-1.5*w,out=9+.6*b,elbow=22,shrug=.8*b))
def talk(t):
    o=idle(t);w=S_(t,2);v=S_(t,3,.2);o['armR']=dict(to=[-.17+.05*w,1.16+.05*v,.30+.04*S_(t)],body=1,pole=[-.5,-.85,-.2],dir=[-.1,.5+.2*w,.8],palm=[.35,.8,-.35],curl=-18);o['armL']=dict(to=[.09,1.06+.012*v,.20],body=1,pole=[.7,-.6,-.2],dir=[-.75,.2,.6],palm=[.1,1,-.1],curl=-10);o['head']=[-2+3*v,4*S_(t),4*w];return o
def walk(t):
    c=S_(t,1,.25);zR,yR,pR=leg(t,.6,.36,.06,16,42);zL,yL,pL=leg(t+.5,.6,.36,.06,16,42);b=np.cos(4*np.pi*t);side=S_(t,1,-.02)
    return dict(hips=[-.018*side,-.042-.017*b,0],hipsR=[3,8*c,-4*side],spine=[1,-3*c,2.6*side],chest=[0,-9*c,1.8*side],neck=[-1,3*c,0],head=[-2,1*c,0],footR=(.03,zR,yR,pR,0),footL=(-.03,zL,yL,pL,0),armR=dict(swing=-24*c+2,out=9,elbow=24-13*c),armL=dict(swing=24*c+2,out=9,elbow=24+13*c))
def run(t):
    c=S_(t,1,.22);zR,yR,pR=leg(t,.38,.38,.21,6,50);zL,yL,pL=leg(t+.5,.38,.38,.21,6,50);b=np.cos(4*np.pi*(t-.17))
    return dict(hips=[0,-.05-.032*b,0],hipsR=[8,10*c,0],spine=[4,-5*c,0],chest=[2,-14*c,0],neck=[-5,4*c,0],head=[-8,4*c,0],footR=(.03,zR-.02,yR+max(0,-b)*.03,pR,0),footL=(-.03,zL-.02,yL+max(0,-b)*.03,pL,0),armR=dict(swing=-40*c+4,out=11,elbow=86-14*c,**{'in':.3}),armL=dict(swing=40*c+4,out=11,elbow=86+14*c,**{'in':.3}))
def sit(b,asleep):                                  # b: how full of air she is, from 0 to 1
    k=0 if asleep else 1;return dict(hips=[0,-.47,0],knee=[.12,1,.2],hipsR=[-5,0,0],spine=[8-2*b,0,0],chest=[8-5*b-3*k,0,0],neck=[9-6*k,0,0],head=[13-1.5*b-13*k,0,3-3*k],lids=50-42*k,footR=(-.03,.47,0,0,-4),footL=(.03,.47,0,0,4),armR=dict(to=[-.125,.615,.335],pole=[-.75,-.4,-.4],dir=[.1,-.35,1],palm=[.1,-1,-.35],curl=-12,shrug=2.5*b),armL=dict(to=[.125,.615,.335],pole=[.75,-.4,-.4],dir=[-.1,-.35,1],palm=[-.1,-1,-.35],curl=-12,shrug=2.5*b))
asleep=lambda t:sit(.5-.5*np.cos(2*np.pi*t),True)
def weak(t):
    o=sit(.5-.5*np.cos(4*np.pi*t),False);w=S_(t);o['head']=[2+2.5*S_(t,1,.3),4*w,2.5*w];o['chest'][2]=1.5*w;o['lids']=12+4*S_(t,1,.1);return o
def rise(t):
    a=sit(0,False);a['footR']=(-.01,.47,0,0,-3);a['footL']=(-.0,.47,0,0,5);a['head']=[0,0,0];hand=lambda x,y,z,p:(dict(to=[-x,y,z],pole=[-.75,-.35,-.5],dir=[.05,p,1],palm=[.1,-1,p]),dict(to=[x,y,z],pole=[.75,-.35,-.5],dir=[-.05,p,1],palm=[-.1,-1,p]))
    b=dict(a);b.update(hips=[0,-.45,.07],hipsR=[24,0,0],spine=[14,0,0],chest=[8,0,0],neck=[-6,0,0],head=[-20,0,0]);b['armR'],b['armL']=hand(.13,.62,.36,-.35)
    c=dict(b);c.update(knee=[.12,.5,.8],hips=[.02,-.24,.36],hipsR=[34,0,2],spine=[12,0,0],chest=[8,0,0],head=[-22,0,0]);c['armR'],c['armL']=hand(.13,.70,.52,-.4)
    d=dict(b);d.update(knee=[.2,0,1],hips=[-.035,-.07,.46],hipsR=[10,4,-4],spine=[4,0,3],chest=[2,0,4],neck=[0,0,0],head=[4,0,-3]);d['armR'],d['armL']=hand(.33,.98,.62,-.1)
    e=dict(d);e.update(hips=[.03,-.03,.48],hipsR=[2,-3,3],spine=[2,0,-3],chest=[0,0,-3],head=[-4,0,3]);e['armR'],e['armL']=hand(.30,.90,.60,-.35)
    f=dict(d);f.update(hips=[0,-.012,.485],hipsR=[0,0,0],spine=[1,0,0],chest=[-1,0,0],neck=[2,0,0],head=[-1,0,0],lids=0);f['armR'],f['armL']=hand(.225,.865,.55,-.8)
    return dict(keys([(0,a),(.24,b),(.50,c),(.70,d),(.85,e),(1,f)],t))
def warm(t):
    r=S_(t,4);w=S_(t);o=idle(t);o.update(hipsR=[4,-2*w,1.5*w],spine=[6,0,0],chest=[4,0,0],neck=[4,0,0],head=[7,6*S_(t,1,.2),0]);rub=smooth(.55,.62,t)*smooth(.98,.9,t)
    for s,q in(('R',-1),('L',1)):o['arm'+s]=dict(to=[q*(.105-.06*rub),1.04+.035*rub+q*.018*r*rub,.375-.06*rub+q*.02*r*rub],pole=[q*.8,-.6,-.25],dir=[-q*.35*rub,.55,.85],palm=[-q*.95*rub,-.75*(1-rub)+.1,.65*(1-rub)+.1],curl=-14)
    return o
def plant(t):
    p=S_(t,4);dig=smooth(.0,.06,t)*smooth(.55,.48,t);look=smooth(.62,.7,t)*smooth(1.,.92,t);o=dict(knee=[.22,.8,.7],hips=[0,-.43-.01*dig*p,-.10],hipsR=[24-6*look,0,0],spine=[16-6*look,0,0],chest=[15-8*look,3*p*dig,0],neck=[2,0,0],head=[8-20*look,8*look,0],footR=(-.02,-.13,.0,26,-8),footL=(.03,.12,0,0,10))
    for s,q in(('R',-1),('L',1)):o['arm'+s]=dict(to=[q*(.085+.02*look),.165+.028*q*p*dig+.10*look,.40-.05*look],pole=[q*.8,.1,-.5],dir=[-q*.25,-.75+.5*look,.7],palm=[-q*.45,-.6,-.6],curl=-8)
    return o
SITTING=lambda t:sit(.5-.5*np.cos(4*np.pi*t),False)
# daily life: fishing with a long rod, a meal by the fire, a night's sleep (the game lays the body down)
def fish(t):
    o=idle(t);w=S_(t);n=float(smooth(.60,.64,t)*smooth(.74,.67,t));o['prop']=[A([-.10,1.02+.02*w+.05*n,.34]),rx(1.02+.03*w-.42*n)@rz(-.05)];o['armR']=dict(to=[0,.10,0],on=1,grip=[0,1,0],pole=[-.75,-.6,-.35],curl=0);o['armL']=dict(to=[0,-.13,0],on=1,grip=[0,1,0],pole=[.75,-.6,-.35],curl=0)
    o['spine']=[3-3*n,0,0];o['head']=[7-4*n,3*w,0];o['footR']=(-.05,-.10,0,0,-12);o['footL']=(.04,.10,0,0,8);return o
def eat(t):
    o=SITTING(t);o['lids']=0;o['chest']=[3+1.2*S_(t,2),0,0];o['neck']=[2,0,0];m=float(smooth(.10,.20,t)*smooth(.36,.28,t)+smooth(.52,.62,t)*smooth(.80,.72,t));o['head']=[2+5*m,7*S_(t,1,.1)*(1-m),0];a=o['armR'];p=A(a['to'],float)
    o['armR']=dict(to=list(p+(A([-.045,1.085,.215])-p)*m+A([-.05,0,.07])*4*m*(1-m)),pole=[-.85,-.55,-.2],dir=[.35*m,-.35+1.1*m,1-.5*m],palm=[.2*m,-1+.7*m,-.35-.5*m],curl=-20*m);return o
def lie(t):
    b=.5-.5*np.cos(2*np.pi*t);h=lambda q:dict(to=[q*.075,1.055,.155+.012*b],pole=[q*1.,-.35,.05],dir=[-q*.9,.15,.1],palm=[0,-.1,-1],curl=-8);return dict(spine=[0,0,0],chest=[-2.5*b,0,0],neck=[4,0,0],head=[3,14,0],lids=50,footR=(.0,0,0,24,-14),footL=(-.0,0,0,24,14),armR=h(-1),armL=h(1))
def weave(t):                                       # both hands work a strip over and under
    o=idle(t);a=S_(t,3);b=S_(t,3,.25);o['spine']=[7,3*S_(t),0];o['chest']=[7,4*S_(t),0];o['head']=[8,5*S_(t),0];o['footL']=(.0,.08,0,0,8);o['armR']=dict(to=[-.12-.05*a,1.18+.05*b,.40],pole=[-.8,-.6,-.2],dir=[.35,.45,.8],palm=[.5,.2,-.6],curl=-24);o['armL']=dict(to=[.12-.05*a,1.18-.05*b,.40],pole=[.8,-.6,-.2],dir=[-.35,.45,.8],palm=[-.5,.2,-.6],curl=-24);return o
def carry(t):                                       # a bundle held in front with both arms
    o=walk(t);o['chest']=[-3,-3*S_(t,1,.25),0];o['spine']=[-1,-2*S_(t,1,.25),0];D,X=pose(o);P=X['chest']+D['chest']@A([0,-.02,.27]);o['prop']=[P,D['chest']];o['armR']=dict(to=[-.13,-.07,.05],on=1,pole=[-.8,-.6,-.2],dir=[.75,.1,.6],palm=[.1,1,.1],curl=-14);o['armL']=dict(to=[.13,-.07,.05],on=1,pole=[.8,-.6,-.2],dir=[-.75,.1,.6],palm=[-.1,1,.1],curl=-14);return o
CLIPS={'idle':(idle,4.4,24,1),'talk':(talk,4.,36,1),'walk':(walk,1.,24,1),'run':(run,.66,20,1),'asleep':(asleep,7.,20,1),'weak':(weak,5.,28,1),'rise':(rise,3.2,40,0),'warm':(warm,6.,56,1),'plant':(plant,5.,48,1),'fish':(fish,6.,48,1),'eat':(eat,7.,48,1),'lie':(lie,5.,16,1),'weave':(weave,3.2,48,1),'carry':(carry,1.,24,1)}
finish('iola',CLIPS,sit(0,True))
