# The bushes and plants of First Fire, made with Blender (needs leaves.png and plantleaves.png). Writes plants.js.
from kit import *
# where the shapes sit in plantleaves.png, in units of 256 pixels: x, y of the left middle, length, half height
P={'fern':(.02,1.5,2.60,.46),'head':(2.88,1.5,.94,.48),'dash':(.04,.5,.96,.44),'grape':(1.02,.5,.95,.44),'ixora':(2.02,.5,.98,.44),'foot':(3.02,.5,.44,.215),'bloom':(3.505,.5,.44,.215)}
uv=lambda k,f,q:((P[k][0]+P[k][2]*f)/4,(P[k][1]+P[k][3]*q)/2)
# a leafy crown that takes its sprays from plantleaves.png instead of leaves.png
def crown2(t,balls,count,size,cell,dark,light,**o):
    a=len(t.U);crown(t,balls,count,size,'bread',dark,light,**o)
    for i in range(a,len(t.U)):
        u=t.U[i]
        if u[0,0]>=0:t.U[i]=A([uv(cell,(x*3-.02)/.96,(y-.25)/.225) for x,y in u])
def tube(t,a,b,r0,r1,col,m=5,l0=1.,l1=1.):
    a,b=A(a,float),A(b,float);d=unit(b-a);s=unit(np.cross(d,[.3,.1,1.] if abs(d[2])<.9 else [1.,.2,0]));u=np.cross(d,s);V=[];N=[];T=[]
    for p,r in((a,r0),(b,r1)):
        for j in range(m):w=j*2*np.pi/m;n=s*np.cos(w)+u*np.sin(w);V.append(p+n*r);N.append(n)
    for j in range(m):k=(j+1)%m;T+=[[j,m+j,m+k],[j,m+k,k]]
    t.add(V,N,np.concatenate([np.tile(rgb(col)*l0,(m,1)),np.tile(rgb(col)*l1,(m,1))]),np.tile(CORE,(2*m,1)),T)
# a long leaf (fern, palm) that rises and bends over, folded a little along its spine
def frond(t,p,yaw,e0,bend,L_,half,col,tip,at_,seg=5,vee=.35,dark=.5,shade=1.):
    p=A(p,float);roll=R.uniform(-.3,.3);side0=A([np.cos(yaw),0,-np.sin(yaw)]);V=[];N=[];K=[];U=[];T=[];turn_=R.uniform(-.25,.25)
    for i in range(seg+1):
        u=i/seg;e=e0-bend*u**1.2;yw=yaw+turn_*u;d=A([np.sin(yw)*np.cos(e),np.sin(e),np.cos(yw)*np.cos(e)])
        if i:p=p+d*L_/seg
        n=unit(np.cross(d,side0));n=n*(1 if n[1]>-.05 else -1);s_=unit(np.cross(n,d));s_=np.cos(roll*u)*s_+np.sin(roll*u)*n;l=shade*(dark+(1.06-dark)*smooth(0,.6,u))
        for q in(-1,0,1):V.append(p+s_*q*half*np.cos(vee)+n*abs(q)*half*np.sin(vee));N.append(unit(A([0,.8,0])+n*.5+s_*q*.35+d*.25));K.append((rgb(col)+(rgb(tip)-rgb(col))*u)*l*(1 if q else .94));U.append(at_(u,q))
    for i in range(seg):
        for q in(0,1):a=i*3+q;T+=[[a,a+3,a+4],[a,a+4,a+1]]
    t.add(V,N,K,U,T)
# ---------- two leafy bushes ----------
def bush(name,balls,kind,count,size,dark,light):t=Tree();crown(t,balls,count,size,kind,dark,light,core=.72,droop=.05,up=.45);t.save(name)
bush('bush',[[0,.42,0,.62],[.52,.30,.2,.44],[-.45,.30,-.25,.45],[-.1,.26,.5,.38]],'broad',92,.56,'#2b4a1b','#8aab48')
bush('bush2',[[.05,.46,0,.60],[-.45,.34,.28,.42],[.42,.30,-.32,.44],[.35,.24,.42,.34]],'small',72,.66,'#27461d','#86a24a')
# ---------- fern ----------
def fern():
    t=Tree();y0=1.1
    for i in range(5):frond(t,[0,.02,0],y0+i*1.257+R.uniform(-.2,.2),R.uniform(1.12,1.3),R.uniform(1.0,1.35),R.uniform(.95,1.15),.21,'#5f8c37','#a5bd58',lambda u,q:uv('fern',u,q),dark=.42)
    for i in range(7):frond(t,[0,.02,0],y0+.5+i*.898+R.uniform(-.15,.15),R.uniform(.62,.85),R.uniform(1.0,1.35),R.uniform(1.05,1.25),.235,'#45742b','#86a549',lambda u,q:uv('fern',u,q),dark=.38,shade=.95)
    t.save('fern')
fern()
# ---------- ixora: shiny leaves and round red flower heads ----------
def ixora():
    t=Tree();b=[[0,.70,0,.46],[.24,.40,.16,.38],[-.26,.43,.1,.38],[.02,.40,-.3,.38]];crown2(t,b,84,.46,'ixora','#1f4019','#5f8f38',core=.74,droop=.02,up=.5)
    for i in range(9):
        a=i*2.4;q=.14 if i<2 else .47;y=1.17 if i<2 else .72+.2*(i%3);c=A([np.cos(a)*q,y,np.sin(a)*q]);n=unit(c-[0,.52,0]+[0,.12,0]);s=unit(np.cross(n,[.2,.1,1.]));f=np.cross(n,s);r=.155*R.uniform(.9,1.1);V=[c+n*.055];N=[n];U=[uv('head',.5,0)];K=[rgb('#f0583c')];m=8
        for j in range(m):w=j*2*np.pi/m;o=s*np.cos(w)+f*np.sin(w);V.append(c+o*r-n*.045);N.append(unit(n*.7+o*.7));U.append(uv('head',.5+.5*np.cos(w),np.sin(w)));K.append(rgb('#d2303a')*(.62+.22*n[1]+.22*(o@A([0,1,0]))))
        t.add(V,N,K,U,[[0,1+j,1+(j+1)%m] for j in range(m)])
    t.save('ixora')
ixora()
# ---------- sea grape: round stiff leaves, some of them red ----------
def grape():
    t=Tree();b=[[0,.62,0,.80],[.78,.46,.2,.58],[-.68,.44,-.3,.58],[-.1,.44,.72,.54]];crown2(t,b,110,.74,'grape','#345427','#9ab35f',core=.74,droop=.0,up=.4)
    k=[i for i in range(len(t.U)) if t.U[i][0,0]>=0]
    for i in k[::9]:t.K[i]=t.K[i]*A([1.5,.62,.6])                 # old leaves turn red before they fall
    t.save('grape')
grape()
# ---------- sago palm: a short scaly stem and a fountain of stiff feathers (these come from leaves.png) ----------
def sago():
    t=Tree();m=8;ys=[-.12,.0,.12,.24,.34,.42];rs=[.19,.20,.175,.18,.15,.05];V=[];N=[];K=[];T=[]
    for i,(y,r) in enumerate(zip(ys,rs)):
        for j in range(m):a=(j+.5*(i%2))*2*np.pi/m;o=A([np.cos(a),0,np.sin(a)]);V.append(o*r+[0,y,0]);N.append(o+[0,.25,0]);K.append(rgb('#6b533a')*(.55+.5*y/.4)*(1.15 if i%2 else .85))
    for i in range(len(ys)-1):
        for j in range(m):a,q,e,f=i*m+j,i*m+(j+1)%m,(i+1)*m+j,(i+1)*m+(j+1)%m;T+=[[a,e,f],[a,f,q]]
    t.add(V,N,K,np.tile(CORE,(len(V),1)),T);f=lambda u,q:(.012+.965*u,.75+q*.228)
    for i in range(6):frond(t,[0,.36,0],.3+i*1.047+R.uniform(-.15,.15),R.uniform(1.0,1.2),R.uniform(.55,.8),R.uniform(.9,1.05),.19,'#6d9a40','#b2c463',f,vee=.6,dark=.5,seg=4)
    for i in range(12):frond(t,[0,.33,0],i*.5236+R.uniform(-.1,.1),R.uniform(.45,.75),R.uniform(.75,1.05),R.uniform(1.15,1.35),.215,'#447430','#83a149',f,vee=.55,dark=.42,seg=4)
    t.save('sago')
sago()
# ---------- dasheen: big heart-shaped leaves on long stalks, tips hanging down ----------
def heart(t,c,yaw,tilt,L_,col,light=1.,fold=.12,back=None):   # c = where the stalk joins, tilt = how far the tip hangs
    c=A(c,float);d=A([np.sin(yaw)*np.cos(tilt),-np.sin(tilt),np.cos(yaw)*np.cos(tilt)]);s=A([np.cos(yaw),0,-np.sin(yaw)]);n=np.cross(d,s);n=n*np.sign(n[1]+1e-9);V=[];N=[];K=[];U=[];T=[];us=[0,.22,.406,.62,.82,1];qs=[-1,-.5,0,.5,1]
    for u in us:
        for q in qs:
            x=(u-.406)*L_;y=q*.4583*L_;V.append(c+d*x+s*y+n*(fold*abs(q)*L_*.6-.32*max(0,x)**2/L_-.25*max(0,-x)**2/L_));N.append(unit(n*.7+A([0,.55,0])+s*q*.3+d*(u-.4)*.5));K.append(rgb(col)*light*(.80+.24*abs(q)+.10*u));U.append(uv('dash',u,q))
    for i in range(5):
        for j in range(4):a=i*5+j;T+=[[a,a+5,a+6],[a,a+6,a+1]]
    t.add(V,N,K,U,T)
def dash():
    t=Tree()
    for i in range(7):
        a=i*2.4+.3;h=[.78,.46,.62,.38,.70,.52,.86][i];q=[.16,.38,.30,.40,.24,.36,.06][i];c=A([np.sin(a)*q,h,np.cos(a)*q]);m=c*A([.45,.62,.45]);tube(t,[c[0]*.12,-.03,c[2]*.12],m,.020,.015,'#7d9150',4,.5,.85);tube(t,m,c,.015,.009,'#86a257',4,.85,1.1)
        heart(t,c,a,R.uniform(.45,.75),[.62,.56,.60,.50,.60,.56,.50][i],['#5a9a48','#74b058','#66a54c'][i%3],.78+.42*h)
    t.save('dash')
dash()
def throne():                                              # the one big flat leaf where a whistling frog sits
    t=Tree();tube(t,[0,-.03,0],[.0,.45,.03],.026,.019,'#7d9150',5,.5,.85);tube(t,[.0,.45,.03],[.02,.875,0],.019,.012,'#86a257',5,.85,1.1);heart(t,[.02,.878,0],.4,.06,.92,'#7cba5c',1.12,.05);t.save('throne')
throne()
def pick_():                                               # two young leaves you can pick
    t=Tree()
    for i,(a,h,q,L_) in enumerate([(.4,.30,.10,.30),(3.3,.22,.12,.26)]):c=A([np.sin(a)*q,h,np.cos(a)*q]);tube(t,[c[0]*.1,-.02,c[2]*.1],c*A([.5,.6,.5]),.010,.008,'#8fae5c',4,.6,.9);tube(t,c*A([.5,.6,.5]),c,.008,.005,'#97b863',4,.9,1.1);heart(t,c,a,.5,L_,'#8cc664',1.15)
    t.save('dleaf')
pick_()
# ---------- beach vine: runners over the sand, leaves like goat's feet, pink flowers ----------
def vine():
    t=Tree()
    for r in range(6):
        a=r*1.047+R.uniform(-.2,.2);x=z=0.;pts=[]
        for i in range(10):
            a+=R.uniform(-.35,.35);x+=np.cos(a)*.17;z+=np.sin(a)*.17;pts.append((x,z,a));w=a+(1.25 if i%2 else -1.25)+R.uniform(-.3,.3);L_=R.uniform(.17,.25)*(1-.03*i);d=A([np.cos(w),0,np.sin(w)]);s=A([-d[2],0,d[0]]);c=A([x,R.uniform(.05,.09),z]);tl=R.uniform(-.15,.25);V=[];U=[]
            for f in(0,1):
                for q in(-1,0,1):V.append(c+d*(f*L_)+s*q*L_*.49+[0,(.10*abs(q)+f*tl)*L_+.0,0]);U.append(uv('foot',f,q))
            col=rgb(['#4f8a35','#6b9f42','#417530'][(r+i)%3]);t.add(V,[unit(A([0,1,0])+s*q*.3+d*.15) for f in(0,1) for q in(-1,0,1)],[col*(.8+.3*f) for f in(0,1) for q in range(3)],U,[[0,3,4],[0,4,1],[1,4,5],[1,5,2]])
        V=[];                                                    # the runner itself: a thin strip
        for x_,z_,a_ in [(0,0,r*1.047)]+pts[1::2]:o=A([-np.sin(a_),0,np.cos(a_)])*.009;V+=[A([x_,.035,z_])-o,A([x_,.035,z_])+o]
        t.add(V,[[0,1,0]]*len(V),np.tile(rgb('#8b7a4c'),(len(V),1)),np.tile(CORE,(len(V),1)),[q for i in range(len(V)//2-1) for q in([i*2,i*2+2,i*2+3],[i*2,i*2+3,i*2+1])])
        if r%2==0:                                               # a flower, open to the sky
            x_,z_,_=pts[4+r];c=A([x_*.92,.15,z_*.92]);n=unit(A([R.uniform(-.5,.5),1,R.uniform(-.5,.5)]));s=unit(np.cross(n,[.1,0,1.]));f=np.cross(n,s);V=[c-n*.05];N=[n];U=[uv('bloom',.5,0)];K=[rgb('#8c2f78')];tube(t,[c[0],.03,c[2]],c-n*.05,.006,.012,'#7f9a55',3)
            for j in range(8):w=j*np.pi/4;o=s*np.cos(w)+f*np.sin(w);V.append(c+o*.085);N.append(unit(n+o*.3));U.append(uv('bloom',.5+.5*np.cos(w),np.sin(w)));K.append(rgb('#d98ac6'))
            t.add(V,N,K,U,[[0,1+j,1+(j+1)%8] for j in range(8)])
    t.save('vine')
vine()
pic=base64.b64encode(open(HERE+'/plantleaves.png','rb').read()).decode()
open(HERE+'/../plants.js','w').write('// Bushes and plants. Made in Blender by art/plantleaves.py and art/plants.py, do not edit by hand.\nwindow.PLANTS='+json.dumps(OUT,separators=(',',':'))+';\nwindow.PLANTLEAVES="data:image/png;base64,'+pic+'";\n')
print('plants.js',os.path.getsize(HERE+'/../plants.js'));bpy.ops.wm.save_as_mainfile(filepath=HERE+'/plants.blend',compress=True)
