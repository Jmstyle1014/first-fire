// Playing together. This file only carries messages between the players; game.js decides what they mean.
// One player shares their island (the host). Friends connect straight to them with a five-letter code.
// The free PeerJS service only introduces the players to each other. It is contacted only after someone presses share or join.
const Link=(()=>{
 let reached=0;const MAX=3,LETTERS='ABCDEFGHJKLMNPQRSTUVWXYZ',on={message(){},join(){},left(){},lost(){}};
 let peer=null,role=null,code='',conns=new Map(),beat=0;
 const newCode=()=>[...crypto.getRandomValues(new Uint32Array(5))].map(n=>LETTERS[n%LETTERS.length]).join('');
 const lib=()=>window.Peer?Promise.resolve():new Promise((ok,no)=>{const s=document.createElement('script');s.src='peerjs.min.js';s.onload=ok;s.onerror=()=>no({type:'network'});document.head.append(s)});
 const make=id=>new Promise((ok,no)=>{const o=window.FF_PEER||{},p=id?new Peer(id,o):new Peer(o);let open=false;const t=setTimeout(()=>{if(!open){p.destroy();no({type:'network'})}},12000);p.on('open',()=>{open=true;clearTimeout(t);ok(p)});p.on('error',e=>{if(!open){clearTimeout(t);p.destroy();no(e)}else p.fail?.(e)});p.on('disconnected',()=>{if(open&&!p.destroyed)setTimeout(()=>{if(peer===p&&p.disconnected&&!p.destroyed)p.reconnect()},3000)})});
 const drop=id=>{const c=conns.get(id);if(!c)return;conns.delete(id);try{c.close()}catch{}if(role==='guest'){stop();on.lost()}else on.left(id)};
 const wire=c=>{c.seen=Date.now();c.on('data',m=>{c.seen=Date.now();if(conns.get(c.peer)===c&&m&&typeof m==='object')try{on.message(m,c.peer)}catch(e){console.warn('Skipped a message',e)}});c.on('close',()=>{if(conns.get(c.peer)===c)drop(c.peer)});c.on('error',()=>{if(conns.get(c.peer)===c)drop(c.peer)})};
 // ----- the relay: used only when two devices cannot reach each other directly -----
 // Messages then go through a free public message service (MQTT). They are scrambled with a key that only these two devices know.
 const RELAYS=()=>window.FF_RELAYS||['wss://broker.emqx.io:8084/mqtt','wss://broker.hivemq.com:8884/mqtt','wss://mqtt.eclipseprojects.io:443/mqtt'];
 const hex=b=>[...b].map(v=>v.toString(16).padStart(2,'0')).join(''),bytes=h=>new Uint8Array(h.match(/../g).map(v=>parseInt(v,16))),rnd=n=>crypto.getRandomValues(new Uint8Array(n)),enc=new TextEncoder(),dec=new TextDecoder();
 const secret=()=>({t:hex(rnd(16)),k:hex(rnd(32))}),okSecret=r=>/^[0-9a-f]{32}$/.test(r?.t)&&/^[0-9a-f]{64}$/.test(r?.k);
 // the smallest possible MQTT client: connect, listen to one topic, send to another
 const mqtt=(url,hear,say_,got,gone)=>{let ws,ready=false,buf=new Uint8Array(0),ping,shut=false;
  const str=s=>{const b=enc.encode(s);return[b.length>>8,b.length&255,...b]},pack=(type,...parts)=>{const n=parts.reduce((a,p)=>a+p.length,0),h=[type];let v=n;do{h.push((v&127)|(v>127?128:0));v>>=7}while(v);const o=new Uint8Array(h.length+n);o.set(h);let i=h.length;for(const p of parts){o.set(p,i);i+=p.length}return o};
  const end=()=>{if(shut)return;shut=true;ready=false;clearInterval(ping);try{ws.close()}catch{}gone?.()};
  const read=()=>{for(;;){if(buf.length<2)return;let n=0,i=1,m=1,b;do{if(i>=buf.length)return;b=buf[i++];n+=(b&127)*m;m*=128}while(b&128&&i<5);if(n>4e6)return end();if(buf.length<i+n)return;const type=buf[0]>>4,body=buf.slice(i,i+n);buf=buf.slice(i+n);
   if(type===2){if(body[1])return end();ws.send(pack(0x82,[0,1],str(hear),[0]))}else if(type===9){if(body[2]===128)return end();ready=true;got(null)}else if(type===3)got(body.slice(2+(body[0]<<8|body[1])))}};
  try{ws=new WebSocket(url,'mqtt')}catch{shut=true;return{send(){},end(){},get ready(){return false}}}ws.binaryType='arraybuffer';
  ws.onopen=()=>{ws.send(pack(0x10,str('MQTT'),[4,2,0,30],str('c'+hex(rnd(10)))));ping=setInterval(()=>ws.readyState===1&&ws.send(new Uint8Array([0xc0,0])),12000)};
  ws.onmessage=e=>{const a=new Uint8Array(e.data),o=new Uint8Array(buf.length+a.length);o.set(buf);o.set(a,buf.length);buf=o;read()};ws.onclose=ws.onerror=end;
  return{send(b){if(ready&&ws.readyState===1)ws.send(pack(0x30,str(say_),b))},end,get ready(){return ready}}};
 // looks like a normal connection to the rest of the game. done() is called once both sides have heard each other
 const relay=(sec,id,isHost,done)=>{const h={},c={peer:id,open:false,relay:true,on(k,f){h[k]=f;return c}},key=crypto.subtle.importKey('raw',bytes(sec.k),'AES-GCM',false,['encrypt','decrypt']),me=isHost?'h':'g',you=isHost?'g':'h';let lines=[],line=null,outN=0,want=1,closed=false,skip=0,asked=0,outQ=Promise.resolve(),inQ=Promise.resolve();const sent=new Map(),early=new Map();
  const put=(o,l=line)=>{outQ=outQ.then(async()=>{const iv=rnd(12),d=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:enc.encode(me)},await key,enc.encode(JSON.stringify(o)))),b=new Uint8Array(12+d.length);b.set(iv);b.set(d,12);l?.send(b)}).catch(()=>{})};
  const finish=l=>{if(line||closed)return;line=l;c.open=true;for(const q of lines)if(q!==l)q.end();lines=[l];clearInterval(knock);done(c)};
  const take=(o,l)=>{if(closed)return;if(o.a==='hello'&&isHost)return put({a:'here'},l);if(o.a==='here'&&!isHost&&!line){for(let i=0;i<3;i++)put({a:'go'},l);return finish(l)}if(o.a==='go'&&isHost)return finish(l);if(!line||l!==line)return;if(o.a==='bye')return c.lost();
   if(o.a==='miss'){for(let i=o.n;i<=outN&&i<o.n+80;i++)if(sent.has(i))put({n:i,m:sent.get(i)});return}
   if(!Number.isInteger(o.n)||o.n<want||o.n>want+400)return;early.set(o.n,o.m);if(!early.has(want)&&Date.now()-asked>700){asked=Date.now();put({a:'miss',n:want})}while(early.has(want)){const m=early.get(want);early.delete(want++);h.data?.(m)}};
  c.lost=()=>{if(closed)return;closed=true;c.open=false;clearInterval(knock);for(const l of lines)l.end();h.close?.()};
  c.close=()=>{if(closed)return;if(line)put({a:'bye'});closed=true;c.open=false;clearInterval(knock);const all=lines;setTimeout(()=>{for(const l of all)l.end()},400)};
  // positions are sent half as often here, to be kind to a free service
  c.send=m=>{if(!c.open||m.t==='at'&&++skip%2)return;sent.set(++outN,m);sent.delete(outN-160);put({n:outN,m})};
  lines=RELAYS().map(u=>{const l=mqtt(u,'ff/'+sec.t+'/'+me,'ff/'+sec.t+'/'+you,b=>{if(!b){reached++;return}inQ=inQ.then(async()=>{const p=await crypto.subtle.decrypt({name:'AES-GCM',iv:b.slice(0,12),additionalData:enc.encode(you)},await key,b.slice(12));take(JSON.parse(dec.decode(p)),l)}).catch(()=>{})},()=>{if(line===l)c.lost()});return l});
  const knock=setInterval(()=>{if(!isHost)for(const l of lines)if(l.ready)put({a:'hello'},l)},600);return c};
 const watch=()=>{clearInterval(beat);beat=setInterval(()=>{for(const[id,c]of conns)if(Date.now()-c.seen>25000)drop(id)},3000)};
 const stop=()=>{turn++;clearInterval(beat);const p=peer;peer=null;role=null;code='';conns.clear();if(p)setTimeout(()=>p.destroy(),150)};
 // the code is kept, so a link you sent earlier still works the next time you open your island
 const host=async old=>{const id=++turn;await lib();let c=/^[A-Z]{5}$/.test(old)?old:newCode();for(let i=0;;i++){try{const p=await make('first-fire-'+c);if(id!==turn){p.destroy();throw{type:'stopped'}}peer=p;code=c;role='host';break}catch(e){if(e.type!=='unavailable-id'||i>4)throw e;if(i<2&&c===old)await pause(1500);else c=newCode()}}
  const waiting=new Map(),welcome=c=>{const old=conns.get(c.peer);if(old&&!c.relay)return c.close();if(!old&&conns.size>=MAX||c.v!==1){c.send({t:'no',why:c.v!==1?'version':'full'});setTimeout(()=>c.close(),600);return}conns.set(c.peer,c);wire(c);try{old?.close()}catch{}if(!old)on.join(c.peer)};
  peer.on('connection',c=>{let open=false;const v=c.metadata?.v,r=c.metadata?.r,mine=peer;c.on('open',()=>{open=true;c.v=v;welcome(c)});if(okSecret(r))setTimeout(()=>{if(open||peer!==mine||waiting.has(r.t)||waiting.size>5||conns.has(c.peer))return;const q=relay(r,c.peer,true,q=>{waiting.delete(r.t);q.v=v;peer===mine?welcome(q):q.close()});waiting.set(r.t,q);setTimeout(()=>{if(waiting.get(r.t)===q){waiting.delete(r.t);q.close()}},60000)},3500)});watch();return code};
 const pause=ms=>new Promise(r=>setTimeout(r,ms));let turn=0;
 // Join in steps, and say which step we are at: 1 the service, 2 the island is there, 3 the other device answers, 4 connected.
 // A phone puts a game to sleep when it is not on the screen, so keep trying for a while.
 const join=async(text,note=()=>{})=>{const id=++turn,want=String(text).toUpperCase().replace(/[^A-Z]/g,'');if(want.length!==5)throw{type:'code'};note('service');await lib();const p=await make();if(id!==turn){p.destroy();throw{type:'stopped'}}
  peer=p;const end=Date.now()+90000;let why='asleep';reached=0;const sec=secret();note('looking');
  while(Date.now()<end){const got=await new Promise(ok=>{const c=p.connect('first-fire-'+want,{reliable:true,metadata:{v:1,r:sec}});if(!c)return setTimeout(()=>ok('service'),2000);let over=false,via=null,met=0;const fin=v=>{if(over)return;over=true;clearInterval(t);if(v!==c)try{c.close()}catch{}if(v!==via)via?.close();ok(v)},began=Date.now(),t=setInterval(()=>{if(id!==turn)return fin('stopped');const answered=!!c.peerConnection?.remoteDescription;if(answered&&!met){met=Date.now();note('meeting')}if(met&&!via&&Date.now()-met>4000){note('relay');via=relay(sec,'first-fire-'+want,false,q=>fin(q))}if(Date.now()-began>(answered?35000:9000))fin(answered?'blocked':'asleep')},300);
    p.fail=e=>fin(e.type==='peer-unavailable'?'missing':'service');c.on('open',()=>fin(c));c.on('error',()=>fin('blocked'))});
   if(id!==turn||got==='stopped'){p.destroy();throw{type:'stopped'}}
   if(typeof got==='object'){role='guest';code=want;conns.set(got.peer,got);wire(got);watch();note('open');return}
   why=got;note(got);if(got==='service'&&p.disconnected&&!p.destroyed)p.reconnect();await pause(got==='missing'?3500:800)}
  stop();throw{type:why}};
 document.addEventListener('visibilitychange',()=>{if(!document.hidden){for(const c of conns.values())c.seen=Date.now();if(peer?.disconnected&&!peer.destroyed)peer.reconnect()}});
 return{on,host,join,stop,get role(){return role},get code(){return code},get size(){return conns.size},get reached(){return reached},get relayed(){return[...conns.values()].some(c=>c.relay)},drop,
  send(m,skip){for(const[id,c]of conns)if(id!==skip&&c.open)c.send(m)},sendTo(id,m){const c=conns.get(id);if(c?.open)c.send(m)}};
})();
