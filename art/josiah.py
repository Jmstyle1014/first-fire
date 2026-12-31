# Builds Josiah with Blender: sculpts the body, gives it a skeleton, animates it, and writes
#   art/josiah.blend  (open this in Blender)   and   josiah.js  (what the game loads)
# Run with:  python art/josiah.py     (needs: pip install bpy scikit-image scipy)
# Directions: x = his left, y = up, z = forwards. 1 = one metre.
import bpy, numpy as np, json, base64, os, sys
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree
from skimage.measure import marching_cubes
HERE=os.path.dirname(os.path.abspath(__file__)); A=np.array
SKIN,HAIR,CLOTH,SCARF,PANTS,BELT='#6e4a38','#17100e','#b8863b','#a63a24','#3a4658','#4a3626'
rgb=lambda h:A([int(h[i:i+2],16)/255 for i in(1,3,5)])
smooth=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
unit=lambda v:A(v,float)/max(1e-9,np.linalg.norm(v))

# ---------- skeleton ----------
ARM=unit([.60,-.80,0]); J={'hips':[0,.93,0],'spine':[0,1.06,0],'chest':[0,1.22,-.01],'neck':[0,1.425,-.015],'head':[0,1.50,0],'lids':[0,1.6287,.0815]}
PAR={'hips':None,'spine':'hips','chest':'spine','neck':'chest','head':'neck','lids':'head'}
for s,q in(('R',-1),('L',1)):
    d=ARM*[q,1,1];sh=A([q*.2,1.36,-.01])
    J.update({'clav'+s:[q*.04,1.385,-.005],'uarm'+s:sh,'farm'+s:sh+d*.29,'hand'+s:sh+d*.555,'fing'+s:sh+d*.645,'thigh'+s:[q*.1,.9,0],'shin'+s:[q*.108,.49,.012],'foot'+s:[q*.112,.085,-.015],'toe'+s:[q*.118,.028,.085]})
    PAR.update({'clav'+s:'chest','uarm'+s:'clav'+s,'farm'+s:'uarm'+s,'hand'+s:'farm'+s,'fing'+s:'hand'+s,'thigh'+s:'hips','shin'+s:'thigh'+s,'foot'+s:'shin'+s,'toe'+s:'foot'+s})
J['prop']=[0,0,0];PAR['prop']=None
J={k:A(v,float) for k,v in J.items()};BONES=[b for b in J]
END={'hips':J['spine'],'spine':J['chest'],'chest':J['neck'],'neck':J['head'],'head':A([0,1.76,0]),'lids':J['lids']+[0,0,.05],'prop':A([0,.2,0])}
for s in'RL':END.update({'clav'+s:J['uarm'+s],'uarm'+s:J['farm'+s],'farm'+s:J['hand'+s],'hand'+s:J['fing'+s],'fing'+s:J['fing'+s]+(J['fing'+s]-J['hand'+s])*.8,'thigh'+s:J['shin'+s],'shin'+s:J['foot'+s],'foot'+s:J['toe'+s],'toe'+s:J['toe'+s]+[0,0,.07]})

# ---------- sculpting: every shape is a formula for "how far is this point from the surface" ----------
def ell(P,c,r):
    r=A(r if np.ndim(r) else[r]*3,float);q=(P-c)/r;k0=np.linalg.norm(q,axis=-1);k1=np.linalg.norm(q/r,axis=-1);return k0*(k0-1)/np.maximum(k1,1e-6)
def cap(P,a,b,r1,r2):
    a,b=A(a,float),A(b,float);d=b-a;t=np.clip(((P-a)@d)/(d@d),0,1);return np.linalg.norm(P-a-t[...,None]*d,axis=-1)-(r1+(r2-r1)*t)
def add(a,b,k=.03):h=np.maximum(k-np.abs(a-b),0)/k;return np.minimum(a,b)-h*h*k/4
def cut(a,b,k=.008):return-add(-a,b,k)
def both(P,a,b,k=.008):return-add(-a,-b,k)
def mir(P):Q=P.copy();Q[...,0]=np.abs(Q[...,0]);return Q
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
Z=A([0,0,1.])
def arm(P):
    d=cap(P,sh+ARM*.07,el,.06,.049);d=add(d,ell(P,sh+ARM*.17+Z*.018,[.05,.062,.045]),.04);d=add(d,ell(P,sh+ARM*.18-Z*.022,[.046,.07,.038]),.04)
    d=add(d,cap(P,el,wr,.049,.031),.03);d=add(d,ell(P,el+ARM*.065+[.012,.008,.008],[.045,.06,.044]),.035)
    n=A([ARM[1],-ARM[0],0])                       # out of the palm, towards the body
    pal=add(cap(P,wr+ARM*.03+Z*.018,wr+ARM*.085+Z*.026,.021,.021),cap(P,wr+ARM*.03-Z*.016,wr+ARM*.08-Z*.024,.021,.019),.03);d=add(d,pal,.025)
    for i in range(4):
        z=.032-.0205*i;l=[.92,1,.95,.78][i];k=wr+ARM*(.093-.004*abs(i-1))+Z*z;a=k+(ARM*.034+n*.012)*l;b=a+(ARM*.012+n*.027)*l;c=b+(-ARM*.012+n*.018)*l
        f=np.minimum(cap(P,k,a,.0125,.0115),np.minimum(cap(P,a,b,.0115,.0105),cap(P,b,c,.0105,.009)));d=add(d,f,.009)
    t0=wr+ARM*.032+Z*.034;t1=t0+ARM*.03+Z*.024+n*.014;t2=t1+ARM*.03+Z*.0+n*.014;return add(d,np.minimum(cap(P,t0,t1,.0165,.0135),cap(P,t1,t2,.0135,.0105)),.014)
def foot(P):
    an=J['footL'];d=cap(P,[.11,.3,-.004],an+[0,.01,0],.05,.036);d=add(d,ell(P,[.1105,.3,-.022],[.040,.08,.040]),.03);d=add(d,ell(P,an+[0,-.045,-.03],[.034,.038,.042]),.03)
    d=add(d,cap(P,an+[.0,-.025,.02],[.117,.03,.1],.038,.029),.03);d=add(d,ell(P,[.12,.024,.11],[.047,.021,.04]),.02)
    for i in range(5):d=add(d,ell(P,[.088+.0165*i,.017,.158-.0065*i-.002*i*i],[.0125-.0014*i,.013,.02-.002*i]),.008)
    return cut(d,P[...,1]-.004,.01)
C0=A([0,1.52,0]);HS=1.16
def head0(P,ears=True):
    M=mir(P);d=ell(P,[0,1.640,-.014],[.088,.104,.106]);d=add(d,ell(P,[0,1.562,.026],[.066,.062,.067]),.045);d=add(d,ell(M,[.043,1.583,.058],[.03,.026,.03]),.03)
    d=add(d,ell(P,[0,1.518,.066],[.034,.024,.027]),.03);d=add(d,ell(M,[.03,1.641,.082],[.03,.0115,.016]),.018);d=cut(d,ell(M,[.034,1.615,.112],[.024,.0165,.024]),.02)
    d=add(d,cap(P,[0,1.63,.092],[0,1.585,.113],.0095,.0145),.014);d=add(d,ell(M,[.0135,1.5795,.103],[.0125,.0095,.0125]),.008)
    Q_=P.copy();Q_[...,1]-=9*P[...,0]**2;d=add(d,ell(Q_,[0,1.5495,.0895],[.033,.0075,.0125]),.007);d=add(d,ell(Q_,[0,1.537,.088],[.029,.0088,.013]),.006)
    if not ears:return d
    e=ell(M,[.094,1.604,-.012],[.0125,.031,.0205]);e=cut(e,ell(M,[.104,1.606,-.006],[.008,.018,.011]),.006);return add(d,e,.01)
big=lambda P:(P-C0)/HS+C0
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

def sculpt(f,lo,hi,step):
    ax=[np.arange(a,b+step,step) for a,b in zip(lo,hi)];P=np.stack(np.meshgrid(*ax,indexing='ij'),-1);v,t,_,_=marching_cubes(f(P),0,spacing=(step,)*3);return v+[a[0] for a in ax],t[:,::-1]
def normals(f,V,e=.0012):
    g=np.stack([f(V+np.eye(3)[i]*e)-f(V-np.eye(3)[i]*e) for i in range(3)],-1);return g/np.maximum(np.linalg.norm(g,axis=1,keepdims=True),1e-9)

# ---------- into Blender ----------
bpy.ops.wm.read_factory_settings(use_empty=True)
B=lambda v:np.stack([A(v)[...,0],-A(v)[...,2],A(v)[...,1]],-1)      # game directions -> Blender directions
C3=Matrix(((1,0,0),(0,0,-1),(0,1,0)))
def thin(name,V,T,n):                                            # Blender's Decimate keeps the shape with far fewer triangles
    me=bpy.data.meshes.new(name);me.from_pydata(B(V).tolist(),[],T.tolist());o=bpy.data.objects.new(name,me);bpy.context.collection.objects.link(o)
    m=o.modifiers.new('d','DECIMATE');m.ratio=min(1,n/len(T));dg=bpy.context.evaluated_depsgraph_get();e=bpy.data.meshes.new_from_object(o.evaluated_get(dg));bpy.data.objects.remove(o)
    e.calc_loop_triangles();W=A([v.co for v in e.vertices]);return np.stack([W[:,0],W[:,2],-W[:,1]],-1),A([t.vertices for t in e.loop_triangles])
PARTS=[]
def part(name,f,lo,hi,step,n,col,mirror=False,paint=None):
    V,T=sculpt(f,lo,hi,step);V,T=thin(name,V,T,n);N=normals(f,V)
    fn=np.cross(V[T[:,1]]-V[T[:,0]],V[T[:,2]]-V[T[:,0]]);T=T[:,::-1] if (fn*N[T].sum(1)).sum()<0 else T
    K=np.tile(rgb(col),(len(V),1));K=paint(V,N,K) if paint else K;sides=[(name,V,N,T)]
    if mirror:f_=A([-1,1,1]);sides=[(name+'L',V,N,T),(name+'R',V*f_,N*f_,T[:,::-1])]
    for a in sides:PARTS.append(dict(name=a[0],V=a[1],N=a[2],T=a[3],K=K.copy()));print(a[0],len(a[1]),len(a[3]))
def mix(K,h,w):return K+(rgb(h)-K)*w[:,None]
def faceP(V,N,K):
    Q=big(V);U=Q.copy();U[:,1]-=9*Q[:,0]**2;lip=np.minimum(ell(U,[0,1.5495,.0895],[.034,.0075,.016]),ell(U,[0,1.537,.088],[.030,.0088,.0165]));K=mix(K,'#7a4238',smooth(.0025,-.001,lip));K=mix(K,'#2c1814',smooth(.0022,.0006,np.abs(U[:,1]-1.5435))*smooth(.039,.034,np.abs(Q[:,0]))*(Q[:,2]>.07))
    M=mir(Q);K=mix(K,'#744a37',.55*smooth(.03,.0,np.linalg.norm(M-[.046,1.587,.082],axis=1)));return mix(K,'#6f4735',.5*smooth(.02,.004,np.linalg.norm(Q-[0,1.588,.124],axis=1)))
def armP(V,N,K):n=A([ARM[1],-ARM[0],0]);t=(V-wr)@ARM;return mix(K,'#9a6d57',.75*smooth(.1,.7,N@n)*smooth(.0,.03,t))
part('shirt',shirt,[-.42,.92,-.2],[.42,1.47,.2],.0085,2100,CLOTH);part('trousers',trousers,[-.25,.18,-.2],[.25,.98,.17],.0085,1500,PANTS);part('belt',belt,[-.2,.91,-.16],[.2,.99,.16],.005,700,BELT,False,lambda V,N,K:mix(K,'#c99a35',(V[:,2]>.117)*(np.abs(V[:,0])<.027)*1.))
part('arm',arm,[.2,.76,-.1],[.68,1.36,.12],.0045,1350,SKIN,True,armP);part('foot',foot,[.04,-.01,-.09],[.19,.31,.2],.005,520,SKIN,True)
part('head',head,[-.13,1.34,-.15],[.13,1.8,.16],.0042,2500,SKIN,False,faceP);part('hair',hair,[-.14,1.53,-.17],[.14,1.83,.16],.0045,1000,HAIR);part('beard',beard,[-.12,1.46,-.03],[.12,1.63,.16],.004,900,HAIR);part('scarf',scarf,[-.14,1.29,-.13],[.14,1.46,.15],.0055,800,SCARF)
# eyes, lids and brows are simple shapes
def ball(c,r,col,rows=8,cols=12,a0=0,a1=np.pi,axis=2):
    a=np.linspace(a0,a1,rows);b=np.linspace(0,2*np.pi,cols,endpoint=False);D=[]
    for i in a:
        for j in b:D.append([np.sin(i)*np.cos(j),np.sin(i)*np.sin(j),np.cos(i)])
    D=A(D);T=[]
    for i in range(rows-1):
        for j in range(cols):p,q=i*cols+j,i*cols+(j+1)%cols;T+=[[p,p+cols,q],[q,p+cols,q+cols]]
    return A(c)+D*r,D,A(T),np.tile(rgb(col),(len(D),1)),D
for q in(-1,1):
    c=C0+(A([q*.034,1.6185,.0745])-C0)*HS;V,N,T,K,D=ball(c,.0205,'#c9c1b4',12,16);ang=np.arccos(np.clip(D@unit([-q*.03,.03,1]),-1,1));V=c+np.stack([D[:,0],D[:,1],D[:,2]],1)*.0205;K[ang<.56]=rgb('#3b2114');K[ang<.27]=rgb('#080505');PARTS.append(dict(name='eye',V=V,N=N,T=T,K=K,bone='head'))
    V,N,T,K,D=ball(c+[.0055,.0065,.0192],.0024,'#ffffff',5,6);PARTS.append(dict(name='glint',V=V,N=N,T=T,K=K,bone='head'))
    # upper lid: a slice of a slightly larger ball
    rows,cols=6,12;L=[]
    for i in range(rows):
        e=.36+i/(rows-1)*1.75
        for j in range(cols):s=-1.35+2.7*j/(cols-1);L.append([np.sin(s),np.cos(s)*np.sin(e),np.cos(s)*np.cos(e)])
    L=A(L);T=[]
    for i in range(rows-1):
        for j in range(cols-1):p=i*cols+j;T+=[[p,p+1,p+cols],[p+1,p+cols+1,p+cols]]
    K=np.tile(rgb('#573828'),(len(L),1));K[:cols]=rgb('#1c1210');PARTS.append(dict(name='lid',V=c+L*.0222,N=L,T=A(T),K=K,bone='lids'))
    f=lambda P,q=q:np.minimum(cap(big(P),[q*.0155,1.6475,.1005],[q*.037,1.6575,.0965],.0056,.0060),cap(big(P),[q*.037,1.6575,.0965],[q*.058,1.648,.078],.0060,.0036))*HS
    V,T=sculpt(f,[min(q*.085,q*.005),1.64,.06],[max(q*.085,q*.005),1.71,.14],.003);V,T=thin('brow',V,T,260);PARTS.append(dict(name='brow',V=V,N=normals(f,V),T=T,K=np.tile(rgb(HAIR),(len(V),1)),bone='head'))

# ---------- soft shadows in the folds, painted into the colours ----------
allV=np.concatenate([p['V'] for p in PARTS]);off=np.cumsum([0]+[len(p['V']) for p in PARTS]);allT=np.concatenate([p['T']+o for p,o in zip(PARTS,off)]);tree=BVHTree.FromPolygons([Vector(v) for v in allV],allT.tolist())
rs=np.random.RandomState(4);DIR=rs.normal(size=(56,3));DIR/=np.linalg.norm(DIR,axis=1,keepdims=True)
for p in PARTS:
    if p['name'] in('eye','glint'):continue
    for i,(v,n) in enumerate(zip(p['V'],p['N'])):
        D=DIR*np.sign(DIR@n)[:,None];w=D@n;o=Vector(v+n*.004);hit=A([1-h/.22 if (h:=tree.ray_cast(o,Vector(d),.22)[3]) else 0 for d in D]);p['K'][i]*=1-.62*(w*hit).sum()/w.sum()

# ---------- skeleton in Blender, and which bone moves which skin ----------
ad=bpy.data.armatures.new('Josiah');rig=bpy.data.objects.new('Josiah',ad);bpy.context.collection.objects.link(rig);bpy.context.view_layer.objects.active=rig;bpy.ops.object.mode_set(mode='EDIT')
for b in BONES:e=ad.edit_bones.new(b);e.head=B(J[b]);e.tail=B(END[b]);e.roll=0
for b in BONES:
    if PAR[b]:ad.edit_bones[b].parent=ad.edit_bones[PAR[b]]
for b in('lids','prop'):ad.edit_bones[b].use_deform=False
bpy.ops.object.mode_set(mode='OBJECT')
def link(p):
    me=bpy.data.meshes.new(p['name']);me.from_pydata(B(p['V']).tolist(),[],p['T'].tolist());at=me.color_attributes.new('Col','FLOAT_COLOR','POINT');lin=np.where(p['K']<.04045,p['K']/12.92,((p['K']+.055)/1.055)**2.4)
    at.data.foreach_set('color',np.concatenate([lin,np.ones((len(lin),1))],1).ravel());me.shade_smooth();o=bpy.data.objects.new(p['name'],me);bpy.context.collection.objects.link(o);p['o']=o
    m=bpy.data.materials.get('paint')
    if not m:
        m=bpy.data.materials.new('paint');m.use_nodes=True;nt=m.node_tree;c=nt.nodes.new('ShaderNodeVertexColor');c.layer_name='Col';nt.links.new(c.outputs[0],nt.nodes['Principled BSDF'].inputs['Base Color']);nt.nodes['Principled BSDF'].inputs['Roughness'].default_value=.75
    me.materials.append(m);return o
auto=[]
for p in PARTS:
    link(p);W=p['W']=np.zeros((len(p['V']),len(BONES)));I=BONES.index;y=p['V'][:,1];n=p['name']
    if p.get('bone'):W[:,I(p['bone'])]=1
    elif n in('hair','beard'):W[:,I('head')]=1
    elif n=='head':a=smooth(1.455,1.53,y);b=smooth(1.38,1.44,y);W[:,I('head')]=a;W[:,I('neck')]=(1-a)*b;W[:,I('chest')]=(1-a)*(1-b)
    elif n=='scarf':W[:,I('neck')]=.35;W[:,I('chest')]=.65
    elif n=='belt':W[:,I('hips')]=.8;W[:,I('spine')]=.2
    else:auto.append(p)
for o in bpy.context.selected_objects:o.select_set(False)
for p in auto:p['o'].select_set(True)
rig.select_set(True);bpy.context.view_layer.objects.active=rig;bpy.ops.object.parent_set(type='ARMATURE_AUTO')   # Blender's automatic weights
ALLOW={'shirt':['spine','chest','clavR','clavL','uarmR','uarmL','hips'],'trousers':['hips','thighR','thighL','shinR','shinL'],'armR':['uarmR','farmR','handR','fingR'],'armL':['uarmL','farmL','handL','fingL'],'footR':['shinR','footR','toeR'],'footL':['shinL','footL','toeL']}
for p in auto:
    o,W=p['o'],p['W'];names=[g.name for g in o.vertex_groups]
    for v in o.data.vertices:
        for g in v.groups:
            if names[g.group] in ALLOW[p['name']]:W[v.index,BONES.index(names[g.group])]=g.weight
    bad=np.where(W.sum(1)<.01)[0];print(p['name'],'weights missing',len(bad),'of',len(W))
    for i in bad:
        best=min(ALLOW[p['name']],key=lambda b:cap(p['V'][i][None],J[b],END[b],0,0)[0]);W[i,BONES.index(best)]=1
    if p['name']=='shirt':
        k=smooth(-.012,.05,shirt(p['V'],True)-sleeve(p['V']));up=smooth(1.24,1.36,p['V'][:,1])
        for s,q in(('R',-1),('L',1)):
            a,c,h=[BONES.index(b) for b in('uarm'+s,'clav'+s,'chest')];on=p['V'][:,0]*q>0;W[:,a]=np.where(on,k,0);W[:,c]=np.where(on,(1-k)*up*.6*smooth(.03,.14,p['V'][:,0]*q),0)
        low=1-W[:,[BONES.index(b) for b in('uarmR','uarmL','clavR','clavL')]].sum(1);t=[BONES.index(b) for b in('hips','spine','chest')];W[:,t]*=(low/np.maximum(W[:,t].sum(1),1e-6))[:,None]
    if p['name'].startswith('trousers'):        # each leg only follows its own bones
        for s,q in(('R',-1),('L',1)):
            k=smooth(.02,-.02,p['V'][:,0]*q)
            for b in('thigh','shin'):W[:,BONES.index(b+s)]*=1-k
for p in PARTS:
    W=p['W'];keep=np.argsort(-W,1)[:,:4];M=np.zeros_like(W);np.put_along_axis(M,keep,np.take_along_axis(W,keep,1),1);p['W']=M/M.sum(1,keepdims=True);o=p['o'];o.vertex_groups.clear()
    for j,b in enumerate(BONES):
        ix=np.where(p['W'][:,j]>.001)[0]
        if len(ix):
            g=o.vertex_groups.new(name=b)
            for i in ix:g.add([int(i)],float(p['W'][i,j]),'REPLACE')
    if not any(m.type=='ARMATURE' for m in o.modifiers):o.parent=rig;o.modifiers.new('rig','ARMATURE').object=rig

# ---------- posing ----------
def rx(a):c,s=np.cos(a),np.sin(a);return A([[1,0,0],[0,c,-s],[0,s,c]])
def ry(a):c,s=np.cos(a),np.sin(a);return A([[c,0,s],[0,1,0],[-s,0,c]])
def rz(a):c,s=np.cos(a),np.sin(a);return A([[c,-s,0],[s,c,0],[0,0,1]])
eul=lambda e:ry(e[1])@rx(e[0])@rz(e[2]);D2=np.pi/180
def frame(u,n):u=unit(u);n=unit(A(n)-u*(u@n));return np.stack([u,n,np.cross(u,n)],1)
def aim(u0,n0,u1,n1):return frame(u1,n1)@frame(u0,n0).T
def bend(a,t,l1,l2,pole):
    v=t-a;d=np.linalg.norm(v);d=min(max(d,abs(l1-l2)+.01),(l1+l2)*.9985);u=unit(v);c=(l1*l1+d*d-l2*l2)/(2*l1*d);p=unit(A(pole)-u*(u@pole));k=a+u*l1*c+p*l1*np.sqrt(max(0,1-c*c));return unit(k-a),unit(a+u*d-k)
def pose(o):
    """o: hips [x,y,z] shift; hipsR, spine, chest, neck, head = [lean, turn, tilt] in degrees; footR/L = (x,z,height,pitch,yaw); armR/L = dict"""
    e=lambda k:eul(A(o.get(k,[0,0,0]),float)*D2);D={};X={};X['hips']=J['hips']+A(o.get('hips',[0,0,0]),float);D['hips']=e('hipsR')
    def go(b,local):p=PAR[b];D[b]=D[p]@local;X[b]=X[p]+D[p]@(J[b]-J[p])
    for b in('spine','chest','neck','head'):go(b,e(b))
    go('lids',rx(o.get('lids',0)*D2))
    if 'prop' in o:X['prop'],D['prop']=A(o['prop'][0],float),A(o['prop'][1],float)
    else:X['prop'],D['prop']=J['prop'],np.eye(3)
    for s,q in(('R',-1),('L',1)):
        ft=o.get('foot'+s,(0,0,0,0,0));go('thigh'+s,np.eye(3));pit,yaw=ft[3]*D2,(ft[4] if len(ft)>4 else 0)*D2;Fr=ry(yaw+q*.14)@rx(pit)
        ball_=A([q*.115,.02,.09]) if pit>0 else A([q*.112,.0,-.06]);base=A([ft[0],0,ft[1]])+[0,ft[2],0];an=ball_+Fr@(J['foot'+s]-ball_)+base
        l1=np.linalg.norm(J['shin'+s]-J['thigh'+s]);l2=np.linalg.norm(J['foot'+s]-J['shin'+s]);k=A([q*.2+np.sin(yaw),0,1.]);u1,u2=bend(X['thigh'+s],an,l1,l2,k);n=np.cross(u1,-k);r1,r2=J['shin'+s]-J['thigh'+s],J['foot'+s]-J['shin'+s];n0=np.cross(r1,A([0,0,-1.]))
        D['thigh'+s]=aim(r1,n0,u1,n);X['shin'+s]=X['thigh'+s]+D['thigh'+s]@r1;D['shin'+s]=aim(r2,n0,u2,n);X['foot'+s]=X['shin'+s]+D['shin'+s]@r2;D['foot'+s]=Fr;X['toe'+s]=X['foot'+s]+Fr@(J['toe'+s]-J['foot'+s]);D['toe'+s]=Fr@rx(-max(0,pit)*.75)
        a=o.get('arm'+s,{});go('clav'+s,eul(A([0,-q*a.get('reach',0),q*a.get('shrug',0)])*D2));X['uarm'+s]=X['clav'+s]+D['clav'+s]@(J['uarm'+s]-J['clav'+s]);d=ARM*[q,1,1];n0=np.cross(d,Z);S=X['uarm'+s]
        if 'to' in a:
            t=X['prop']+D['prop']@A(a['to']) if a.get('on') else(X['chest']+D['chest']@(A(a['to'])-J['chest']) if a.get('body') else A(a['to'],float));pole=A(a.get('pole',[q*.6,-.6,-.6]),float)
            if 'grip' in a:                                       # the fist closes round a handle: wrist sits a hand's length back
                g=D['prop']@A(a['grip']);w=t.copy()
                for _ in range(6):u1,u2=bend(S,w,.29,.265,pole);f=unit(u2-g*(u2@g));w=t-f*.082-0*g
            else:w=t
            u1,u2=bend(S,w,.29,.265,pole);n=np.cross(u1,-pole)
        else:                                                       # swing: angles from hanging straight down, seen from the chest
            sw,ou,el_=a.get('swing',0)*D2,a.get('out',9)*D2,a.get('elbow',14)*D2;R=D['chest'];u1=R@(rx(-sw)@A([q*np.sin(ou),-np.cos(ou),0]));n=np.cross(u1,R@rx(-sw)@A([-q*a.get('in',.12),0,1.]));m=unit(n);u2=u1*np.cos(el_)+np.cross(m,u1)*np.sin(el_)
        D['uarm'+s]=aim(d,n0,u1,n);X['farm'+s]=S+u1*.29;D['farm'+s]=aim(d,n0,u2,n);X['hand'+s]=X['farm'+s]+u2*.265
        if 'grip' in a:f=unit(u2-g*(u2@g));D['hand'+s]=aim(Z,d,g,f)
        elif 'palm' in a:D['hand'+s]=aim(d,A([ARM[1]*q,-ARM[0],0]),a['dir'],a['palm'])
        else:D['hand'+s]=D['farm'+s]@eul(A([0,0,q*a.get('wrist',0)])*D2)
        X['fing'+s]=X['hand'+s]+D['hand'+s]@(J['fing'+s]-J['hand'+s]);D['fing'+s]=D['hand'+s]@rz(-q*a.get('curl',0)*D2)
    return D,X
def ease(t):return t*t*(3-2*t)
def keys(K,t):                                                      # glide between hand-made key poses
    for i in range(len(K)-1):
        if t<=K[i+1][0]:break
    (a,p,*_),(b,q,*f)=K[i],K[i+1];u=np.clip((t-a)/(b-a),0,1);u=(f[0] if f else ease)(u)
    def mixv(x,y):
        if isinstance(x,dict):return{k:mixv(x.get(k,y.get(k)),y.get(k,x.get(k))) for k in{**x,**y}}
        if isinstance(x,(bool,str)):return x
        if isinstance(x,Matrix):return x
        return A(x,float)+(A(y,float)-A(x,float))*u
    return mixv(p,q)
S_=lambda t,k=1,p=0:np.sin(2*np.pi*(t*k+p))
def turnTo(h,b):h=unit(h);b=unit(A(b)-h*(A(b)@h));return np.stack([np.cross(h,-b),h,-b],1)       # axe: handle along h, blade towards b
def idle(t):
    b=S_(t,2);w=S_(t);return dict(hips=[.012*w,-.012-.002*b,0],hipsR=[0,3*w,1.2*w],spine=[1-.8*b,-1*w,-.8*w],chest=[-1-1.4*b,-2*w,-.6*w],neck=[2,0,0],head=[-1+b*.6,2*w,0],footR=(-.035,-.02,0,0,-6),footL=(.035,.03,0,0,4),armR=dict(swing=2+1.5*w,out=15+b,elbow=20,shrug=.8*b),armL=dict(swing=-1-1.5*w,out=15+b,elbow=20,shrug=.8*b))
def talk(t):
    o=idle(t);w=S_(t,2);v=S_(t,3,.2);o['armR']=dict(to=[-.25+.05*w,1.17+.05*v,.33+.04*S_(t)],body=1,pole=[-.6,-.8,-.2],dir=[-.15,.35+.2*w,.9],palm=[.45,.85,-.2],curl=-22);o['armL']=dict(swing=20+6*v,out=17,elbow=58+8*w,**{'in':.35});o['head']=[-2+3*v,5*S_(t),3*w];o['chest']=[-2,4*w,0];return o
def hungry(t):
    a=2*np.pi*t*2;o=idle(t);o.update(hips=[.01*S_(t),-.02,0],spine=[5,0,0],chest=[7,0,0],neck=[8,0,0],head=[6+3*S_(t),5*S_(t,1,.2),4*S_(t)],lids=9);o['armR']=dict(to=[-.095+.04*np.cos(a),1.055+.035*np.sin(a),.165],body=1,pole=[-.8,-.5,-.1],dir=[.93,.12,.1],palm=[0,0,-1],curl=-28);o['armL']=dict(swing=6,out=11,elbow=16);return o
def leg(p,st,half,up,strike,off):
    p%=1
    if p<st:u=p/st;z=half*(1-2*u);pit=-strike*(1-smooth(0,.16,u))+off*smooth(.62,1,u)**1.4;return z,0,pit
    u=(p-st)/(1-st);z=-half+2*half*(u-np.sin(2*np.pi*u)*.09);return z,up*np.sin(np.pi*min(1,u*1.05))**1.3,off*(1-smooth(0,.55,u))-strike*smooth(.55,1,u)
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
CLIPS={'idle':(idle,4.,24,1),'talk':(talk,4.,36,1),'hungry':(hungry,3.2,32,1),'walk':(walk,1.,24,1),'carry':(lambda t:walk(t,True),1.,24,1),'run':(run,.7,20,1),'chop':(chop,1.05,28,1),'lift':(lift,1.7,30,0),'cheer':(cheer,2.6,40,0)}

# ---------- write the animations, into Blender and into the game file ----------
def quat(R):q=Matrix(R.tolist()).to_quaternion();return A([q.x,q.y,q.z,q.w])
rest={b:rig.data.bones[b].matrix_local.to_3x3() for b in BONES};scene=bpy.context.scene;scene.render.fps=30;rig.animation_data_create();OUT={}
for pb in rig.pose.bones:pb.rotation_mode='QUATERNION'
MC=A(C3);order=[b for b in BONES]
def bake(name,f,dur,n,loop):
    act=bpy.data.actions.new(name);act.use_fake_user=True;rig.animation_data.action=act;Q=np.zeros((n+1,len(BONES),4));Pp=np.zeros((n+1,2,3));low=9
    for i in range(n+1):
        t=i/n;D,X=pose(f(t%1 if loop else t));fr=1+i*dur*30/n
        for j,b in enumerate(BONES):
            L=D[PAR[b]].T@D[b] if PAR[b] else D[b];q=quat(L);Q[i,j]=q if i==0 or q@Q[i-1,j]>=0 else -q
            pb=rig.pose.bones[b];m=(Matrix((MC@D[b]@MC.T).tolist())@rest[b]).to_4x4();m.translation=Vector(B(X[b]));par=pb.parent
            rel=(par.bone.matrix_local.inverted()@pb.bone.matrix_local) if par else pb.bone.matrix_local;pm=MAT[par.name] if par else Matrix();loc=rel.inverted()@pm.inverted()@m;MAT[b]=m
            pb.rotation_quaternion=loc.to_quaternion();pb.keyframe_insert('rotation_quaternion',frame=fr)
            if not par:pb.location=loc.translation;pb.keyframe_insert('location',frame=fr)
        Pp[i,0]=X['hips'];Pp[i,1]=X['prop'];low=min(low,X['footR'][1],X['footL'][1])
    OUT[name]=dict(d=dur,n=n+1,l=loop,Q=Q,P=Pp);print(name,n+1,'frames, lowest ankle %.3f'%low)
MAT={}
for k,(f,d,n,l) in CLIPS.items():bake(k,f,d,n,l)
rig.animation_data.action=bpy.data.actions['idle'];scene.frame_end=120
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(HERE,'josiah.blend'),compress=True)
for x in('josiah.blend1',):
    if os.path.exists(os.path.join(HERE,x)):os.remove(os.path.join(HERE,x))
b64=lambda a:base64.b64encode(np.ascontiguousarray(a).tobytes()).decode()
V=np.concatenate([p['V'] for p in PARTS]);N=np.concatenate([p['N'] for p in PARTS]);K=np.concatenate([p['K'] for p in PARTS]);W=np.concatenate([p['W'] for p in PARTS]);T=np.concatenate([p['T']+o for p,o in zip(PARTS,off)])
ix=np.argsort(-W,1)[:,:4];w=np.round(np.take_along_axis(W,ix,1)*255).astype(int);w[:,0]+=255-w.sum(1)
data=dict(bones=[[b,BONES.index(PAR[b]) if PAR[b] else -1,*np.round(J[b],4).tolist()] for b in BONES],v=b64(np.round(V*16000).astype('<i2')),n=b64(np.round(N*127).astype('i1')),c=b64(np.round(np.clip(K,0,1)*255).astype('u1')),si=b64(ix.astype('u1')),sw=b64(w.astype('u1')),t=b64(T.astype('<u2')),clips={k:dict(d=o['d'],n=o['n'],l=o['l'],q=b64(np.round(o['Q']*32000).astype('<i2')),p=b64(np.round(o['P']*8000).astype('<i2'))) for k,o in OUT.items()})
open(os.path.join(HERE,'..','josiah.js'),'w').write('// Josiah: body, skeleton and movements. Made in Blender by art/josiah.py, do not edit by hand.\nwindow.JOSIAH='+json.dumps(data,separators=(',',':'))+';\n');print('total',len(V),'points',len(T),'triangles')
