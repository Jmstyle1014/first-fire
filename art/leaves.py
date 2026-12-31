# Leaves for the trees of First Fire. Blender models real leaf shapes, lights them softly from above, and takes one picture of them all.
# The picture (leaves.png) keeps numbers, not colours: red = is there a leaf here, green = how light, blue = how yellow. The game adds the colour.
import bpy, numpy as np, os, sys
from mathutils import Vector
HERE=os.path.dirname(os.path.abspath(__file__));W,H=1024,768
R=np.random.default_rng(7)
bpy.ops.wm.read_factory_settings(use_empty=True);S=bpy.context.scene
def mesh(name,V,F,shade,z=0):
    m=bpy.data.meshes.new(name);m.from_pydata([tuple(v) for v in V],[],F);m.update();a=m.color_attributes.new('c','FLOAT_COLOR','POINT')
    for i,s in enumerate(shade):a.data[i].color=(s[0],s[0],s[1],1)
    for p in m.polygons:p.use_smooth=True
    o=bpy.data.objects.new(name,m);S.collection.objects.link(o);m.materials.append(MAT);return o
MAT=bpy.data.materials.new('leaf');MAT.use_nodes=True;n=MAT.node_tree.nodes;n.clear();L=MAT.node_tree.links
at=n.new('ShaderNodeAttribute');at.attribute_name='c';d=n.new('ShaderNodeBsdfDiffuse');out=n.new('ShaderNodeOutputMaterial');L.new(at.outputs['Color'],d.inputs['Color']);L.new(d.outputs[0],out.inputs[0])
# one leaf: a strip along its length, with an outline width(t), a fold along the middle and ribs drawn as light and dark
def leaf(base,ang,length,width,z,tilt=0,curl=.12,ribs=7,bright=.62,yellow=.2,n=26,roll=0,vein=1.,sweep=0):
    ca,sa=np.cos(ang),np.sin(ang);V=[];C=[];F=[];cols=9;half=(cols-1)/2
    for i in range(n+1):
        t=i/n;w=width(t)*length
        for j in range(cols):
            q=(j-half)/half;x=t*length+sweep*abs(q)*w;y=q*w;h=abs(q)*w*.42+roll*q*w-curl*length*t*t+tilt*x
            V.append((base[0]+x*ca-y*sa,base[1]+x*sa+y*ca,z+h))
            mid=max(0,1-abs(q)*w/(length*.016));rib=(np.sin((t*1.0-abs(q)*.12)*ribs*2*np.pi)**8)*.5*(abs(q)>.08)*vein
            s=bright*(1+.10*(1-t))+.22*mid+.09*rib-.05*(1-abs(q))+R.uniform(-.012,.012);C.append((np.clip(s,0,1),np.clip(yellow+.25*mid+.12*t,0,1)))
    for i in range(n):
        for j in range(cols-1):a=i*cols+j;F.append((a,a+1,a+cols+1,a+cols))
    return mesh('leaf',V,F,C)
def stick(a,b,w,z0,z1,bright=.5,yellow=.55):
    a,b=np.array(a,float),np.array(b,float);d=(b-a)/np.linalg.norm(b-a);s=np.array([-d[1],d[0]])*w
    mesh('stick',[(*(a-s),z0),(*(a),z0+w),(*(a+s),z0),(*(b-s*.4),z1),(*(b),z1+w*.4),(*(b+s*.4),z1)],[(0,1,4,3),(1,2,5,4)],[(bright,yellow)]*6)
# --- the shapes. Units: 1 = 256 pixels
oval=lambda k:(lambda t:k*np.sin(np.pi*min(1,t*.94+.03)**.85)**.8*(1-.15*t))
def lobed(t):                                          # breadfruit: deep fingers cut into a broad leaf
    env=.40*np.sin(np.pi*(t*.93+.045)**1.1)**.6;c=(t*4.3+.1)%1;f=.26+.74*np.clip(np.sin(np.pi*c**.8)*1.5,0,1)**.9;return env*(f if t<.86 else .8*(1-t)/.14+.12)
def feather(x0,y0,length):                               # a palm leaf seen from above: a spine with long thin leaflets
    n=54
    for q in(-1,1):
        for i in range(n):
            t=.045+.94*(i+.25*(q>0))/n;L_=length*.215*np.sin(np.pi*(.17+.76*t))*R.uniform(.9,1.06);a=q*(1.02-.42*t+R.uniform(-.06,.06))
            leaf((x0+length*t,y0),a,L_,lambda u:.047*np.sin(np.pi*(u*.9+.1))**.5*(1-.35*u),.05+.02*(i%3)-.0005*i,curl=.10,ribs=0,bright=R.uniform(.50,.72),yellow=.12+.25*t+R.uniform(-.05,.1),n=7,vein=0)
    stick((x0,y0),(x0+length*.985,y0),.022,.1,.07,.78,.75)
def spray(cx,cy,kind):                                    # leaves fanning out from the end of a twig
    if kind=='bread':
        stick((cx-.60,cy),(cx-.1,cy),.018,.02,.10)
        for k,(a,l,d) in enumerate([(2.35,.62,0),(-2.35,.62,0),(1.45,.80,.05),(-1.45,.80,.05),(.72,.98,.1),(-.72,.98,.1),(.0,1.02,.13)]):leaf((cx-.18+d*.4,cy),a+R.uniform(-.08,.08),l*.79,lobed,.05+.10*k,curl=.05,sweep=.55,ribs=4.3,bright=.50+.035*k+R.uniform(-.02,.02),yellow=.12+.05*k,n=60)
    if kind=='broad':
        stick((cx-.62,cy),(cx+.05,cy),.016,.02,.12)
        A_=[(-.42,1.1,.52),(-.36,-1.15,.52),(-.22,1.35,.58),(-.18,-1.3,.58),(-.02,.95,.60),(0,-1.,.60),(.05,.45,.60),(.05,-.5,.60),(.06,0,.60),(-.1,1.9,.45),(-.08,-1.95,.45),(-.3,.55,.5),(-.3,-.6,.5)]
        for k,(x,a,l) in enumerate(A_[::-1]):leaf((cx+x,cy),a+R.uniform(-.12,.12),l*R.uniform(.92,1.06),oval(.165),.04+.035*k,curl=.12,ribs=8,bright=.46+.02*k+R.uniform(-.04,.05),yellow=.1+.03*k+R.uniform(-.05,.12))
    if kind=='small':
        stick((cx-.62,cy),(cx+.45,cy),.014,.02,.1)
        for b,(x,a,l) in enumerate([(-.45,0,1.0),(-.35,.85,.62),(-.30,-.85,.62),(-.05,.8,.56),(0,-.8,.56),(-.5,1.45,.5),(-.48,-1.45,.5),(.2,.6,.36),(.2,-.6,.36)]):
            o=np.array([cx+x,cy]);d=np.array([np.cos(a),np.sin(a)]);stick(o,o+d*l,.008,.08,.1)
            m=int(l*15)
            for i in range(m):
                for q in(-1,1):t=(i+.6)/m;leaf(o+d*l*t,a+q*R.uniform(.7,1.05),R.uniform(.17,.215)*(1-.25*t),oval(.24),.08+.05*b/9+R.uniform(0,.12),curl=.15,ribs=0,bright=R.uniform(.42,.68),yellow=R.uniform(.05,.4),n=8,vein=0)
        leaf((cx+.42,cy),0,.2,oval(.24),.2,n=8,vein=0)
feather(.03,2.25,3.8)
cell=4/3
for i,k in enumerate(['bread','broad','small']):spray(cell*(i+.5),.75,k)
# --- soft light from the sky, camera straight above
w=bpy.data.worlds.new('w');S.world=w;w.use_nodes=True;w.node_tree.nodes['Background'].inputs[0].default_value=(1,1,1,1);w.node_tree.nodes['Background'].inputs[1].default_value=.75
s=bpy.data.lights.new('sun','SUN');s.energy=1.1;s.angle=.5;so=bpy.data.objects.new('sun',s);so.rotation_euler=(.75,-.35,0);S.collection.objects.link(so)
c=bpy.data.cameras.new('c');c.type='ORTHO';c.ortho_scale=4;co=bpy.data.objects.new('c',c);co.location=(2,1.5,5);S.collection.objects.link(co);S.camera=co
S.render.engine='CYCLES';S.cycles.samples=48;S.cycles.use_denoising=True;S.cycles.max_bounces=3;S.render.film_transparent=True;S.render.resolution_x=W;S.render.resolution_y=H;S.view_settings.view_transform='Raw';S.render.image_settings.file_format='OPEN_EXR';S.render.image_settings.color_mode='RGBA';tmp=os.path.join(bpy.app.tempdir,'l.exr');S.render.filepath=tmp;bpy.ops.render.render(write_still=True)
im=bpy.data.images.load(tmp);A=np.array(im.pixels[:],np.float32).reshape(H,W,4)          # bottom row first, the way the game reads it
al=A[...,3];g=np.where(al>.02,A[...,1]/np.maximum(al,.02),0);y=np.where(al>.02,A[...,2]/np.maximum(al,.02),0)
y=np.clip(y/np.maximum(g,.05)*.5,0,1);g=np.clip((g-.12)/.78,0,1)
# let the colour run a little past the edges, so that far away no dark rims appear
from scipy.ndimage import distance_transform_edt
ix=distance_transform_edt(al<.6,return_distances=False,return_indices=True);g=g[ix[0],ix[1]];y=y[ix[0],ix[1]]
from PIL import Image
q=lambda a,n:np.round(a*n)/n                                   # fewer steps make a much smaller file
Image.fromarray((np.stack([q(al,15),q(g,40),q(y,12)],-1)[::-1]*255+.5).clip(0,255).astype(np.uint8)).save(HERE+'/leaves.png',optimize=True);print('leaves.png',os.path.getsize(HERE+'/leaves.png'),'light',np.percentile(g[al>.5],[2,50,98]))
if'--keep'in sys.argv:bpy.ops.wm.save_as_mainfile(filepath=HERE+'/leaves.blend',compress=True)
