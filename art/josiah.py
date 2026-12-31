# Builds Josiah with Blender. Writes art/josiah.blend (open this in Blender) and josiah.js (what the game loads)
# Run with:  python art/josiah.py     (needs: pip install bpy scikit-image scipy)
from figure import *
SKIN,HAIR,CLOTH,SCARF,PANTS,BELT='#6e4a38','#17100e','#b8863b','#a63a24','#3a4658','#4a3626'
skeleton();HS=1.16
sh,el,wr=J['uarmL'],J['farmL'],J['handL']
def sleeve(P):M=mir(P);return add(ell(M,sh+[-.006,-.006,0],[.09,.088,.085]),cap(M,sh,sh+ARM*.2,.08,.087),.035)
def shirt(P,bare=False):
    M=mir(P);d=ell(P,[0,1.245,-.005],[.198,.165,.122]);d=add(d,ell(P,[0,1.03,.004],[.15,.17,.108]),.09)
    d=add(d,ell(M,[.078,1.27,.066],[.092,.068,.052]),.035);d=add(d,ell(M,[.128,1.2,-.03],[.082,.14,.085]),.06)
    if bare:return d
    d=add(d,cap(M,[0,1.392,-.02],[.17,1.372,-.015],.052,.07),.05);d=add(d,ell(M,sh+[-.006,-.006,0],[.09,.088,.085]),.045)
    d=add(d,cap(M,sh,sh+ARM*.2,.08,.087),.035);t=(M-sh)@ARM
    d+=.0035*np.sin(P[...,1]*95+P[...,0]*22+3*np.sin(P[...,2]*19))*smooth(1.12,.98,P[...,1])+.003*np.sin(t*110+M[...,2]*30)*smooth(.05,.12,t)
    side=smooth(.16,.2,M[...,0]);d=both(P,d,np.where(M[...,0]>.17,t-.165,-1)*1.);d=both(P,d,.945-P[...,1]);return cut(d,-ell(P,[0,1.47,.012],[.088,.085,.09])*-1)
def trousers(P):
    M=mir(P);d=ell(P,[0,.93,-.004],[.15,.1,.108]);d=add(d,ell(M,[.068,.872,-.048],[.085,.085,.075]),.05)
    d=add(d,cap(M,J['thighL']+[0,-.03,0],J['shinL'],.097,.071),.04);d=add(d,cap(M,J['shinL'],[.111,.17,-.012],.071,.068),.04)
    d+=.004*np.sin(P[...,1]*75+M[...,0]*30+P[...,2]*24)*(smooth(.36,.2,P[...,1])+smooth(.1,.02,np.abs(P[...,1]-.5))+.35)
    cuff=both(P,d-.008,np.abs(P[...,1]-.222)-.024,.01);d=both(P,d,.205-P[...,1]);d=both(P,d,P[...,1]-.955);return np.minimum(d,cuff)
def belt(P):
    r=(np.hypot(P[...,0]/.156,(P[...,2]+.002)/.116)-1)*.132;d=both(P,np.abs(r)-.011,np.abs(P[...,1]-.95)-.021,.008);b=both(P,np.maximum(np.abs(P[...,0])-.025,np.abs(P[...,1]-.95)-.024),np.abs(P[...,2]-.118)-.01,.006);return np.minimum(d,b)
def arm(P):
    d=cap(P,sh+ARM*.07,el,.06,.049);d=add(d,ell(P,sh+ARM*.17+Z*.018,[.05,.062,.045]),.04);d=add(d,ell(P,sh+ARM*.18-Z*.022,[.046,.07,.038]),.04)
    d=add(d,cap(P,el,wr,.049,.031),.03);d=add(d,ell(P,el+ARM*.065+[.012,.008,.008],[.045,.06,.044]),.035)
    n=A([ARM[1],-ARM[0],0])                       # out of the palm, towards the body
    return fingers(d,P,wr,n)
def head0(P,ears=True):
    M=mir(P);d=ell(P,[0,1.640,-.014],[.088,.104,.106]);d=add(d,ell(P,[0,1.562,.026],[.066,.062,.067]),.045);d=add(d,ell(M,[.043,1.583,.058],[.03,.026,.03]),.03)
    d=add(d,ell(P,[0,1.518,.066],[.034,.024,.027]),.03);d=add(d,ell(M,[.03,1.641,.082],[.03,.0115,.016]),.018);d=cut(d,ell(M,[.034,1.615,.112],[.024,.0165,.024]),.02)
    d=add(d,cap(P,[0,1.63,.092],[0,1.585,.113],.0095,.0145),.014);d=add(d,ell(M,[.0135,1.5795,.103],[.0125,.0095,.0125]),.008)
    Q_=P.copy();Q_[...,1]-=9*P[...,0]**2;d=add(d,ell(Q_,[0,1.5495,.0895],[.033,.0075,.0125]),.007);d=add(d,ell(Q_,[0,1.537,.088],[.029,.0088,.013]),.006)
    if not ears:return d
    e=ell(M,[.094,1.604,-.012],[.0125,.031,.0205]);e=cut(e,ell(M,[.104,1.606,-.006],[.008,.018,.011]),.006);return add(d,e,.01)
def head(P):d=head0(big(P))*HS;return add(d,cap(P,[0,1.35,-.02],[0,1.55,-.004],.066,.058),.03)
def hair(P):
    Q=big(P);M=mir(Q);f=smooth(-.01,.05,Q[...,2]);line=f*(1.692-1.9*np.maximum(M[...,0]-.028,0)**1.35+.010*smooth(.02,.0,M[...,0]))+(1-f)*(1.652-smooth(0,-.07,Q[...,2])*.095)
    d=head0(Q,False)*HS-.0085-.0013*np.sin(P[...,0]*330)*np.sin(P[...,1]*340)*np.sin(P[...,2]*320);r=line-Q[...,1]
    burn=np.maximum(np.maximum(np.abs(M[...,2]-.018)-.009,1.575-Q[...,1]),.06-M[...,0]);return both(P,d,add(r,burn,.012),.012)
def beard(P):
    Q=big(P);M=mir(Q);d=head0(Q,False)*HS-.0062-.0011*np.sin(P[...,0]*360)*np.sin(P[...,1]*350)*np.sin(P[...,2]*340);top=1.549+smooth(.036,.088,M[...,0])*.05
    r=np.maximum(np.maximum(Q[...,1]-top,.010-Q[...,2]),1.497-Q[...,1]);U=Q.copy();U[...,1]-=9*Q[...,0]**2;r=np.maximum(r,-ell(U,[0,1.5425,.1],[.037,.0165,.045]))
    m=np.minimum(cap(M,[.002,1.5655,.105],[.026,1.5655,.097],.006,.0065),cap(M,[.026,1.5655,.097],[.047,1.548,.076],.0065,.006))*HS;return np.minimum(both(P,d,r,.008),m)
def scarf(P):
    a=np.arctan2(P[...,2],P[...,0]);R=np.hypot(P[...,0]/.092,(P[...,2]+.002)/.086);y=1.413-.02*np.sin(a);r=(R-1)*.088;d=np.hypot(r/1.0,(P[...,1]-y)/1.25)-.0215+.0035*np.sin(a*9+P[...,1]*150)
    d=add(d,ell(P,[.012,1.383,.096],[.021,.019,.018]),.01);d=add(d,cap(P,[.02,1.375,.1],[.05,1.315,.112],.011,.017),.012);return add(d,cap(P,[.0,1.375,.1],[-.022,1.325,.112],.011,.015),.012)

def faceP(V,N,K):
    Q=big(V);U=Q.copy();U[:,1]-=9*Q[:,0]**2;lip=np.minimum(ell(U,[0,1.5495,.0895],[.034,.0075,.016]),ell(U,[0,1.537,.088],[.030,.0088,.0165]));K=mix(K,'#7a4238',smooth(.0025,-.001,lip));K=mix(K,'#2c1814',smooth(.0022,.0006,np.abs(U[:,1]-1.5435))*smooth(.039,.034,np.abs(Q[:,0]))*(Q[:,2]>.07))
    M=mir(Q);K=mix(K,'#744a37',.55*smooth(.03,.0,np.linalg.norm(M-[.046,1.587,.082],axis=1)));return mix(K,'#6f4735',.5*smooth(.02,.004,np.linalg.norm(Q-[0,1.588,.124],axis=1)))
def armP(V,N,K):n=A([ARM[1],-ARM[0],0]);t=(V-wr)@ARM;return mix(K,'#9a6d57',.75*smooth(.1,.7,N@n)*smooth(.0,.03,t))
part('shirt',shirt,[-.42,.92,-.2],[.42,1.47,.2],.0085,2100,CLOTH);part('trousers',trousers,[-.25,.18,-.2],[.25,.98,.17],.0085,1500,PANTS);part('belt',belt,[-.2,.91,-.16],[.2,.99,.16],.005,700,BELT,False,lambda V,N,K:mix(K,'#c99a35',(V[:,2]>.117)*(np.abs(V[:,0])<.027)*1.))
part('arm',arm,[.2,.76,-.1],[.68,1.36,.12],.0045,1350,SKIN,True,armP);part('foot',foot,[.04,-.01,-.09],[.19,.31,.2],.005,520,SKIN,True)
part('head',head,[-.13,1.34,-.15],[.13,1.8,.16],.0042,2500,SKIN,False,faceP);part('hair',hair,[-.14,1.53,-.17],[.14,1.83,.16],.0045,1000,HAIR);part('beard',beard,[-.12,1.46,-.03],[.12,1.63,.16],.004,900,HAIR);part('scarf',scarf,[-.14,1.29,-.13],[.14,1.46,.15],.0055,800,SCARF)
eyes('#3b2114','#1c1210','#573828',HAIR)
shade()
ALLOW={'shirt':['spine','chest','clavR','clavL','uarmR','uarmL','hips'],'trousers':['hips','thighR','thighL','shinR','shinL'],'armR':['uarmR','farmR','handR','fingR'],'armL':['uarmL','farmL','handL','fingL'],'footR':['shinR','footR','toeR'],'footL':['shinL','footL','toeL']}
def headW(W,I,V,y):a=smooth(1.455,1.53,y);b=smooth(1.38,1.44,y);W[:,I('head')]=a;W[:,I('neck')]=(1-a)*b;W[:,I('chest')]=(1-a)*(1-b)
def only(**k):
    def f(W,I,V,y):
        for b in k:W[:,I(b)]=k[b]
    return f
def hook(p,W):
    if p['name']=='shirt':
        k=smooth(-.012,.05,shirt(p['V'],True)-sleeve(p['V']));up=smooth(1.24,1.36,p['V'][:,1])
        for s,q in(('R',-1),('L',1)):
            a,c,h=[BONES.index(b) for b in('uarm'+s,'clav'+s,'chest')];on=p['V'][:,0]*q>0;W[:,a]=np.where(on,k,0);W[:,c]=np.where(on,(1-k)*up*.6*smooth(.03,.14,p['V'][:,0]*q),0)
        low=1-W[:,[BONES.index(b) for b in('uarmR','uarmL','clavR','clavL')]].sum(1);t=[BONES.index(b) for b in('hips','spine','chest')];W[:,t]*=(low/np.maximum(W[:,t].sum(1),1e-6))[:,None]
build('Josiah',ALLOW,dict(hair=only(head=1),beard=only(head=1),head=headW,scarf=only(neck=.35,chest=.65),belt=only(hips=.8,spine=.2)),hook)

# ---------- movements ----------
def idle(t):
    b=S_(t,2);w=S_(t);return dict(hips=[.012*w,-.012-.002*b,0],hipsR=[0,3*w,1.2*w],spine=[1-.8*b,-1*w,-.8*w],chest=[-1-1.4*b,-2*w,-.6*w],neck=[2,0,0],head=[-1+b*.6,2*w,0],footR=(-.035,-.02,0,0,-6),footL=(.035,.03,0,0,4),armR=dict(swing=2+1.5*w,out=15+b,elbow=20,shrug=.8*b),armL=dict(swing=-1-1.5*w,out=15+b,elbow=20,shrug=.8*b))
def talk(t):
    o=idle(t);w=S_(t,2);v=S_(t,3,.2);o['armR']=dict(to=[-.25+.05*w,1.17+.05*v,.33+.04*S_(t)],body=1,pole=[-.6,-.8,-.2],dir=[-.15,.35+.2*w,.9],palm=[.45,.85,-.2],curl=-22);o['armL']=dict(swing=20+6*v,out=17,elbow=58+8*w,**{'in':.35});o['head']=[-2+3*v,5*S_(t),3*w];o['chest']=[-2,4*w,0];return o
def hungry(t):
    a=2*np.pi*t*2;o=idle(t);o.update(hips=[.01*S_(t),-.02,0],spine=[5,0,0],chest=[7,0,0],neck=[8,0,0],head=[6+3*S_(t),5*S_(t,1,.2),4*S_(t)],lids=9);o['armR']=dict(to=[-.095+.04*np.cos(a),1.055+.035*np.sin(a),.165],body=1,pole=[-.8,-.5,-.1],dir=[.93,.12,.1],palm=[0,0,-1],curl=-28);o['armL']=dict(swing=6,out=11,elbow=16);return o
def walk(t,carry=False):
    c=S_(t,1,.25);zR,yR,pR=leg(t,.6,.40,.075,17,40);zL,yL,pL=leg(t+.5,.6,.40,.075,17,40);b=np.cos(4*np.pi*t);side=S_(t,1,-.02)
    o=dict(hips=[-.022*side,-.052-.02*b,.0],hipsR=[4,9*c,-2.6*side],spine=[2,-4*c,1.5*side],chest=[1,-11*c,1.5*side],neck=[-2,3*c,0],head=[-4,3*c,0],footR=(.012,zR,yR,pR,0),footL=(-.012,zL,yL,pL,0),armR=dict(swing=-27*c+2,out=12,elbow=26-15*c),armL=dict(swing=27*c+2,out=12,elbow=26+15*c))
    if carry:
        o['chest']=[4,-5*c,-3+1.2*side];o['spine']=[4,-2*c,-3];o['head']=[-6,3*c,-5];o['hips'][1]-=.012;D,X=pose(o);P=X['uarmL']+D['chest']@A([.075,.085,.02]);o['prop']=[P-A([0,0,0]),ry(np.pi/2+2*D2*c)@rx(0)];o['armL']=dict(to=[-.17,.15,.165],on=1,pole=[.5,-.75,.45],dir=[-.55,.55,.25],palm=[-.7,-.5,0],curl=0,shrug=8)
    return o
def run(t):
    c=S_(t,1,.22);zR,yR,pR=leg(t,.38,.40,.24,6,50);zL,yL,pL=leg(t+.5,.38,.40,.24,6,50);b=np.cos(4*np.pi*(t-.17))
    return dict(hips=[0,-.055-.035*b,0],hipsR=[9,11*c,0],spine=[4,-6*c,0],chest=[3,-15*c,0],neck=[-6,4*c,0],head=[-9,4*c,0],footR=(.025,zR-.02,yR+max(0,-b)*.03,pR,0),footL=(-.025,zL-.02,yL+max(0,-b)*.03,pL,0),armR=dict(swing=-44*c+4,out=13,elbow=88-14*c,**{'in':.3}),armL=dict(swing=44*c+4,out=13,elbow=88+14*c,**{'in':.3}))
def chop(t):
    F1,F2=(-.05,-.17,0,14,-18),(.05,.17,0,0,8)
    def k(hips,hr,sp,ch,hd,at,h,b,rt):return dict(hips=hips,hipsR=hr,spine=sp,chest=ch,head=hd,at=at,h=h,b=b,rt=rt)
    hitp=k([.02,-.085,.07],[14,14,0],[9,7,0],[9,14,0],[-16,-20,0],[.03,1.03,.565],[.10,.03,1],[.72,-.69,0],-.02);back=k([.01,-.07,.04],[11,8,0],[6,3,0],[5,5,0],[-12,-10,0],[-.02,1.08,.5],[.05,.25,.97],[.7,-.7,0],-.02)
    up=k([-.03,-.03,-.06],[0,-16,0],[-3,-9,0],[-8,-18,0],[4,34,0],[-.20,1.60,.11],[-.42,.72,-.62],[.25,.62,.72],.06);top=k([-.02,-.03,-.03],[2,-15,0],[-4,-9,0],[-9,-19,0],[3,34,0],[-.19,1.64,.10],[-.38,.55,-.76],[.25,.72,.6],.05);mid=k([0,-.06,.03],[8,0,0],[3,0,0],[2,0,0],[-6,2,0],[-.08,1.47,.40],[-.12,.86,.52],[.45,-.40,.9],0)
    lin=lambda u:u;K=[(0,hitp),(.10,back),(.52,up),(.70,top),(.86,mid,lambda u:u*u),(1,hitp,lin)];o=keys(K,t);o=dict(o);R=turnTo(o.pop('h'),o.pop('b'));o['prop']=[o.pop('at'),R];r=float(o.pop('rt'))
    o['footR'],o['footL']=F1,F2;o['armR']=dict(to=[0,r,0],on=1,grip=[0,1,0],pole=[-.8,-.5,-.35],curl=0);o['armL']=dict(to=[0,-.23,0],on=1,grip=[0,1,0],pole=[.8,-.5,-.2],curl=0);return o
def lift(t):
    F1,F2=(-.07,-.02,0,0,-14),(.07,.05,0,0,14);sh_=lambda y:0
    a=dict(hips=[0,-.02,0],hipsR=[4,0,0],spine=[2,0,0],chest=[2,0,0],head=[8,0,0],p=[0,0,.42],r=0.,z=0.,hR=[-.27,.17,.0],hL=[.27,.17,.0]);b=dict(hips=[0,-.40,-.12],hipsR=[34,0,0],spine=[17,0,0],chest=[14,0,0],head=[-20,0,0],p=[0,0,.42],r=0.,z=0.,hR=[-.27,.10,.12],hL=[.27,.10,.12])
    c=dict(b);c.update(hips=[0,-.16,-.07],hipsR=[20,0,0],spine=[6,0,0],chest=[2,0,0],head=[-8,0,0],p=[0,.68,.36]);d=dict(b);d.update(hips=[.02,-.10,-.02],hipsR=[4,12,0],spine=[-4,6,0],chest=[-8,6,-3],head=[4,-10,-4],p=[.16,1.24,.24],r=.8,z=.12)
    o0=walk(.15,True);D,X=pose(o0);P=X['uarmL']+D['chest']@A([.075,.085,.02]);e=dict(hips=[0,-.03,0],hipsR=[3,0,0],spine=[4,0,-3],chest=[4,0,-3],head=[-5,0,-5],p=P,r=np.pi/2,z=0.,hR=[-.05,.22,-.15],hL=[-.17,.15,.165])
    o=dict(keys([(0,a),(.30,b),(.38,b),(.60,c),(.80,d),(1,e)],t));R=ry(float(o.pop('r')))@rz(float(o.pop('z')));o['prop']=[o.pop('p'),R];o['footR'],o['footL']=F1,F2;hR,hL=o.pop('hR'),o.pop('hL');k=smooth(.06,.26,t);end=smooth(.86,1,t)
    o['armR']=dict(to=hR,on=1,pole=[-.8,-.3,-.4],dir=[.3*(1-end),-.6+.6*end,.7],palm=[0,.4,-.9]);o['armL']=dict(to=hL,on=1,pole=[.7,-.6+.0*end,-.3+.7*end],dir=[-.3-.25*end,-.6+1.15*end,.7-.45*end],palm=[-.7*end,.4-.9*end,-.9+.9*end]);return o
def cheer(t):
    F1,F2=(-.05,-.03,0,0,-10),(.05,.03,0,0,10);r=lambda y,x,b:dict(hips=[0,b,0],spine=[-2,0,0],chest=[-10,0,0],neck=[-6,0,0],head=[-13,0,0],hR=[-x,y,.06],hL=[x,y,.06]);c=dict(hips=[0,-.24,-.06],spine=[16,0,0],chest=[16,0,0],neck=[4,0,0],head=[4,0,0],hR=[-.24,1.12,.24],hL=[.24,1.12,.24]);lo=r(1.72,.36,-.05)
    o=dict(keys([(0,c),(.12,c),(.26,r(1.9,.33,-.01)),(.40,lo),(.52,r(1.92,.31,0)),(.66,lo),(.78,r(1.92,.33,-.01)),(.88,r(1.8,.36,-.03)),(1,dict(hips=[0,-.02,0],spine=[1,0,0],chest=[-1,0,0],neck=[2,0,0],head=[-1,0,0],hR=[-.40,.93,.1],hL=[.40,.93,.1]))],t));o['footR'],o['footL']=F1,F2;hR,hL=o.pop('hR'),o.pop('hL');up=float(smooth(1.2,1.6,hR[1]));o['armR']=dict(to=hR,pole=[-.8,-.35+.1*up,-.35+.9*up],curl=0);o['armL']=dict(to=hL,pole=[.8,-.35+.1*up,-.35+.9*up],curl=0);return o
def asleep(t):                                     # sitting in the stone, humming: chest slowly up and down, fists on his knees
    b=.5-.5*np.cos(2*np.pi*t);return dict(hips=[0,-.47,-.02],knee=[.22,1,.2],hipsR=[-4,0,0],spine=[9-2*b,0,0],chest=[10-6*b,0,0],neck=[10,0,0],head=[12-2*b,0,3],lids=50,footR=(-.06,.47,0,0,-10),footL=(.06,.47,0,0,10),armR=dict(to=[-.19,.635,.335],pole=[-.9,-.25,-.35],dir=[.2,-.35,1],palm=[.2,-1,-.35],curl=0,shrug=4*b),armL=dict(to=[.19,.635,.335],pole=[.9,-.25,-.35],dir=[-.2,-.35,1],palm=[-.2,-1,-.35],curl=0,shrug=4*b))
SITTING=asleep
# daily life: fishing with a long rod, a meal by the fire, a night's sleep (the game lays the body down)
def fish(t):
    o=idle(t);w=S_(t);n=float(smooth(.60,.64,t)*smooth(.74,.67,t));o['prop']=[A([-.10,1.02+.02*w+.05*n,.34]),rx(1.02+.03*w-.42*n)@rz(-.05)];o['armR']=dict(to=[0,.10,0],on=1,grip=[0,1,0],pole=[-.75,-.6,-.35],curl=0);o['armL']=dict(to=[0,-.13,0],on=1,grip=[0,1,0],pole=[.75,-.6,-.35],curl=0)
    o['spine']=[3-3*n,0,0];o['head']=[7-4*n,3*w,0];o['footR']=(-.05,-.10,0,0,-12);o['footL']=(.04,.10,0,0,8);return o
def eat(t):
    o=SITTING(t);o['lids']=0;o['chest']=[3+1.2*S_(t,2),0,0];o['neck']=[2,0,0];m=float(smooth(.10,.20,t)*smooth(.36,.28,t)+smooth(.52,.62,t)*smooth(.80,.72,t));o['head']=[2+5*m,7*S_(t,1,.1)*(1-m),0];a=o['armR'];p=A(a['to'],float)
    o['armR']=dict(to=list(p+(A([-.045,1.085,.215])-p)*m+A([-.05,0,.07])*4*m*(1-m)),pole=[-.85,-.55,-.2],dir=[.35*m,-.35+1.1*m,1-.5*m],palm=[.2*m,-1+.7*m,-.35-.5*m],curl=-20*m);return o
def lie(t):
    b=.5-.5*np.cos(2*np.pi*t);h=lambda q:dict(to=[q*.075,1.055,.155+.012*b],pole=[q*1.,-.35,.05],dir=[-q*.9,.15,.1],palm=[0,-.1,-1],curl=-8);return dict(spine=[0,0,0],chest=[-2.5*b,0,0],neck=[4,0,0],head=[3,14,0],lids=50,footR=(.0,0,0,24,-14),footL=(-.0,0,0,24,14),armR=h(-1),armL=h(1))
CLIPS={'asleep':(asleep,3.4,16,1),'idle':(idle,4.,24,1),'talk':(talk,4.,36,1),'hungry':(hungry,3.2,32,1),'walk':(walk,1.,24,1),'carry':(lambda t:walk(t,True),1.,24,1),'run':(run,.7,20,1),'chop':(chop,1.05,28,1),'lift':(lift,1.7,30,0),'cheer':(cheer,2.6,40,0),'fish':(fish,6.,48,1),'eat':(eat,6.,48,1),'lie':(lie,4.4,16,1)}

finish('josiah',CLIPS,asleep(0))
