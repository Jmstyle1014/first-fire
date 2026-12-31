# Leaves and flowers for the bushes and plants of First Fire. Same way of working as leaves.py: Blender models them, lights them, takes one picture.
# plantleaves.png, 4 x 2 units: fern at the top left, ixora flower head at the top right. Below: dasheen, sea grape, ixora leaves, beach vine leaf and flower.
import os
HERE=os.path.dirname(os.path.abspath(__file__));src=open(HERE+'/leaves.py').read()
exec(src[:src.index("feather(.03,2.25")].replace("W,H=1024,768","W,H=1024,512").replace("default_rng(7)","default_rng(19)"))
# a blade drawn around the point where its stalk joins: "edge(a)" is how far it reaches in direction a (0 = towards the tip)
def blade(c,edge,veins,z=.1,bright=.6,yellow=.2,cup=.1,rot=0,ribs=0,n=84,rings=12,vein=.2):
    V=[(*c,z)];C=[(bright+.2*(vein>0),yellow+.3)];F=[]
    for r in range(1,rings+1):
        for i in range(n):
            a=-np.pi+2*np.pi*i/n;d=edge(a)*r/rings;x,y=d*np.cos(a),d*np.sin(a);ca,sa=np.cos(rot),np.sin(rot);k=min(abs(d*np.sin(a-v))+(9 if np.cos(a-v)<.2 else 0) for v in veins) if veins else 9
            on=max(0,1-k/.014)*(1-.6*r/rings);s=bright+vein*on-.10*np.exp(-(k/.03)**2)*(on<=0)+.05*np.sin(d*ribs)+.04*r/rings+R.uniform(-.01,.01)
            V.append((c[0]+x*ca-y*sa,c[1]+x*sa+y*ca,z+cup*(k if k<1 else .1)-.12*d*d));C.append((np.clip(s,0,1),np.clip(yellow+.3*on+.1*r/rings,0,1)))
    for i in range(n):
        F.append((0,1+i,1+(i+1)%n))
        for r in range(rings-1):a=1+r*n+i;b=1+r*n+(i+1)%n;F.append((a,a+n,b+n,b))
    mesh('blade',V,F,C)
g=lambda x,s:np.exp(-(x/s)**2)
wrap=lambda a:(a+np.pi)%(2*np.pi)-np.pi
# --- fern: a spine, and leaflets with small teeth, longest a third of the way up
def fern(x0,y0,length):
    n=30
    for q in(-1,1):
        for i in range(n):
            t=.05+.93*i/n;L_=.44*np.sin(np.pi*min(1,.18+.82*t)**.72)**.9*R.uniform(.94,1.04)+.02;a=q*(1.32-.45*t+R.uniform(-.04,.04))
            leaf((x0+length*t,y0),a,L_,lambda u:(.105*(1-u)**.55+.004)*(.62+.38*abs(np.sin(u*8.5*np.pi)))*(u<.99),.05+.012*(i%2)+.0006*i,curl=.08,ribs=0,bright=R.uniform(.50,.68),yellow=.10+.28*t+R.uniform(-.04,.08),n=34,vein=0)
    stick((x0,y0),(x0+length*.985,y0),.013,.1,.07,.6,.6)
fern(.03,1.5,2.58)
# --- ixora: a dome of small flowers with four petals each
for r,m in((.40,24),(.33,19),(.25,15),(.17,10),(.08,5),(0,1)):
    for i in range(m):
        a=i*2*np.pi/m+r*9;x,y=3.34+r*np.cos(a),1.5+r*np.sin(a);b=R.uniform(.48,.74);w=R.uniform(0,1.5);z=.1+.35*(.42-r)+R.uniform(0,.03)
        for k in range(4):leaf((x,y),w+k*np.pi/2,R.uniform(.068,.082),lambda u:.30*np.sin(np.pi*(u*.86+.10))**.7,z,curl=-1.2,ribs=0,bright=b,yellow=R.uniform(.05,.25),n=7,vein=0)
        blade((x,y),lambda a:.011,[],z+.02,.92,.7,n=8,rings=2,vein=0)
# --- dasheen: a heart as long as your arm, the stalk joins inside the leaf
heart=lambda a:np.interp(abs(a),[0,.12,.3,.6,1.,1.57,2.1,2.55,2.85,3.02,3.15],[.555,.50,.45,.415,.40,.385,.39,.41,.37,.25,.13])
blade((.43,.5),heart,[0,.5,-.5,1.0,-1.0,1.6,-1.6,2.5,-2.5],bright=.54,yellow=.12,cup=.45,n=120)
# --- sea grape: stiff round leaves along a twig, with pale veins
stick((1.03,.5),(1.62,.5),.014,.02,.1,.6,.9)
for k,(x,a,s) in enumerate([(1.14,1.65,.19),(1.20,-1.6,.19),(1.36,1.35,.21),(1.42,-1.35,.21),(1.60,.85,.20),(1.62,-.8,.20),(1.68,0,.21)]):
    c=(x+np.cos(a)*s*1.0,.5+np.sin(a)*s*1.0);blade(c,lambda a:s*(.80+.13*np.cos(a*2)-.16*g(wrap(a-np.pi),.25)),[0,.7,-.7,1.35,-1.35],.05+.05*k,.50+.02*k+R.uniform(-.03,.04),R.uniform(.12,.4),cup=.35,rot=a,n=40,rings=8,vein=.24)
# --- ixora leaves: smooth, dark and shiny, in pairs
stick((2.03,.5),(2.7,.5),.012,.02,.1,.5,.6)
for k,(x,a,l) in enumerate([(2.12,1.35,.40),(2.12,-1.35,.40),(2.28,1.15,.45),(2.28,-1.15,.45),(2.45,.9,.46),(2.45,-.9,.46),(2.58,.55,.40),(2.58,-.55,.40),(2.6,.12,.37)]):leaf((x,.5),a+R.uniform(-.1,.1),l,oval(.20),.05+.04*k,curl=.1,ribs=6,bright=.48+.022*k+R.uniform(-.03,.05),yellow=.1+.03*k,n=20)
# --- beach vine: a leaf shaped like the foot of a goat, and its open flower
blade((3.18,.5),lambda a:.165+.10*g(abs(a)-.52,.42)-.05*g(a,.16)+.02*np.cos(a),[0,.55,-.55,1.2,-1.2],bright=.60,yellow=.2,cup=.5)
blade((3.72,.5),lambda a:.20+.018*np.cos(a*5),[k*2*np.pi/5 for k in range(-2,3)],bright=.62,yellow=.05,cup=.2,vein=.25);blade((3.72,.5),lambda a:.05,[],.2,.30,.0,n=20,rings=3,vein=0)
exec(src[src.index("# --- soft light from the sky"):].replace("(2,1.5,5)","(2,1,5)").replace("leaves.png","plantleaves.png").replace("leaves.blend","plantleaves.blend"))
