# Shared toolkit for the people of First Fire: sculpting, skeleton, posing, and writing files with Blender.
# josiah.py, iola.py and you.py use it. Directions: x = their left, y = up, z = forwards. 1 = one metre.
import bpy, numpy as np, json, base64, os, sys
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree
from skimage.measure import marching_cubes
HERE=os.path.dirname(os.path.abspath(__file__)); A=np.array
rgb=lambda h:A([int(h[i:i+2],16)/255 for i in(1,3,5)])
Z=A([0,0,1.])
smooth=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
unit=lambda v:A(v,float)/max(1e-9,np.linalg.norm(v))

class HS:v=1.16      # how much larger the head is drawn
# ---------- skeleton ----------
ARM=unit([.60,-.80,0]);J={};PAR={};END={};BONES=[];LEN={}
def skeleton(shoulder=.2,hip=.1,upper=.29,fore=.265,foot=.112,knee=.108,eye=(1.6185,.0745),big=1.16):
    LEN.update(upper=upper,fore=fore);J.update({'hips':[0,.93,0],'spine':[0,1.06,0],'chest':[0,1.22,-.01],'neck':[0,1.425,-.015],'head':[0,1.50,0],'lids':[0,1.52+(eye[0]-1.52)*big,eye[1]*big]})
    PAR.update({'hips':None,'spine':'hips','chest':'spine','neck':'chest','head':'neck','lids':'head'})
    for s,q in(('R',-1),('L',1)):
        d=ARM*[q,1,1];sh=A([q*shoulder,1.36,-.01])
        J.update({'clav'+s:[q*.04,1.385,-.005],'uarm'+s:sh,'farm'+s:sh+d*upper,'hand'+s:sh+d*(upper+fore),'fing'+s:sh+d*(upper+fore+.09),'thigh'+s:[q*hip,.9,0],'shin'+s:[q*knee,.49,.012],'foot'+s:[q*foot,.085,-.015],'toe'+s:[q*(foot+.006),.028,.085]})
        PAR.update({'clav'+s:'chest','uarm'+s:'clav'+s,'farm'+s:'uarm'+s,'hand'+s:'farm'+s,'fing'+s:'hand'+s,'thigh'+s:'hips','shin'+s:'thigh'+s,'foot'+s:'shin'+s,'toe'+s:'foot'+s})
    J['prop']=[0,0,0];PAR['prop']=None
    for k in J:J[k]=A(J[k],float)
    BONES.extend(J)
    END.update({'hips':J['spine'],'spine':J['chest'],'chest':J['neck'],'neck':J['head'],'head':A([0,1.76,0]),'lids':J['lids']+[0,0,.05],'prop':A([0,.2,0])})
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
def fingers(d,P,wr,n):                              # a relaxed hand, palm towards the body, that can close round a handle
    pal=add(cap(P,wr+ARM*.03+Z*.018,wr+ARM*.085+Z*.026,.021,.021),cap(P,wr+ARM*.03-Z*.016,wr+ARM*.08-Z*.024,.021,.019),.03);d=add(d,pal,.025)
    for i in range(4):
        z=.032-.0205*i;l=[.92,1,.95,.78][i];k=wr+ARM*(.093-.004*abs(i-1))+Z*z;a=k+(ARM*.034+n*.012)*l;b=a+(ARM*.012+n*.027)*l;c=b+(-ARM*.012+n*.018)*l
        f=np.minimum(cap(P,k,a,.0125,.0115),np.minimum(cap(P,a,b,.0115,.0105),cap(P,b,c,.0105,.009)));d=add(d,f,.009)
    t0=wr+ARM*.032+Z*.034;t1=t0+ARM*.03+Z*.024+n*.014;t2=t1+ARM*.03+Z*.0+n*.014;return add(d,np.minimum(cap(P,t0,t1,.0165,.0135),cap(P,t1,t2,.0135,.0105)),.014)
def foot(P):
    an=A([.112,.085,-.015]);d=cap(P,[.11,.3,-.004],an+[0,.01,0],.05,.036);d=add(d,ell(P,[.1105,.3,-.022],[.040,.08,.040]),.03);d=add(d,ell(P,an+[0,-.045,-.03],[.034,.038,.042]),.03)
    d=add(d,cap(P,an+[.0,-.025,.02],[.117,.03,.1],.038,.029),.03);d=add(d,ell(P,[.12,.024,.11],[.047,.021,.04]),.02)
    for i in range(5):d=add(d,ell(P,[.088+.0165*i,.017,.158-.0065*i-.002*i*i],[.0125-.0014*i,.013,.02-.002*i]),.008)
    return cut(d,P[...,1]-.004,.01)
C0=A([0,1.52,0])
big=lambda P:(P-C0)/HS.v+C0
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
def ball(c,r,col,rows=8,cols=12,a0=0,a1=np.pi,axis=2):
    a=np.linspace(a0,a1,rows);b=np.linspace(0,2*np.pi,cols,endpoint=False);D=[]
    for i in a:
        for j in b:D.append([np.sin(i)*np.cos(j),np.sin(i)*np.sin(j),np.cos(i)])
    D=A(D);T=[]
    for i in range(rows-1):
        for j in range(cols):p,q=i*cols+j,i*cols+(j+1)%cols;T+=[[p,p+cols,q],[q,p+cols,q+cols]]
    return A(c)+D*r,D,A(T),np.tile(rgb(col),(len(D),1)),D
BROW=lambda P,q:np.minimum(cap(big(P),[q*.0155,1.6475,.1005],[q*.037,1.6575,.0965],.0056,.0060),cap(big(P),[q*.037,1.6575,.0965],[q*.058,1.648,.078],.0060,.0036))*HS.v
def eyes(iris,lash,lid,brow,at=(.034,1.6185,.0745),size=.0205,browf=None):
    for q in(-1,1):
        c=C0+(A([q*at[0],at[1],at[2]])-C0)*HS.v;V,N,T,K,D=ball(c,size,'#c9c1b4',12,16);ang=np.arccos(np.clip(D@unit([-q*.03,.03,1]),-1,1));V=c+np.stack([D[:,0],D[:,1],D[:,2]],1)*size;K[ang<.56]=rgb(iris);K[ang<.27]=rgb('#080505');PARTS.append(dict(name='eye',V=V,N=N,T=T,K=K,bone='head'))
        V,N,T,K,D=ball(c+[.0050,.0060,.0178],.0024,'#ffffff',5,6);PARTS.append(dict(name='glint',V=V,N=N,T=T,K=K,bone='head'))
        # upper lid: a slice of a slightly larger ball
        rows,cols=8,12;L=[]
        for i in range(rows):
            e=.36+i/(rows-1)*2.5
            for j in range(cols):s=-1.35+2.7*j/(cols-1);L.append([np.sin(s),np.cos(s)*np.sin(e),np.cos(s)*np.cos(e)])
        L=A(L);T=[]
        for i in range(rows-1):
            for j in range(cols-1):p=i*cols+j;T+=[[p,p+1,p+cols],[p+1,p+cols+1,p+cols]]
        K=np.tile(rgb(lid),(len(L),1));K[:cols]=rgb(lash);PARTS.append(dict(name='lid',V=c+L*(size+.0017),N=L,T=A(T),K=K,bone='lids'))
        f=lambda P,q=q:(browf or BROW)(P,q)
        V,T=sculpt(f,[min(q*.085,q*.005),1.64,.06],[max(q*.085,q*.005),1.71,.14],.003);V,T=thin('brow',V,T,260);PARTS.append(dict(name='brow',V=V,N=normals(f,V),T=T,K=np.tile(rgb(brow),(len(V),1)),bone='head'))

def shade(sees=None):                                # sees(p): which parts can throw a shadow on p (clothes that are not worn together must not)
    # soft shadows in the folds, painted into the colours ----------
    global off,DIR
    allV=np.concatenate([p['V'] for p in PARTS]);off=np.cumsum([0]+[len(p['V']) for p in PARTS]);allT=np.concatenate([p['T']+o for p,o in zip(PARTS,off)]);tree=BVHTree.FromPolygons([Vector(v) for v in allV],allT.tolist())
    rs=np.random.RandomState(4);DIR=rs.normal(size=(56,3));DIR/=np.linalg.norm(DIR,axis=1,keepdims=True)
    trees={}
    for p in PARTS:
        if p['name'] in('eye','glint'):continue
        if sees:
            who=[i for i,q in enumerate(PARTS) if sees(p,q)];key=tuple(who)
            if key not in trees:o=np.cumsum([0]+[len(PARTS[i]['V']) for i in who]);trees[key]=BVHTree.FromPolygons([Vector(v) for i in who for v in PARTS[i]['V']],np.concatenate([PARTS[i]['T']+a for i,a in zip(who,o)]).tolist())
            tree=trees[key]
        for i,(v,n) in enumerate(zip(p['V'],p['N'])):
            D=DIR*np.sign(DIR@n)[:,None];w=D@n;o=Vector(v+n*.004);hit=A([1-h/.22 if (h:=tree.ray_cast(o,Vector(d),.22)[3]) else 0 for d in D]);p['K'][i]*=1-.62*(w*hit).sum()/w.sum()

# ---------- skeleton in Blender, and which bone moves which skin ----------
def build(name,ALLOW,STIFF,hook=None):
    global rig
    ad=bpy.data.armatures.new(name);rig=bpy.data.objects.new(name,ad);bpy.context.collection.objects.link(rig);bpy.context.view_layer.objects.active=rig;bpy.ops.object.mode_set(mode='EDIT')
    for b in BONES:e=ad.edit_bones.new(b);e.head=B(J[b]);e.tail=B(END[b]);e.roll=0
    for b in BONES:
        if PAR[b]:ad.edit_bones[b].parent=ad.edit_bones[PAR[b]]
    for b in('lids','prop'):ad.edit_bones[b].use_deform=False
    bpy.ops.object.mode_set(mode='OBJECT')
    def link(p):
        me=bpy.data.meshes.new(p['name']);me.from_pydata(B(p['V']).tolist(),[],p['T'].tolist());at=me.color_attributes.new('Col','FLOAT_COLOR','POINT');k=np.clip(p['K']*p.get('tint',1),0,1);lin=np.where(k<.04045,k/12.92,((k+.055)/1.055)**2.4)
        at.data.foreach_set('color',np.concatenate([lin,np.ones((len(lin),1))],1).ravel());me.shade_smooth();o=bpy.data.objects.new(p['name'],me);bpy.context.collection.objects.link(o);p['o']=o
        m=bpy.data.materials.get('paint')
        if not m:
            m=bpy.data.materials.new('paint');m.use_nodes=True;nt=m.node_tree;c=nt.nodes.new('ShaderNodeVertexColor');c.layer_name='Col';nt.links.new(c.outputs[0],nt.nodes['Principled BSDF'].inputs['Base Color']);nt.nodes['Principled BSDF'].inputs['Roughness'].default_value=.75
        me.materials.append(m);return o
    auto=[]
    for p in PARTS:
        link(p);W=p['W']=np.zeros((len(p['V']),len(BONES)));I=BONES.index;y=p['V'][:,1];n=p['name']
        if p.get('bone'):W[:,I(p['bone'])]=1
        elif n in STIFF:STIFF[n](W,I,p['V'],y)
        else:auto.append(p)
    for o in bpy.context.selected_objects:o.select_set(False)
    for p in auto:p['o'].select_set(True)
    rig.select_set(True);bpy.context.view_layer.objects.active=rig;bpy.ops.object.parent_set(type='ARMATURE_AUTO')   # Blender's automatic weights
    for p in auto:
        o,W=p['o'],p['W'];names=[g.name for g in o.vertex_groups]
        for v in o.data.vertices:
            for g in v.groups:
                if names[g.group] in ALLOW[p['name']]:W[v.index,BONES.index(names[g.group])]=g.weight
        bad=np.where(W.sum(1)<.01)[0];print(p['name'],'weights missing',len(bad),'of',len(W))
        for i in bad:
            best=min(ALLOW[p['name']],key=lambda b:cap(p['V'][i][None],J[b],END[b],0,0)[0]);W[i,BONES.index(best)]=1
        if hook:hook(p,W)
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

    return rig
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
        ball_=A([J['foot'+s][0]+q*.003,.02,.09]) if pit>0 else A([J['foot'+s][0],.0,-.06]);base=A([ft[0],0,ft[1]])+[0,ft[2],0];an=ball_+Fr@(J['foot'+s]-ball_)+base
        l1=np.linalg.norm(J['shin'+s]-J['thigh'+s]);l2=np.linalg.norm(J['foot'+s]-J['shin'+s]);kn=o.get('knee',[.2,0,1.]);k=A([q*kn[0]+np.sin(yaw),kn[1],kn[2]]);u1,u2=bend(X['thigh'+s],an,l1,l2,k);n=np.cross(u1,-k);r1,r2=J['shin'+s]-J['thigh'+s],J['foot'+s]-J['shin'+s];n0=np.cross(r1,A([0,0,-1.]))
        D['thigh'+s]=aim(r1,n0,u1,n);X['shin'+s]=X['thigh'+s]+D['thigh'+s]@r1;D['shin'+s]=aim(r2,n0,u2,n);X['foot'+s]=X['shin'+s]+D['shin'+s]@r2;D['foot'+s]=Fr;X['toe'+s]=X['foot'+s]+Fr@(J['toe'+s]-J['foot'+s]);D['toe'+s]=Fr@rx(-max(0,pit)*.75)
        a=o.get('arm'+s,{});go('clav'+s,eul(A([0,-q*a.get('reach',0),q*a.get('shrug',0)])*D2));X['uarm'+s]=X['clav'+s]+D['clav'+s]@(J['uarm'+s]-J['clav'+s]);d=ARM*[q,1,1];n0=np.cross(d,Z);S=X['uarm'+s]
        if 'to' in a:
            t=X['prop']+D['prop']@A(a['to']) if a.get('on') else(X['chest']+D['chest']@(A(a['to'])-J['chest']) if a.get('body') else A(a['to'],float));pole=A(a.get('pole',[q*.6,-.6,-.6]),float)
            if 'grip' in a:                                       # the fist closes round a handle: wrist sits a hand's length back
                g=D['prop']@A(a['grip']);w=t.copy()
                for _ in range(6):u1,u2=bend(S,w,LEN['upper'],LEN['fore'],pole);f=unit(u2-g*(u2@g));w=t-f*.082-0*g
            else:w=t
            u1,u2=bend(S,w,LEN['upper'],LEN['fore'],pole);n=np.cross(u1,-pole)
        else:                                                       # swing: angles from hanging straight down, seen from the chest
            sw,ou,el_=a.get('swing',0)*D2,a.get('out',9)*D2,a.get('elbow',14)*D2;R=D['chest'];u1=R@(rx(-sw)@A([q*np.sin(ou),-np.cos(ou),0]));n=np.cross(u1,R@rx(-sw)@A([-q*a.get('in',.12),0,1.]));m=unit(n);u2=u1*np.cos(el_)+np.cross(m,u1)*np.sin(el_)
        D['uarm'+s]=aim(d,n0,u1,n);X['farm'+s]=S+u1*LEN['upper'];D['farm'+s]=aim(d,n0,u2,n);X['hand'+s]=X['farm'+s]+u2*LEN['fore']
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
def leg(p,st,half,up,strike,off):
    p%=1
    if p<st:u=p/st;z=half*(1-2*u);pit=-strike*(1-smooth(0,.16,u))+off*smooth(.62,1,u)**1.4;return z,0,pit
    u=(p-st)/(1-st);z=-half+2*half*(u-np.sin(2*np.pi*u)*.09);return z,up*np.sin(np.pi*min(1,u*1.05))**1.3,off*(1-smooth(0,.55,u))-strike*smooth(.55,1,u)
# ---------- write the animations, into Blender and into the game file ----------
def quat(R):q=Matrix(R.tolist()).to_quaternion();return A([q.x,q.y,q.z,q.w])
MC=A(C3);MAT={}
def bake(rig,rest,OUT,name,f,dur,n,loop):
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
def statue(o,n=2300,grow=.013):
    # the person as a stone figure: Blender's Remesh melts everything into one skin, which is then grown a little and simplified
    D,X=pose(o);sets=[p for p in PARTS if p['name'] not in('eye','glint')];V=np.concatenate([p['V'] for p in sets]);W=np.concatenate([p['W'] for p in sets]);of=np.cumsum([0]+[len(p['V']) for p in sets]);T=np.concatenate([p['T']+i for p,i in zip(sets,of)])
    Y=sum(W[:,[j]]*((V-J[b])@D[b].T+X[b]) for j,b in enumerate(BONES));me=bpy.data.meshes.new('stone');me.from_pydata(B(Y).tolist(),[],T.tolist());ob=bpy.data.objects.new('stone',me);bpy.context.collection.objects.link(ob)
    m=ob.modifiers.new('a','REMESH');m.mode='VOXEL';m.voxel_size=.014;m=ob.modifiers.new('b','DISPLACE');m.strength=grow;m.mid_level=0;m=ob.modifiers.new('c','SMOOTH');m.iterations=4;m.factor=.5
    e=bpy.data.meshes.new_from_object(ob.evaluated_get(bpy.context.evaluated_depsgraph_get()));ob.modifiers.clear();ob.data=e;m=ob.modifiers.new('d','DECIMATE');e.calc_loop_triangles();m.ratio=n/len(e.loop_triangles)
    e=bpy.data.meshes.new_from_object(ob.evaluated_get(bpy.context.evaluated_depsgraph_get()));e.calc_loop_triangles();S=A([v.co for v in e.vertices]);Nn=A([v.normal for v in e.vertices]);S=np.stack([S[:,0],S[:,2],-S[:,1]],1);Nn=np.stack([Nn[:,0],Nn[:,2],-Nn[:,1]],1);Q=A([t.vertices for t in e.loop_triangles]);bpy.data.objects.remove(ob)
    from scipy.spatial import cKDTree
    kind=A([0 if b[:-1] in('thigh','shin','foot','toe') else 2 if b in('head','neck','lids') else 1 for b in BONES]);near=kind[np.argmax(W,1)][cKDTree(Y).query(S)[1]];part_=np.sort(near[Q],1)[:,1]       # 0 legs, 1 body and arms, 2 head
    tr=BVHTree.FromPolygons([Vector(v) for v in S],Q.tolist());K=[]
    for v,nn in zip(S,Nn):
        Di=DIR*np.sign(DIR@nn)[:,None];w=Di@nn;h=A([1-x/.25 if (x:=tr.ray_cast(Vector(v+nn*.006),Vector(d),.25)[3]) else 0 for d in Di]);K.append((1-.6*(w*h).sum()/w.sum())*(1+.07*np.sin(v[0]*41+v[1]*23)*np.sin(v[1]*37+v[2]*29)))
    print('stone',len(S),'points',len(Q),'triangles',np.bincount(part_));c=np.clip(rgb('#968e87')*A(K)[:,None],0,1);Q=Q[np.argsort(part_,kind='stable')]
    return dict(v=b64(np.round(S*16000).astype('<i2')),n=b64(np.round(Nn*127).astype('i1')),c=b64(np.round(c*255).astype('u1')),t=b64(Q.astype('<u2')),parts=np.bincount(part_,minlength=3).tolist())
b64=lambda a:base64.b64encode(np.ascontiguousarray(a).tobytes()).decode()
def finish(file,CLIPS,stone=None,extra=None):
    OUT={}
    rest={b:rig.data.bones[b].matrix_local.to_3x3() for b in BONES};scene=bpy.context.scene;scene.render.fps=30;rig.animation_data_create()
    for pb in rig.pose.bones:pb.rotation_mode='QUATERNION'
    for k,(f,d,n,l) in CLIPS.items():bake(rig,rest,OUT,k,f,d,n,l)
    rig.animation_data.action=bpy.data.actions['idle'];scene.frame_end=120
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(HERE,file+'.blend'),compress=True)
    for x in(file+'.blend1',):
        if os.path.exists(os.path.join(HERE,x)):os.remove(os.path.join(HERE,x))
    V=np.concatenate([p['V'] for p in PARTS]);N=np.concatenate([p['N'] for p in PARTS]);K=np.concatenate([p['K'] for p in PARTS]);W=np.concatenate([p['W'] for p in PARTS]);T=np.concatenate([p['T']+o for p,o in zip(PARTS,off)])
    ix=np.argsort(-W,1)[:,:4];w=np.round(np.take_along_axis(W,ix,1)*255).astype(int);w[:,0]+=255-w.sum(1)
    more=dict(stone=statue(stone)) if stone else {};more.update(extra or {})
    data=dict(**more,bones=[[b,BONES.index(PAR[b]) if PAR[b] else -1,*np.round(J[b],4).tolist()] for b in BONES],v=b64(np.round(V*16000).astype('<i2')),n=b64(np.round(N*127).astype('i1')),c=b64(np.round(np.clip(K,0,1)*255).astype('u1')),si=b64(ix.astype('u1')),sw=b64(w.astype('u1')),t=b64(T.astype('<u2')),clips={k:dict(d=o['d'],n=o['n'],l=o['l'],q=b64(np.round(o['Q']*32000).astype('<i2')),p=b64(np.round(o['P']*8000).astype('<i2'))) for k,o in OUT.items()})
    open(os.path.join(HERE,'..',file+'.js'),'w').write('// '+file.title()+': body, skeleton and movements. Made in Blender by art/'+os.path.basename(sys.argv[0])+', do not edit by hand.\nwindow.'+file.upper()+'='+json.dumps(data,separators=(',',':'))+';\n');print('total',len(V),'points',len(T),'triangles')
