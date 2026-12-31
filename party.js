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
 const stop=()=>{clearInterval(beat);const p=peer;peer=null;role=null;code='';conns.clear();if(p)setTimeout(()=>p.destroy(),150)};
 const host=async()=>{await lib();for(let i=0;;i++){const c=newCode();try{peer=await make('first-fire-'+c);code=c;role='host';break}catch(e){if(e.type!=='unavailable-id'||i>3)throw e}}
  peer.on('connection',c=>c.on('open',()=>{if(conns.size>=MAX||c.metadata?.v!==1){c.send({t:'no',why:c.metadata?.v!==1?'version':'full'});setTimeout(()=>c.close(),600);return}conns.set(c.peer,c);wire(c);on.join(c.peer)}));watch();return code};
 const join=async text=>{const want=String(text).toUpperCase().replace(/[^A-Z]/g,'');if(want.length!==5)throw{type:'code'};await lib();const p=await make();
  await new Promise((ok,no)=>{const c=p.connect('first-fire-'+want,{reliable:true,metadata:{v:1}}),t=setTimeout(()=>{p.destroy();no({type:'blocked'})},16000);p.fail=e=>{if(role)return;clearTimeout(t);p.destroy();no(e)};c.on('open',()=>{clearTimeout(t);peer=p;role='guest';code=want;conns.set(c.peer,c);wire(c);watch();ok()})})};
 return{on,host,join,stop,get role(){return role},get code(){return code},get size(){return conns.size},drop,
  send(m,skip){for(const[id,c]of conns)if(id!==skip&&c.open)c.send(m)},sendTo(id,m){const c=conns.get(id);if(c?.open)c.send(m)}};
})();
