# Trees of First Fire, made with Blender. Run leaves.py first, then this file. It writes trees.js for the game.
# Directions: y = up, 1 = one metre. Trunks are sculpted like the people (figure.py). Leaves are small bent cards that carry the picture leaves.png.
import sys,os
from kit import *
# ---------- broad trees ----------
def limbs(stem,arms,roots,k=.13):
    def f(P):
        d=None
        for a,b,r1,r2 in stem+arms:e=cap(P,a,b,r1,r2);d=e if d is None else add(d,e,k)
        for i,(a,far,r) in enumerate(roots):o=A([np.cos(a),0,np.sin(a)]);d=add(d,cap(P,o*r*.9+[0,.42*far/.5,0],o*far+[0,-.12,0],r*.62,r*.28),k*1.5)
        return d
    return f
def broad(name,balls,kind,count,size,dark,light,col,lean=(.10,.0),tris=430):
    t=Tree();fork=A([lean[0],2.55,lean[1]]);stem=[([0,-.35,0],[lean[0]*.3,1.3,lean[1]*.3],.255,.205),([lean[0]*.3,1.3,lean[1]*.3],fork,.205,.165)];arms=[]
    for b in balls:
        c=A(b[:3]);m=fork*.45+c*.55+[0,-.22,0];arms+=[(fork,m,.115,.075),(m,c,.075,.03)]
    top=max(b[1] for b in balls);trunk(t,limbs(stem,arms,[(a,.5+.12*np.sin(a*3),.21) for a in(.3,1.5,2.9,4.1,5.3)]),[-2,-.3,-2],[2,top+.1,2],.05,tris,col,balls);crown(t,balls,count,size,kind,dark,light);t.save(name)
round_=[[0,4.75,0,1.7],[1.35,4.2,.35,1.25],[.35,4.1,1.4,1.2],[-1.2,4.15,.75,1.2],[-1.1,4.2,-.85,1.25],[.55,4.15,-1.35,1.2],[.45,5.7,.3,1.15],[-.6,5.5,-.35,1.1]]
broad('bread',round_,'bread',330,1.06,'#264519','#7aa03f','#6a5644')
broad('broad',[[0,4.7,.1,1.55],[1.55,4.35,-.2,1.15],[.55,3.95,1.45,1.1],[-1.0,4.45,1.05,1.15],[-1.55,3.9,-.35,1.05],[-.25,4.1,-1.45,1.15],[.75,5.65,.15,1.05],[-.7,5.8,-.1,1.0]],'broad',330,1.0,'#274a1f','#74a047','#5f4c3b',(-.12,.08))
broad('tall',[[.05,4.5,0,1.3],[.95,3.75,.5,.95],[-.95,4.0,.45,1.0],[-.1,3.85,-1.05,1.0],[.75,5.0,-.55,1.0],[-.55,5.35,.35,1.05],[.25,6.1,.1,1.0],[.2,4.75,1.0,.9]],'broad',300,.92,'#2d4a1b','#86a245','#715e4b',(.08,-.12))
# ---------- the great round tree ----------
def great():
    t=Tree();b=[[0,7.2,0,3.0],[0,9.3,0,2.2]]+[[np.cos(i*.785)*3.3,5.6+.4*(i%2),np.sin(i*.785)*3.3,2.0] for i in range(8)]+[[np.cos(i*1.047+.4)*2.2,8+.4*(i%2),np.sin(i*1.047+.4)*2.2,1.75] for i in range(6)]
    stem=[([0,-.4,0],[0,1.7,0],.62,.48),([0,1.7,0],[.05,3.4,0],.48,.42)];arms=[]
    for i in range(6):
        a=i*1.047+.3;o=A([np.cos(a),0,np.sin(a)]);p=[.05,2.7+.25*(i%2),0];m=o*1.5+[0,4.1+.3*(i%2),0];e=o*3.1+[0,5.7,0];arms+=[(p,m,.27,.17),(m,e,.17,.07),(m,o*1.7+[0,7.4,0],.12,.05)]
    trunk(t,limbs(stem,arms,[(i*.897+.2,1.35+.35*np.sin(i*2.3),.5) for i in range(7)],.26),[-3.3,-.35,-3.3],[3.3,7.6,3.3],.085,1100,'#64523f',b,.8);crown(t,b,720,1.6,'small','#24421a','#77a046',.8);t.save('great')
great()
# ---------- palms: a ringed trunk and long drooping leaves ----------
def palm(name,seed):
    global R
    R=np.random.RandomState(seed);t=Tree();top=6.72;cx=lambda y:.84*max(0,y/top)**2.2
    ys=[-.35,.0,.25,.7,1.4,2.4,3.5,4.6,5.6,6.25,6.6,6.85];rs=[.34,.27,.20,.165,.15,.14,.132,.125,.12,.135,.17,.08];m=9;V=[];N=[];K=[];T=[]
    for i,(y,r) in enumerate(zip(ys,rs)):
        for j in range(m):a=j*2*np.pi/m;o=A([np.cos(a),0,np.sin(a)]);V.append(A([cx(y),y,0])+o*r*(1+.12*np.sin(a*3+seed)*(y<.3)));N.append(o+[0,.35*(y<.3)-.1,0]);k=(.62+.4*smooth(-.1,.8,y))*(1-.45*smooth(5.2,6.5,y));K.append(rgb('#7d6650' if y<6 else '#7a5c38')*k)
    for i in range(len(ys)-1):
        for j in range(m):a,q,e,f=i*m+j,i*m+(j+1)%m,(i+1)*m+j,(i+1)*m+(j+1)%m;T+=[[a,e,f],[a,f,q]]
    t.add(V,N,K,np.tile(BARK,(len(V),1)),T);hub=A([.84,6.72,0])
    def frond(yaw,e0,bend,L_,col,tip,vee,wide,seg=6,shade=1.):
        roll=R.uniform(-.25,.25);p=hub+A([np.sin(yaw),0,np.cos(yaw)])*.06;P=[];Nn=[];K=[];U=[];T=[];side0=A([np.cos(yaw),0,-np.sin(yaw)]);turn_=R.uniform(-.22,.22)
        for i in range(seg+1):
            u=i/seg;e=e0-bend*u**1.25;yw=yaw+turn_*u;d=A([np.sin(yw)*np.cos(e),np.sin(e),np.cos(yw)*np.cos(e)])
            if i:p=p+d*L_/seg
            nrm=unit(np.cross(d,side0));nrm*=np.sign(nrm[1]) if abs(nrm[1])>.05 else 1;sd=unit(np.cross(nrm,d));w=.172*L_*wide;s_=np.cos(roll*u)*sd+np.sin(roll*u)*nrm;up_=np.cross(d,s_);l=shade*(.52+.55*smooth(0,.5,u))
            for q in(-1,0,1):
                P.append(p+(s_*q*w*np.cos(vee)-(np.sign(up_[1]+1e-6)*up_)*abs(q)*w*np.sin(vee)));Nn.append(unit(unit(p-hub+[0,.5,0])*.55+A([0,.55,0])+s_*q*.5+nrm*.25));K.append((rgb(col)+(rgb(tip)-rgb(col))*u)*l*(1 if q else .92));U.append((.012+.965*u,.75+q*.228))
        for i in range(seg):
            for q in(0,1):a=i*3+q;T+=[[a,a+3,a+4],[a,a+4,a+1]]
        t.add(P,Nn,K,U,T)
    y0=R.rand()*6
    for i in range(4):frond(y0+i*1.6+R.uniform(-.2,.2),R.uniform(1.15,1.4),R.uniform(.5,.9),R.uniform(2.3,2.8),'#7fa244','#a9bd58',.35,.85)
    for i in range(7):frond(y0+.4+i*.898+R.uniform(-.14,.14),R.uniform(.62,.92),R.uniform(1.25,1.65),R.uniform(3.4,3.8),'#5f8a3a','#86a548',.5,1.18)
    for i in range(7):frond(y0+.9+i*.898+R.uniform(-.14,.14),R.uniform(.05,.35),R.uniform(1.15,1.5),R.uniform(3.2,3.7),'#4d7532','#7d9a44',.72,1.15,shade=.86)
    for i in range(2 if seed%2 else 3):frond(y0+1.3+i*2.3,-.55,.95,2.3,'#8a6a3c','#a58550',1.0,.75,5,.8)
    t.save(name)
palm('palm',5);palm('palm2',8)
pic=base64.b64encode(open(HERE+'/leaves.png','rb').read()).decode()
open(HERE+'/../trees.js','w').write('// Trees: trunks, branches and leaves. Made in Blender by art/leaves.py and art/trees.py, do not edit by hand.\nwindow.TREES='+json.dumps(OUT,separators=(',',':'))+';\nwindow.LEAVES="data:image/png;base64,'+pic+'";\n')
print('trees.js',os.path.getsize(HERE+'/../trees.js'));bpy.ops.wm.save_as_mainfile(filepath=HERE+'/trees.blend',compress=True)
