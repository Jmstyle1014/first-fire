// Playing together. This file only carries messages between the players; game.js decides what they mean.
// One player shares their island (the host). Friends connect straight to them with a five-letter code.
// The free PeerJS service only introduces the players to each other. It is contacted only after someone presses share or join.
const Link=(()=>{
 const MAX=3,LETTERS='ABCDEFGHJKLMNPQRSTUVWXYZ',on={message(){},join(){},left(){},lost(){}};
 let peer=null,role=null,code='',conns=new Map(),beat=0;
 const newCode=()=>[...crypto.getRandomValues(new Uint32Array(5))].map(n=>LETTERS[n%LETTERS.length]).join('');
 const lib=()=>window.Peer?Promise.resolve():new Promise((ok,no)=>{const s=document.createElement('script');s.src='peerjs.min.js';s.onload=ok;s.onerror=()=>no({type:'network'});document.head.append(s)});
 const make=id=>new Promise((ok,no)=>{const o=window.FF_PEER||{},p=id?new Peer(id,o):new Peer(o);let open=false;const t=setTimeout(()=>{if(!open){p.destroy();no({type:'network'})}},12000);p.on('open',()=>{open=true;clearTimeout(t);ok(p)});p.on('error',e=>{if(!open){clearTimeout(t);p.destroy();no(e)}else p.fail?.(e)});p.on('disconnected',()=>{if(open&&!p.destroyed)setTimeout(()=>{if(peer===p&&p.disconnected&&!p.destroyed)p.reconnect()},3000)})});
 const drop=id=>{const c=conns.get(id);if(!c)return;conns.delete(id);try{c.close()}catch{}if(role==='guest'){stop();on.lost()}else on.left(id)};
 const wire=c=>{c.seen=Date.now();c.on('data',m=>{c.seen=Date.now();if(conns.get(c.peer)===c&&m&&typeof m==='object')try{on.message(m,c.peer)}catch(e){console.warn('Skipped a message',e)}});c.on('close',()=>{if(conns.get(c.peer)===c)drop(c.peer)});c.on('error',()=>{if(conns.get(c.peer)===c)drop(c.peer)})};
 const watch=()=>{clearInterval(beat);beat=setInterval(()=>{for(const[id,c]of conns)if(Date.now()-c.seen>25000)drop(id)},3000)};
 const stop=()=>{turn++;clearInterval(beat);const p=peer;peer=null;role=null;code='';conns.clear();if(p)setTimeout(()=>p.destroy(),150)};
 // the code is kept, so a link you sent earlier still works the next time you open your island
 const host=async old=>{const id=++turn;await lib();let c=/^[A-Z]{5}$/.test(old)?old:newCode();for(let i=0;;i++){try{const p=await make('first-fire-'+c);if(id!==turn){p.destroy();throw{type:'stopped'}}peer=p;code=c;role='host';break}catch(e){if(e.type!=='unavailable-id'||i>4)throw e;if(i<2&&c===old)await pause(1500);else c=newCode()}}
  peer.on('connection',c=>c.on('open',()=>{if(conns.size>=MAX||c.metadata?.v!==1){c.send({t:'no',why:c.metadata?.v!==1?'version':'full'});setTimeout(()=>c.close(),600);return}conns.set(c.peer,c);wire(c);on.join(c.peer)}));watch();return code};
 const pause=ms=>new Promise(r=>setTimeout(r,ms));let turn=0;
 // Join in steps, and say which step we are at: 1 the service, 2 the island is there, 3 the other device answers, 4 connected.
 // A phone puts a game to sleep when it is not on the screen, so keep trying for a while.
 const join=async(text,note=()=>{})=>{const id=++turn,want=String(text).toUpperCase().replace(/[^A-Z]/g,'');if(want.length!==5)throw{type:'code'};note('service');await lib();const p=await make();if(id!==turn){p.destroy();throw{type:'stopped'}}
  peer=p;const end=Date.now()+75000;let why='asleep';note('looking');
  while(Date.now()<end){const got=await new Promise(ok=>{const c=p.connect('first-fire-'+want,{reliable:true,metadata:{v:1}});if(!c)return setTimeout(()=>ok('service'),2000);let over=false;const fin=v=>{if(over)return;over=true;clearInterval(t);if(v!==c)try{c.close()}catch{}ok(v)},began=Date.now(),t=setInterval(()=>{if(id!==turn)return fin('stopped');const answered=!!c.peerConnection?.remoteDescription;if(answered&&why!=='blocked'){why='blocked';note('meeting')}if(Date.now()-began>(answered?20000:9000))fin(answered?'blocked':'asleep')},300);
    p.fail=e=>fin(e.type==='peer-unavailable'?'missing':'service');c.on('open',()=>fin(c));c.on('error',()=>fin('blocked'))});
   if(id!==turn||got==='stopped'){p.destroy();throw{type:'stopped'}}
   if(typeof got==='object'){role='guest';code=want;conns.set(got.peer,got);wire(got);watch();note('open');return}
   why=got;note(got);if(got==='service'&&p.disconnected&&!p.destroyed)p.reconnect();await pause(got==='missing'?3500:800)}
  stop();throw{type:why}};
 document.addEventListener('visibilitychange',()=>{if(!document.hidden){for(const c of conns.values())c.seen=Date.now();if(peer?.disconnected&&!peer.destroyed)peer.reconnect()}});
 return{on,host,join,stop,get role(){return role},get code(){return code},get size(){return conns.size},drop,
  send(m,skip){for(const[id,c]of conns)if(id!==skip&&c.open)c.send(m)},sendTo(id,m){const c=conns.get(id);if(c?.open)c.send(m)}};
})();
