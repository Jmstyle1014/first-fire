// ---------------------------------------------------------------
// THE BACKPACK AND CRAFTING GRID. Slots, dragging, matching shapes, and the recipe book.
// ---------------------------------------------------------------
const Craft=(()=>{
const $=id=>document.getElementById(id), BAR=8, PACK=24, STACK=20;
let slots=Array(PACK).fill(null), grid=Array(9).fill(null), ghost=Array(9).fill(null), cur=null, size=2, sel=0, isOpen=false, asked=null, known=new Set(), chest=null, over=null;
const on={craft(){},change(){},sound(){},full(){},drop(){}};
const icon=k=>`<svg viewBox="0 0 48 48" aria-hidden="true">${ITEMS[k].art}</svg>`;
const max=k=>ITEMS[k].tool?1:STACK;
const count=k=>slots.concat(isOpen?grid:[],isOpen?[cur]:[]).reduce((a,s)=>a+(s&&s.k===k?s.n:0),0);
const add=(k,n=1,d)=>{for(const s of slots)if(s&&s.k===k&&s.n<max(k)){const m=Math.min(n,max(k)-s.n);s.n+=m;n-=m;if(!n)break}
 while(n>0){const i=slots.indexOf(null);if(i<0){on.full(k,n,d);break}const m=Math.min(n,max(k));slots[i]=d?{k,n:m,d}:{k,n:m};n-=m}drawBar();on.change()};
const remove=(k,n=1)=>{for(let i=slots.length-1;i>=0&&n;i--){const s=slots[i];if(s&&s.k===k){const m=Math.min(n,s.n);s.n-=m;n-=m;if(!s.n)slots[i]=null}}drawBar();on.change()};
const takeOne=k=>{const s=slots.find(s=>s?.k===k),d=s?.d;for(let i=0;i<PACK;i++)if(slots[i]===s){if(!--s.n)slots[i]=null;break}return d};
// tools wear out a little with every hit. Returns true when one breaks
const wear=()=>{const s=slots[sel],l=s&&ITEMS[s.k].life;if(!l)return false;s.d=(s.d||0)+1;if(s.d>=l){slots[sel]=null;drawBar();on.change();return true}drawBar();return false};
const held=()=>slots[sel]?.k||null;
const useHeld=()=>{const s=slots[sel];if(s&&!--s.n)slots[sel]=null;drawBar();on.change()};
// ---------- does the grid match a recipe? ----------
const trim=rows=>{let r=rows.slice();while(r.length&&!r[0].trim())r.shift();while(r.length&&!r[r.length-1].trim())r.pop();if(!r.length)return[];let a=9,b=0;r.forEach(l=>[...l].forEach((c,i)=>{if(c!==' '){a=Math.min(a,i);b=Math.max(b,i)}}));return r.map(l=>l.padEnd(3).slice(a,b+1))};
const LET=Object.fromEntries(Object.entries(KEY).map(([a,b])=>[b,a]));
const letters=r=>(r.mix||r.shape.join('')).replace(/ /g,'').split('').sort().join('');
const needsBench=r=>!!r.shape&&(r.shape.length>2||r.shape.some(l=>l.length>2));
const look=()=>{const rows=[0,1,2].map(y=>[0,1,2].map(x=>grid[y*3+x]?LET[grid[y*3+x].k]||'?':' ').join('')),t=trim(rows).join('/'),all=rows.join('').replace(/ /g,'').split('').sort().join('');
 if(!all)return{};const flip=s=>s.map(l=>[...l].reverse().join(''));
 const r=RECIPES.find(r=>r.mix?letters(r)===all:trim(r.shape).join('/')===t||trim(flip(r.shape)).join('/')===t);
 return{r,near:!r&&RECIPES.find(r=>letters(r)===all),kinds:[...new Set(grid.filter(Boolean).map(s=>s.k))].sort()}};
const name=r=>r.name||ITEMS[r.makes].name;
const make=all=>{let made=0,r=look().r;if(!r)return;const first=!known.has(r.id);
 do{if(!all&&cur&&(cur.k!==r.makes||cur.n+r.n>max(r.makes)))break;
  grid.forEach((s,i)=>{if(s&&!(r.keep&&r.keep.includes(LET[s.k]))&&!--s.n)grid[i]=null});made++;
  if(all)add(r.makes,r.n);else if(cur)cur.n+=r.n;else cur={k:r.makes,n:r.n};
 }while(all&&!ITEMS[r.makes].tool&&made<40&&look().r===r);
 if(!made)return;ghost.fill(null);for(const k in r.also||{})add(k,r.also[k]*made);known.add(r.id);on.craft(r,first);tell(first?`<b>New: ${name(r)}!</b> ${r.say} ${r.why}`:`${name(r)}. ${r.say}`,first);draw(true)};
// ---------- moving things between slots ----------
const list=z=>z==='g'?grid:z==='c'?chest:slots;
// pour a stack into a list of slots: first onto the same kind, then into empty places. Returns what did not fit
const pour=(s,L)=>{if(!ITEMS[s.k].tool)for(const q of L)if(s.n&&q&&q.k===s.k&&q.n<max(s.k)){const m=Math.min(s.n,max(s.k)-q.n);q.n+=m;s.n-=m}while(s.n>0){const i=L.indexOf(null);if(i<0)break;const m=Math.min(s.n,max(s.k));L[i]={...s,n:m};s.n-=m}return s.n};
const cross=(z,i)=>{const L=list(z),s=L[i];if(!s)return;if(!pour(s,z==='c'?slots:chest))L[i]=null;else tell(z==='c'?'Your backpack is full.':'The chest is full.')};
const tidy=()=>{let n=0;slots.forEach((s,i)=>{if(s&&!ITEMS[s.k].tool&&chest.some(q=>q?.k===s.k)){const a=s.n;if(!pour(s,chest))slots[i]=null;n+=a-s.n}});tell(n?`Put ${n} thing${n>1?'s':''} away with others of the same kind.`:'Nothing here matches what is in the chest.');on.sound('tap');draw()};
const takeAll=()=>{chest.forEach((s,i)=>{if(s&&!pour(s,slots))chest[i]=null});tell(chest.some(Boolean)?'Your backpack is full. The rest stays here.':'You take everything.');on.sound('tap');draw()};
// drop what you are moving, or the slot you point at
const dropNow=()=>{const f=over||document.activeElement?.closest?.('#bench [data-z]')?.dataset;if(cur){on.drop(cur.k,cur.n,cur.d);cur=null}else if(f&&f.z!=='r'&&list(f.z)?.[f.i]){const s=list(f.z)[f.i];list(f.z)[f.i]=null;on.drop(s.k,s.n,s.d)}else tell('Pick something up first, then drop it.');draw(!!0)};
const dropHeld=all=>{const s=slots[sel];if(!s)return false;const n=all?s.n:1;on.drop(s.k,n,s.d);s.n-=n;if(!s.n)slots[sel]=null;drawBar();on.change();return true};
// swap something from anywhere in the backpack into the hotbar place you are using
const swapIn=i=>{if(i<BAR)return pickSlot(i);[slots[i],slots[sel]]=[slots[sel],slots[i]];pickSlot(sel)};
const put=(z,i,one)=>{const L=list(z),s=L[i];if(!cur)return;if(!s){const m=one?1:Math.min(cur.n,max(cur.k));L[i]={...cur,n:m};cur.n-=m}else if(s.k===cur.k&&s.n<max(s.k)){const m=one?1:Math.min(cur.n,max(s.k)-s.n);s.n+=m;cur.n-=m}else if(!one||z==='s'){L[i]=cur;cur=s;return}if(cur&&!cur.n)cur=null};
const lift=(z,i,half)=>{const L=list(z),s=L[i];if(!s)return;const m=half?Math.ceil(s.n/2):s.n;cur={...s,n:m};s.n-=m;if(!s.n)L[i]=null};
const whisk=(z,i)=>{const L=list(z),s=L[i];if(!s)return;L[i]=null;if(z==='g')return add(s.k,s.n,s.d);        // shift-click: jump between hotbar and backpack
 const [a,b]=i<BAR?[BAR,PACK]:[0,BAR];for(let j=a;j<b;j++)if(slots[j]&&slots[j].k===s.k&&slots[j].n<max(s.k)){const m=Math.min(s.n,max(s.k)-slots[j].n);slots[j].n+=m;s.n-=m}
 if(s.n)for(let j=a;j<b;j++)if(!slots[j]){slots[j]=s;return}if(s.n)L[i]=s};
const slotAt=e=>document.elementFromPoint(e.clientX,e.clientY)?.closest?.('#bench [data-z]');
let down=null,painted=new Set();
const press=(e)=>{const b=e.target.closest('[data-z]');if(!b)return;e.preventDefault();b.releasePointerCapture?.(e.pointerId);const z=b.dataset.z,i=+b.dataset.i,finger=e.pointerType==='touch',right=e.button===2;move(e);
 if(z==='r'){make(finger||e.shiftKey);return}if(chest&&(e.shiftKey||finger)&&!cur){cross(z,i);on.sound('tap');return draw()}if(z==='g')ghost.fill(null);
 if(e.shiftKey)whisk(z,i);else if(cur){put(z,i,right||(finger&&z==='g'));down={z,i,paint:right||finger};painted=new Set([z+i])}else{lift(z,i,right);down={z,i,lifted:!!cur,tap:chest&&!right}}
 on.sound('tap');draw()};
const move=e=>{const c=$('cursor');c.style.transform=`translate(${e.clientX-26}px,${e.clientY-(e.pointerType==='touch'?58:26)}px)`;
 if(down?.paint&&cur){const b=slotAt(e);if(b&&b.dataset.z==='g'&&!painted.has('g'+b.dataset.i)){painted.add('g'+b.dataset.i);put('g',+b.dataset.i,true);draw()}}};
const release=e=>{if(down?.lifted&&cur){const b=slotAt(e);if(down.tap&&b&&b.dataset.z===down.z&&+b.dataset.i===down.i){put(down.z,down.i,false);cross(down.z,down.i);draw()}else if(!document.elementFromPoint(e.clientX,e.clientY)?.closest?.('#bench')){on.drop(cur.k,cur.n,cur.d);cur=null;draw()}else if(b&&b.dataset.z!=='r'&&(b.dataset.z!==down.z||+b.dataset.i!==down.i)){put(b.dataset.z,+b.dataset.i,false);draw()}}down=null};
// ---------- the recipe book ----------
const cells=r=>{const o=Array(9).fill(null),rows=r.mix?[r.mix]:r.shape,x0=size===3&&rows[0].length===1?1:0;rows.forEach((l,y)=>[...l].forEach((c,x)=>{if(c!==' ')o[y*3+x+x0]=KEY[c]}));return o};
const canMake=r=>{const w={};letters(r).split('').forEach(c=>w[KEY[c]]=(w[KEY[c]]||0)+1);return Object.keys(w).every(k=>count(k)>=w[k])&&(size===3||!needsBench(r))};
const clear=()=>{grid.forEach((s,i)=>{if(s){grid[i]=null;add(s.k,s.n,s.d)}});if(cur){const c=cur;cur=null;add(c.k,c.n,c.d)}};
const fill=r=>{const same=look().r===r;if(!same)clear();ghost.fill(null);const w=cells(r);
 if(size<3&&needsBench(r)){tell(`${name(r)} needs the 3 × 3 grid. ${known.has('bench')?'Stand at a workbench.':'Make and place a workbench first.'}`);return draw(true)}
 if(canMake(r)){const tot={};w.forEach(k=>k&&(tot[k]=(tot[k]||0)+1));const stays=k=>same&&!!r.keep?.includes(LET[k]);if(!same||Object.keys(tot).every(k=>stays(k)||slots.some(s=>s?.k===k)))w.forEach((k,i)=>{if(k&&!stays(k)&&slots.some(s=>s?.k===k)&&(!grid[i]||grid[i].n<max(k))){const d=takeOne(k);grid[i]?grid[i].n++:grid[i]=d?{k,n:1,d}:{k,n:1}}});tell('Ready. Take the result.'+(known.has(r.id)?' '+r.why:''))}
 else{ghost=w.slice();const miss=[...new Set(w.filter(Boolean))].filter(k=>count(k)<w.filter(q=>q===k).length).map(k=>`${w.filter(q=>q===k).length-count(k)} more ${ITEMS[k].name.toLowerCase()}`);tell('You still need '+miss.join(' and ')+'.')}draw(true)};
// ---------- the wheel of categories, with your favourites first ----------
const STAR='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.6l2.9 6.1 6.6.9-4.8 4.6 1.2 6.7L12 17.7l-5.9 3.2 1.2-6.7L2.5 9.6l6.6-.9z"/></svg>',FAV='Favourites',CATS=[FAV,...new Set(RECIPES.map(r=>r.group))];
const FACE={Tools:'axe',Fire:'campfire',Boat:'paddle',Fishing:'rod','From the sea':'moss','Food and water':'feast',Healing:'tonic',Home:'bed',Clothes:'garb'};
let cat='',favs=[],slide=0;try{favs=(JSON.parse(localStorage.getItem('first-fire-favourites'))||[]).filter(k=>RECIPES.some(r=>r.id===k))}catch{}
const inCat=c=>c===FAV?RECIPES.filter(r=>favs.includes(r.id)&&known.has(r.id)):RECIPES.filter(r=>r.group===c);
const turn=n=>{if(chest||!isOpen||!n)return;cat=CATS[(CATS.indexOf(cat)+n+CATS.length*9)%CATS.length];asked=null;on.sound('tap');draw(true);$('book').scrollTop=0;const w=$('cats');w.className='';void w.offsetWidth;w.className=n>0?'next':'prev'};
const star=id=>{if(!known.has(id))return;const has=favs.includes(id);favs=has?favs.filter(k=>k!==id):[...favs,id];try{localStorage.setItem('first-fire-favourites',JSON.stringify(favs))}catch{}on.sound('tap');tell(has?`${name(RECIPES.find(r=>r.id===id))} is no longer a favourite.`:`${name(RECIPES.find(r=>r.id===id))} is now in your Favourites.`);draw(true)};
const drawCats=()=>{const at=CATS.indexOf(cat);$('cats').innerHTML=[-2,-1,0,1,2].map(d=>{const c=CATS[(at+d+CATS.length)%CATS.length],go=inCat(c).some(r=>known.has(r.id)&&canMake(r));return`<button data-c="${d}" class="d${Math.abs(d)}" aria-label="${c}" ${d?'':'aria-current="true"'}>${c===FAV?STAR:icon(FACE[c]||inCat(c)[0].makes)}${go?'<i></i>':''}</button>`}).join('');$('catn').textContent=cat};
let drag=null,slid=false;
$('cats').addEventListener('pointerdown',e=>{drag={x:e.clientX};slid=false});
addEventListener('pointermove',e=>{if(!drag)return;const n=Math.trunc((drag.x-e.clientX)/46);if(n){drag.x-=n*46;slid=true;turn(n)}});
addEventListener('pointerup',()=>{drag=null});addEventListener('pointercancel',()=>{drag=null});
$('cats').addEventListener('click',e=>{const b=e.target.closest('[data-c]');if(b&&!slid)turn(+b.dataset.c);slid=false});
let rolled=0;$('recipes').addEventListener('wheel',e=>{const b=$('book');if(e.target.closest('#book')&&b.scrollHeight>b.clientHeight+2)return;e.preventDefault();if(e.timeStamp-rolled>90&&Math.abs(e.deltaY)>3){rolled=e.timeStamp;turn(Math.sign(e.deltaY))}},{passive:false});
const tell=(s,yes)=>{$('result').innerHTML=s;$('result').className=yes?'yes':'';const q=$('result');q.scrollTop=0;clearTimeout(slide);if(q.scrollHeight>q.clientHeight+4)slide=setTimeout(()=>q.scrollTo({top:q.scrollHeight,behavior:'smooth'}),6000)};
$('book').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.s)return star(b.dataset.s);const r=RECIPES.find(r=>r.id===b.dataset.r);on.sound('tap');
 if(known.has(r.id)||asked===r.id){asked=null;fill(r)}else{asked=r.id;tell(`<b>Clue:</b> ${r.clue}${needsBench(r)&&size<3?' (Needs a workbench.)':''} Tap again to be shown the shape.`);draw(true)}});
// ---------- drawing it ----------
const face=s=>s?icon(s.k)+(s.n>1?`<em>${s.n}</em>`:'')+(s.d?`<b class="wear"><i style="width:${100-s.d/ITEMS[s.k].life*100}%"></i></b>`:''):'';
const cell=(z,i,s,extra='')=>`<button class="slot ${extra}" data-z="${z}" data-i="${i}" aria-label="${s?ITEMS[s.k].name+', '+s.n:'Empty slot'}" ${s?`title="${ITEMS[s.k].name}"`:''}>${face(s)}</button>`;
const draw=quiet=>{if(!isOpen)return;if(chest)quiet=true;const f=document.activeElement?.closest?.('#bench [data-z],#book [data-r]'),fk=f&&(f.dataset.r?`[data-r="${f.dataset.r}"]`:`[data-z="${f.dataset.z}"][data-i="${f.dataset.i}"]`);
 $('grid').style.gridTemplateColumns=`repeat(${size},auto)`;let h='';for(let y=0;y<size;y++)for(let x=0;x<size;x++){const i=y*3+x,g=!grid[i]&&ghost[i];h+=g?`<button class="slot ghost" data-z="g" data-i="${i}" aria-label="Needs ${ITEMS[g].name}">${icon(g)}</button>`:cell('g',i,grid[i])}$('grid').innerHTML=h;
 const{r,near,kinds}=look();$('out').innerHTML=cell('r',0,r?{k:r.makes,n:r.n}:null,r?'big ok':'big');
 if(!quiet){if(r)tell(known.has(r.id)?`${name(r)}. Take it.`:'Something is taking shape. Take it!');else if(near)tell(needsBench(near)&&size<3?'These belong together, but you need more room. Try a workbench.':'The right things in the wrong places. Try another shape.');else if(kinds){const c=grid.filter(Boolean).length,k=kinds.length===1&&c>1?kinds[0]+'+'+kinds[0]:kinds.join('+');tell(NUDGE[k]||(c>1?'Nothing useful comes to mind.':'Add something else.'))}}
 if(chest)$('chest').innerHTML=chest.map((s,i)=>cell('c',i,s)).join('');$('pack').innerHTML=slots.slice(BAR).map((s,i)=>cell('s',i+BAR,s)).join('');$('belt').innerHTML=slots.slice(0,BAR).map((s,i)=>cell('s',i,s,i===sel?'sel':'')).join('');
 $('bookh').textContent=`Recipes: ${known.size} of ${RECIPES.length}`;
 if(!cat)cat=inCat(FAV).length?FAV:CATS[1];drawCats();const l=inCat(cat);
 $('book').innerHTML=l.map(r=>{const k=known.has(r.id),c=k&&canMake(r),s=favs.includes(r.id);return`<div><button data-r="${r.id}" class="${k?'':'unk'} ${c?'can':''}" aria-label="${k?name(r):'Unknown recipe'}">${icon(r.makes)}<span>${k?name(r):'???'}</span></button>${k?`<button data-s="${r.id}" class="star" tabindex="-1" aria-pressed="${s}" aria-label="${s?'Remove from':'Add to'} favourites">${STAR}</button>`:''}</div>`}).join('')||'<p>Nothing here yet. Tap the star on any recipe you know, and it will wait for you here.</p>';
 $('cursor').innerHTML=face(cur);if(fk)document.querySelector('#bench '+fk)?.focus({preventScroll:true})};
const drawBar=()=>{$('bar').innerHTML=slots.slice(0,BAR).map((s,i)=>`<button class="slot ${i===sel?'sel':''}" data-b="${i}" aria-label="${i+1}: ${s?ITEMS[s.k].name:'empty'}"><u>${i+1}</u>${face(s)}</button>`).join('')};
const pickSlot=i=>{sel=(i+BAR)%BAR;drawBar();on.change()};
$('bar').addEventListener('click',e=>{const b=e.target.closest('[data-b]');if(b){pickSlot(+b.dataset.b);b.blur()}});
const area=$('bench');area.addEventListener('pointerdown',press);area.addEventListener('contextmenu',e=>e.preventDefault());addEventListener('pointermove',e=>{if(!isOpen)return;move(e);over=e.pointerType==='mouse'?slotAt(e)?.dataset||null:null});addEventListener('pointerdown',e=>{if(isOpen&&cur&&!e.target.closest?.('#bench')){on.drop(cur.k,cur.n,cur.d);cur=null;draw()}},true);$('dropit').onclick=()=>{over=null;dropNow()};$('tidy').onclick=tidy;$('takeall').onclick=takeAll;addEventListener('pointerup',e=>isOpen&&release(e));
area.addEventListener('click',e=>{if(e.detail===0){const b=e.target.closest('[data-z]');if(b){const z=b.dataset.z,i=+b.dataset.i;if(z==='r')make(true);else if(chest&&!cur){cross(z,i);on.sound('tap')}else if(cur)put(z,i,z==='g');else lift(z,i);draw()}}});      // keyboard: Enter picks up and puts down
return{turn,star,get favs(){return favs},get cat(){return cat},goTo(id){const r=RECIPES.find(r=>r.id===id);cat=r?r.group:CATS.includes(id)?id:cat;draw(true)},dropNow,dropHeld,swapIn,room:k=>slots.some(s=>!s||(s.k===k&&s.n<max(k))),BAR,on,wear,icon,count,add,remove,held,useHeld,pickSlot,needsBench,
 icon,get slots(){return slots},set slots(s){slots=s;drawBar()},get sel(){return sel},get known(){return known},set known(k){known=new Set(k)},get grid(){return grid},look,
 choose(k){const i=slots.findIndex((s,i)=>i<BAR&&s?.k===k);if(i>=0){pickSlot(i);return true}const j=slots.findIndex(s=>s?.k===k);if(j<0)return false;[slots[j],slots[sel]]=[slots[sel],slots[j]];pickSlot(sel);return true},
 open(n,box=null){chest=box;over=null;size=box?0:n;isOpen=true;$('bench').classList.toggle('box',!!box);ghost.fill(null);asked=null;$('benchh').textContent=box?'Chest':n===3?'Workbench':'Crafting by hand';tell(box?'Tap a thing to move it across. The brown box is the chest, the rest is your backpack.':n===3?'Nine spaces: room for bigger ideas. Time waits while you think.':'Put things in the grid. Shape matters. Time waits while you think.');draw(true)},
 close(){clear();isOpen=false;chest=null;ghost.fill(null);$('cursor').innerHTML='';drawBar();on.change()},draw,drawBar};
})();
