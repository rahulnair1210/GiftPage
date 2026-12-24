/*! Giftpage renderer — shared by the builder preview, the hosted viewer (/g/:slug) and the demo.
 *  renderGift(G, opts)
 *    G     gift data (see server/sanitize.js for the shape)
 *    opts  { serverNow:number, loadFull:async()=>fullG|null, footerHTML:string }
 */
(function(){
var PLACEHOLDER_PAIRS=[[14,340],[205,262],[42,8],[160,198],[282,322],[30,58],[352,22],[220,182],[96,140],[315,270]];
function placeholder(i){var a=PLACEHOLDER_PAIRS[i%10][0],b=PLACEHOLDER_PAIRS[i%10][1],sx=28+(i*37)%44,sy=24+(i*53)%28;
  var svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 500"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="hsl('+a+' 72% 70%)"/><stop offset="1" stop-color="hsl('+b+' 55% 42%)"/></linearGradient></defs><rect width="400" height="500" fill="url(#g)"/><circle cx="'+sx*4+'" cy="'+sy*5+'" r="58" fill="hsl(45 100% 88%)" opacity=".85"/><path d="M0 390 Q 110 '+(300+(i%4)*20)+' 220 370 T 400 '+(330+(i%3)*25)+' V500 H0Z" fill="rgba(0,0,0,.18)"/><path d="M0 440 Q 140 400 260 445 T 400 430 V500 H0Z" fill="rgba(0,0,0,.22)"/></svg>';
  return 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg)}
var PLACEHOLDERS=[];for(var pi_=0;pi_<12;pi_++)PLACEHOLDERS.push(placeholder(pi_));
window.GIFT_PLACEHOLDERS=PLACEHOLDERS;

/* default puzzle picture (a birthday cake), also used as the builder's thumbnail */
var CAKE=(function(){
  var b='',cols=['#ff7a9c','#ffc24f','#7fc8ff','#9be3b0','#c79bff'];
  for(var i=0;i<9;i++){var x=10+i*44;b+='<path d="M'+x+' 34 L'+(x+40)+' 34 L'+(x+20)+' 74Z" fill="'+cols[i%5]+'"/>'}
  var conf='';for(var c=0;c<34;c++){var cx=(c*97)%400,cy=90+(c*53)%180;conf+='<rect x="'+cx+'" y="'+cy+'" width="6" height="11" rx="2" fill="'+cols[c%5]+'" transform="rotate('+((c*37)%90)+' '+cx+' '+cy+')" opacity=".75"/>'}
  var candles='';for(var k=0;k<5;k++){var x2=150+k*25;candles+='<rect x="'+x2+'" y="150" width="9" height="40" rx="3" fill="'+(k%2?'#7fc8ff':'#ff7a9c')+'"/><rect x="'+x2+'" y="160" width="9" height="5" fill="#fff" opacity=".7"/><rect x="'+x2+'" y="174" width="9" height="5" fill="#fff" opacity=".7"/><ellipse cx="'+(x2+4.5)+'" cy="139" rx="6" ry="11" fill="url(#fl)"/>'}
  var svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400"><defs><linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a1b5e"/><stop offset=".55" stop-color="#7b3f8f"/><stop offset="1" stop-color="#f08a7a"/></linearGradient><radialGradient id="fl" cx=".5" cy=".65" r=".6"><stop offset="0" stop-color="#fff6c4"/><stop offset=".55" stop-color="#ffc24f"/><stop offset="1" stop-color="#ff7a2f" stop-opacity="0"/></radialGradient></defs>'+
    '<rect width="400" height="400" fill="url(#bg)"/><path d="M0 30 Q200 60 400 30" stroke="#fff" stroke-width="2" fill="none" opacity=".8"/>'+b+conf+
    '<ellipse cx="60" cy="150" rx="34" ry="42" fill="#ff7a9c"/><path d="M60 192 q-8 40 6 80" stroke="#fff" stroke-width="1.5" fill="none"/><ellipse cx="50" cy="135" rx="8" ry="12" fill="#fff" opacity=".35"/>'+
    '<ellipse cx="345" cy="130" rx="32" ry="40" fill="#ffc24f"/><path d="M345 170 q10 40 -4 90" stroke="#fff" stroke-width="1.5" fill="none"/><ellipse cx="335" cy="116" rx="7" ry="11" fill="#fff" opacity=".35"/>'+
    '<rect x="0" y="330" width="400" height="70" fill="#5a2c3c"/><rect x="0" y="330" width="400" height="8" fill="#7a3f52"/>'+
    '<ellipse cx="200" cy="332" rx="140" ry="14" fill="#f3e9f7"/>'+
    '<rect x="95" y="250" width="210" height="80" rx="10" fill="#fff4e6"/><path d="M95 262 q15 22 30 0 q15 22 30 0 q15 22 30 0 q15 22 30 0 q15 22 30 0 q15 22 30 0 q15 22 30 0 V250 H95Z" fill="#ff7a9c"/>'+
    '<circle cx="125" cy="300" r="5" fill="#7fc8ff"/><circle cx="170" cy="306" r="5" fill="#ffc24f"/><circle cx="215" cy="298" r="5" fill="#9be3b0"/><circle cx="262" cy="305" r="5" fill="#c79bff"/>'+
    '<rect x="130" y="188" width="140" height="64" rx="9" fill="#ffe1ea"/><path d="M130 198 q12 18 23 0 q12 18 23 0 q12 18 23 0 q12 18 23 0 q12 18 23 0 q12 18 23 0 V188 H130Z" fill="#ffc24f"/>'+
    candles+'<circle cx="320" cy="60" r="3" fill="#fff"/><circle cx="90" cy="96" r="2" fill="#fff"/><circle cx="270" cy="92" r="2.5" fill="#fff"/></svg>';
  return 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg)})();
window.GIFT_PUZZLE_DEFAULT=CAKE;

window.renderGift=function(G,opts){
opts=opts||{};
var NAME=G.name||'';
var skew=opts.serverNow?opts.serverNow-Date.now():0;
function now(){return Date.now()+skew}
function T(s){return String(s==null?'':s).replace(/\{name\}/g,NAME).replace(/\{date\}/g,(G.unlock&&G.unlock.long)||'')}
function esc(s){return String(s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function t(s){return esc(T(s))}
function ph(i){var P=(G.photos&&G.photos.length)?G.photos:PLACEHOLDERS;return P[((i%P.length)+P.length)%P.length]}
function isVid(u){return /\.(mp4|webm|mov)(\?|#|$)/i.test(u||'')}
function pickAt(arr,i){var u=arr&&arr[i];return (u&&G.photos&&G.photos.indexOf(u)>=0)?u:ph(i)}  // per-slot chosen photo, else the next one in order
function foc(u){return (G.focus&&G.focus[u])||''}   // per-photo focal point (object-position), set once and used on every page
var reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
var FRAME=1000/30;   // cap ambient animations to ~30fps so the tab doesn't trip the browser's "using extra resources" warning
function rng(seed){var s=seed%2147483647||7;return function(){s=s*16807%2147483647;return (s-1)/2147483646}}
function onVisible(el,cb,th){var io=new IntersectionObserver(function(es){es.forEach(function(e){cb(e.isIntersecting)})},{threshold:th||0});io.observe(el)}
document.title='Happy birthday, '+NAME;

var B={}, I={};

/* ---- age ---- */
B.age=function(){var a=G.age;return '<section id="s-age" class="s-age" aria-label="Age reveal"><div><p class="age-above">'+t(a.above)+'</p><p class="age-num display">'+(reduce?(+a.age||0):0)+'</p><p class="age-below">'+t(a.below)+'</p></div></section>'};
I.age=function(sec){var el=sec.querySelector('.age-num'),to=+G.age.age||0,done=false;
  onVisible(sec,function(v){if(!v||done||reduce)return;done=true;var t0=performance.now(),d=1700;
    (function step(n){var k=Math.min(1,(n-t0)/d),e=1-Math.pow(1-k,4);el.textContent=Math.round(to*e);if(k<1)requestAnimationFrame(step)})(t0)},.45)};

/* ---- photo puzzle: swap pieces back into place; solving it turns the sky to night and reveals a message ---- */

function puzzleSrc(){var z=G.puzzle||{};return z.photo||(G.photos&&G.photos.length?ph(0):CAKE)}
B.puzzle=function(){var z=G.puzzle||{},n=+z.size===4?4:3;
  return '<section id="s-puzzle" class="s-puzzle" aria-label="Photo puzzle"><div class="pz-sky" aria-hidden="true"><div class="pz-stars"></div><div class="pz-moon"><i></i><i></i><i></i></div></div>'+
    '<div class="pz-wrap"><div class="pz-head"><h2 class="display">'+t(z.title||'Put me back together')+'</h2><p class="pz-sub">Tap two pieces to swap them, or drag one onto another.</p></div>'+
    '<div class="pz-frame"><div class="pz-board" style="--n:'+n+'" role="group" aria-label="Photo puzzle, '+n+' by '+n+'"><div class="pz-full" aria-hidden="true"></div></div></div>'+
    '<div class="pz-bar"><span class="pz-moves" aria-live="polite">0 moves</span><button class="pz-btn pz-peek" type="button">Peek</button><button class="pz-btn pz-help" type="button" hidden>Solve it for me</button></div><p class="pz-gate" aria-hidden="true">\ud83d\udd12 Solve the puzzle to keep going</p>'+
    '<div class="pz-msg" aria-live="polite"><p class="pz-line hand">'+t(z.message)+'</p><p class="pz-sign">'+t(z.closing)+'</p><button class="pz-btn pz-again" type="button">Play again</button></div>'+candlesHTML()+'</div></section>'};
I.puzzle=function(sec){
  var z=G.puzzle||{},n=+z.size===4?4:3,N=n*n,src=puzzleSrc(),board=sec.querySelector('.pz-board'),full=sec.querySelector('.pz-full');
  var pieces=[],slots=[],sel=null,moves=0,done=false,started=0,movesEl=sec.querySelector('.pz-moves'),help=sec.querySelector('.pz-help');
  var img=new Image(),ar=1;img.onload=function(){ar=img.naturalWidth/img.naturalHeight||1;layout()};img.src=src;
  full.style.backgroundImage='url("'+src+'")';
  for(var p=0;p<N;p++){var b=document.createElement('button');b.type='button';b.className='pz-piece';b.dataset.p=p;
    b.style.backgroundImage='url("'+src+'")';board.appendChild(b);pieces.push(b)}
  /* stars for the night sky */
  var st=sec.querySelector('.pz-stars'),r=rng(41),h='';
  for(var k=0;k<110;k++){var sz=(r()*2.2+.8).toFixed(1);h+='<span style="left:'+(r()*100).toFixed(2)+'%;top:'+(r()*100).toFixed(2)+'%;width:'+sz+'px;height:'+sz+'px;animation-delay:-'+(r()*4).toFixed(2)+'s;transition-delay:'+(.4+r()*1.6).toFixed(2)+'s"></span>'}
  st.innerHTML=h;
  function shuffle(){var o=[];for(var i=0;i<N;i++)o.push(i);
    do{for(var j=N-1;j>0;j--){var q=Math.floor(Math.random()*(j+1)),tmp=o[j];o[j]=o[q];o[q]=tmp}}
    while(o.filter(function(v,i){return v===i}).length>Math.floor(N/4));   // keep most pieces out of place
    slots=o}
  function layout(){var W=board.clientWidth,pw=W/n,bw,bh,ox=0,oy=0;
    if(ar>=1){bh=W;bw=W*ar;ox=(bw-W)/2}else{bw=W;bh=W/ar;oy=(bh-W)/2}   // like background-size:cover
    pieces.forEach(function(el,i){var c=i%n,rr=Math.floor(i/n);el.style.backgroundSize=bw+'px '+bh+'px';el.style.backgroundPosition=(-(c*pw+ox))+'px '+(-(rr*pw+oy))+'px'});
    full.style.backgroundSize='cover';place()}
  function place(){slots.forEach(function(pi,s){var el=pieces[pi];if(el.classList.contains('drag'))return;
    el.style.transform='translate('+(s%n)*100+'%,'+Math.floor(s/n)*100+'%)';
    el.setAttribute('aria-label','Piece '+(pi+1)+(pi===s?', in place':'')) })}
  function setMoves(){movesEl.textContent=moves+(moves===1?' move':' moves');
    if(!done&&help.hidden&&(moves>=(n===4?40:18)||(started&&Date.now()-started>45000)))help.hidden=false}
  function select(el){if(sel)sel.classList.remove('sel');sel=el;if(el)el.classList.add('sel')}
  function swapSlots(a,b){if(a===b)return;var t2=slots[a];slots[a]=slots[b];slots[b]=t2;moves++;if(!started)started=Date.now();setMoves();place();check()}
  function slotOf(el){return slots.indexOf(+el.dataset.p)}
  function tap(el){if(done)return;if(!sel){select(el);return}if(sel===el){select(null);return}var a=slotOf(sel),b2=slotOf(el);select(null);swapSlots(a,b2)}
  function check(){if(slots.every(function(v,i){return v===i}))solved()}
  function solved(){done=true;select(null);help.hidden=true;board.classList.add('done');document.body.classList.remove('pz-lock');
    pieces.forEach(function(el){el.disabled=true});
    setTimeout(function(){sec.classList.add('night');sec.dispatchEvent(new Event('pz-solved'))},450)}
  /* pointer: a short press is a tap; moving more than a few pixels drags the piece onto another */
  var drag=null;
  board.addEventListener('pointerdown',function(e){var el=e.target.closest('.pz-piece');if(!el||done)return;
    drag={el:el,x:e.clientX,y:e.clientY,moved:false,id:e.pointerId};el.setPointerCapture(e.pointerId)});
  board.addEventListener('pointermove',function(e){if(!drag||e.pointerId!==drag.id)return;var dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    if(!drag.moved&&Math.hypot(dx,dy)<7)return;
    if(!drag.moved){drag.moved=true;select(null);drag.el.classList.add('drag')}
    var s=slotOf(drag.el),pw=board.clientWidth/n;
    drag.el.style.transform='translate('+((s%n)*pw+dx)+'px,'+(Math.floor(s/n)*pw+dy)+'px) scale(1.06)'});
  function end(e){if(!drag||e.pointerId!==drag.id)return;var d=drag;drag=null;
    if(!d.moved){tap(d.el);return}
    d.el.classList.remove('drag');
    var br=board.getBoundingClientRect(),pw=br.width/n,c=Math.floor((e.clientX-br.left)/pw),rr=Math.floor((e.clientY-br.top)/pw);
    if(c>=0&&c<n&&rr>=0&&rr<n)swapSlots(slotOf(d.el),rr*n+c);else place()}
  board.addEventListener('pointerup',end);board.addEventListener('pointercancel',function(e){if(drag){drag.el.classList.remove('drag');drag=null;place()}});
  board.addEventListener('click',function(e){var el=e.target.closest('.pz-piece');if(el&&e.detail===0)tap(el)});   // keyboard (Enter/Space)
  var peekT;sec.querySelector('.pz-peek').onclick=function(){board.classList.add('peek');clearTimeout(peekT);peekT=setTimeout(function(){board.classList.remove('peek')},1600)};
  help.onclick=function(){help.hidden=true;var i=0;
    (function step(){if(done)return;while(i<N&&slots[i]===i)i++;if(i>=N)return;var j=slots.indexOf(i);var t3=slots[i];slots[i]=slots[j];slots[j]=t3;place();setTimeout(function(){check();if(!done)step()},reduce?0:260)})()};
  sec.querySelector('.pz-again').onclick=function(){sec.dispatchEvent(new Event('pz-reset'));sec.classList.remove('night');board.classList.remove('done');done=false;moves=0;started=0;setMoves();
    pieces.forEach(function(el){el.disabled=false});setTimeout(function(){shuffle();place()},300)};
  if(!G.preview){ try{scrollTo(0,0)}catch(e){} document.body.classList.add('pz-lock'); }   // can't scroll past the puzzle until it's solved
  shuffle();layout();setMoves();addEventListener('resize',layout);initCandles(sec)};

/* ---- after the puzzle: blow out the candles (mic or tap), then a surprise photo ---- */
function candlesHTML(){var z=G.puzzle||{};if(!z.candles)return '';
  var c='';for(var i=0;i<5;i++)c+='<button class="pz-candle" type="button" aria-label="Blow out candle '+(i+1)+'"><i class="flame"></i><i class="smoke"></i></button>';
  return '<div class="pz-party"><div class="pz-cakegroup">'+
    '<div class="pz-pop"><p class="pz-wish hand">'+t(z.wish||'Make a wish, then blow out the candles')+'</p>'+
      '<div class="pz-acts"><button class="pz-btn pz-mic" type="button">🎤 Blow into the mic</button><button class="pz-btn pz-tap" type="button">Tap to blow</button></div>'+
      '<span class="pz-meter" hidden><i></i></span><small class="pz-hint" aria-live="polite"></small></div>'+
    '<div class="pz-cake" role="group" aria-label="Birthday cake"><div class="pz-candles">'+c+'</div><div class="pz-tier top"></div><div class="pz-tier bottom"></div><div class="pz-plate"></div></div>'+
    '</div><figure class="pz-surprise"><img alt="" src="'+(z.surprise||ph(1))+'"><figcaption class="hand">'+t(z.caption||'')+'</figcaption></figure>'+
    '<div class="pz-confetti" aria-hidden="true"></div></div>'}
function initCandles(sec){
  var party=sec.querySelector('.pz-party');if(!party)return;
  var cake=party.querySelector('.pz-cake'),candles=[].slice.call(party.querySelectorAll('.pz-candle')),hint=party.querySelector('.pz-hint'),
      meter=party.querySelector('.pz-meter'),bar=meter.querySelector('i'),mic=null,timers=[];
  function later(fn,ms){timers.push(setTimeout(fn,ms))}
  function lit(){return candles.filter(function(c){return !c.classList.contains('out')})}
  function blow(c){if(c.classList.contains('out'))return;c.classList.add('out');c.setAttribute('aria-label','Candle blown out');if(!lit().length)allOut()}
  function stopMic(){if(!mic)return;try{mic.stream.getTracks().forEach(function(tr){tr.stop()});mic.ctx.close()}catch(e){}cancelAnimationFrame(mic.raf);mic=null;meter.hidden=true;cake.classList.remove('wind')}
  function allOut(){stopMic();sec.classList.add('blown');hint.textContent='';
    later(function(){confetti()},350);later(function(){sec.classList.add('surprise')},1700)}
  function confetti(){var box=party.querySelector('.pz-confetti'),cols=['#ff7a9c','#ffc24f','#7fc8ff','#9be3b0','#c79bff','#fff'],h='';
    for(var i=0;i<70;i++){var x=(Math.random()*2-1)*260,y=-(120+Math.random()*220),d=(1.6+Math.random()*1.2).toFixed(2);
      h+='<i style="--x:'+x.toFixed(0)+'px;--y:'+y.toFixed(0)+'px;--r:'+(Math.random()*720-360).toFixed(0)+'deg;background:'+cols[i%6]+';animation-duration:'+d+'s;animation-delay:'+(Math.random()*.15).toFixed(2)+'s"></i>'}
    box.innerHTML=h;later(function(){box.innerHTML=''},3200)}
  candles.forEach(function(c){c.onclick=function(){blow(c)}});
  party.querySelector('.pz-tap').onclick=function(){lit().forEach(function(c,i){later(function(){blow(c)},i*140)})};
  party.querySelector('.pz-mic').onclick=async function(){
    if(mic)return;
    if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia){hint.textContent="This browser can't use the microphone. Tap the candles instead.";return}
    hint.textContent='Allow the microphone, then blow…';
    /* create the audio context inside the tap, before waiting for permission, or browsers start it paused (silent) */
    var AC=window.AudioContext||window.webkitAudioContext,ctx=new AC();
    try{var stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:false,autoGainControl:false}})}
    catch(e){try{ctx.close()}catch(x){}hint.textContent="No microphone? Tap the candles instead.";return}
    try{await ctx.resume()}catch(e){}
    var an=ctx.createAnalyser();an.fftSize=1024;
    ctx.createMediaStreamSource(stream).connect(an);
    /* a blow is a sustained rush of noise clearly louder than the room: listen to the room for half a second first,
       then react to anything well above it that lasts ~100 ms (adapts to quiet mics and to the song playing nearby) */
    var data=new Float32Array(an.fftSize),loud=0,lastOut=0,started=performance.now(),amb=0,calN=0,thr=.05;
    mic={stream:stream,ctx:ctx,raf:0};meter.hidden=false;hint.textContent='Getting ready…';
    (function listen(n){if(!mic)return;an.getFloatTimeDomainData(data);var s=0;for(var i=0;i<data.length;i++)s+=data[i]*data[i];
      var rms=Math.sqrt(s/data.length);
      if(n-started<500){amb+=rms;calN++;mic.raf=requestAnimationFrame(listen);return}
      if(calN){amb=amb/calN;calN=0;hint.textContent='Blow now! 🌬️'}
      thr=Math.max(.045,Math.min(.2,amb*4));                 // capped, in case they started blowing while it was listening to the room
      if(rms<thr*.5)amb=amb*.97+rms*.03;                     // keep tracking the room while it's quiet
      bar.style.width=Math.min(100,rms/thr*70)+'%';
      loud=rms>thr?loud+1:Math.max(0,loud-2);cake.classList.toggle('wind',rms>thr*.6);
      if(loud>=6&&n-lastOut>170){var l=lit();if(l.length){blow(l[Math.floor(Math.random()*l.length)]);lastOut=n}}
      if(mic&&n-started>12000&&lit().length===candles.length)hint.textContent="Can't hear you? Blow closer, or tap the candles.";
      if(mic)mic.raf=requestAnimationFrame(listen)})(performance.now())};
  sec.addEventListener('pz-solved',function(){later(function(){sec.classList.add('cake');
      later(function(){var r=party.getBoundingClientRect();if(r.top>innerHeight*.6)party.scrollIntoView({behavior:reduce?'auto':'smooth',block:'center'})},400)},3000)});
  sec.addEventListener('pz-reset',function(){timers.forEach(clearTimeout);timers=[];stopMic();sec.classList.remove('cake','blown','surprise');
    candles.forEach(function(c,i){c.classList.remove('out');c.setAttribute('aria-label','Blow out candle '+(i+1))});hint.textContent='';party.querySelector('.pz-confetti').innerHTML=''})}

/* ---- happy birthday ---- */
B.birthday=function(){var b=G.birthday;return '<section id="s-birthday" class="s-bday" aria-label="Happy birthday"><div class="bday-text"><p class="bday-date">'+t(b.date)+'</p><h1 class="bday-h display"><span class="l1">'+t(b.first)+'</span><span class="l2">'+t(b.second)+'</span><span class="nm">'+esc(NAME)+'</span></h1><div class="bday-rule"></div><p class="bday-wish">'+t(b.wish)+'</p></div><div class="ribbon" aria-hidden="true"></div></section>'};
I.birthday=function(sec){
  var layer=sec.querySelector('.ribbon'),NS='http://www.w3.org/2000/svg';
  var svg=document.createElementNS(NS,'svg');svg.setAttribute('style','position:absolute;width:0;height:0');
  var path=document.createElementNS(NS,'path');
  path.setAttribute('d','M -90 505 C 120 510, 300 495, 430 450 C 560 405, 655 330, 645 230 C 635 130, 520 100, 470 170 C 420 245, 475 360, 605 400 C 735 440, 880 300, 1090 205');
  svg.appendChild(path);layer.appendChild(svg);
  var L=path.getTotalLength(),N=Math.max(24,Math.min(32,((G.photos&&G.photos.length)||PLACEHOLDERS.length)*2)),tiles=[];
  for(var i=0;i<N;i++){var d=document.createElement('div');d.className='tile';d.innerHTML='<img alt="" src="'+ph(i)+'">';layer.appendChild(d);tiles.push(d)}
  var w,h,size,off=0,last=0,vis=false,paused=false;
  function measure(){w=layer.clientWidth;h=layer.clientHeight;size=Math.max(40,Math.min(78,w*.056));layer.style.setProperty('--t',size+'px')}
  function place(){var sx=w/1000,sy=h/600;
    for(var i=0;i<N;i++){var s=(i*L/N+off)%L,p=path.getPointAtLength(s),q=path.getPointAtLength(Math.min(L,s+3));
      var a=Math.atan2((q.y-p.y)*sy,(q.x-p.x)*sx);
      tiles[i].style.transform='translate('+(p.x*sx-size/2)+'px,'+(p.y*sy-size/2)+'px) rotate('+a+'rad)'}}
  var running=false,fLast=0;
  function loop(n){if(!vis){running=false;return}requestAnimationFrame(loop);if(n-fLast<FRAME)return;fLast=n;if(!paused&&!reduce){off=(off+(n-(last||n))*.028)%L;place()}last=n}
  function remeasure(){measure();place()}
  remeasure();addEventListener('resize',remeasure);
  try{new ResizeObserver(remeasure).observe(layer)}catch(e){}   // the section starts hidden behind the puzzle lock; re-place once it has a real size
  /* preview: hover a photo (tap on phones) to see it larger and in colour; the ribbon pauses meanwhile */
  var pop=document.createElement('div');pop.className='rib-pop';pop.setAttribute('aria-hidden','true');pop.innerHTML='<img alt="">';sec.appendChild(pop);
  var popImg=pop.querySelector('img'),current=null,pinned=false;
  function show(t){
    if(current&&current!==t)current.classList.remove('on');
    current=t;paused=true;t.classList.add('on');popImg.src=t.querySelector('img').src;popImg.style.objectPosition=foc(popImg.getAttribute('src'));
    var sr=sec.getBoundingClientRect(),tr=t.getBoundingClientRect(),W=Math.max(150,Math.min(250,sr.width*.2));
    pop.style.width=W+'px';
    var H=pop.offsetHeight,cx=tr.left-sr.left+tr.width/2,below=false;
    var x=Math.max(12,Math.min(sr.width-W-12,cx-W/2)),y=tr.top-sr.top-H-14;
    if(y<12){y=tr.bottom-sr.top+14;below=true}             // no room above: open below the photo
    pop.style.left=x+'px';pop.style.top=y+'px';
    pop.style.transformOrigin=(cx-x)+'px '+(below?'0':'100%');
    pop.classList.add('on')}
  function hide(){if(current)current.classList.remove('on');current=null;pinned=false;paused=false;pop.classList.remove('on')}
  tiles.forEach(function(t){
    t.addEventListener('pointerenter',function(e){if(e.pointerType==='mouse'&&!pinned)show(t)});
    t.addEventListener('pointerleave',function(e){if(e.pointerType==='mouse'&&!pinned)hide()});
    t.addEventListener('click',function(e){e.stopPropagation();if(pinned&&current===t){hide();return}show(t);pinned=true})});
  document.addEventListener('click',function(e){if(pinned&&!e.target.closest('.tile'))hide()});
  addEventListener('keydown',function(e){if(e.key==='Escape'&&current)hide()});
  onVisible(sec,function(v){vis=v;if(v&&!running){running=true;last=0;requestAnimationFrame(loop)}})};

/* ---- polaroids ---- */
var FLOW=[['#f7a8c4','#f2c14e'],['#ffcfae','#e0703f'],['#cbb8f4','#ffd977'],['#fffaf2','#f2a20c'],['#ff8fa3','#ffe3a3'],['#ffe27a','#c9792a']];
function flower(x,y,s,c,rot){var p='';for(var i=0;i<5;i++)p+='<ellipse cx="0" cy="-8.5" rx="5.8" ry="9" transform="rotate('+(i*72)+')" fill="'+c[0]+'" stroke="rgba(120,60,60,.18)" stroke-width=".6"/>';
  return '<g transform="translate('+x+' '+y+') rotate('+(rot||0)+') scale('+s+')">'+p+'<circle r="4.4" fill="'+c[1]+'"/><circle r="1.6" cx="-1.2" cy="-1.2" fill="rgba(255,255,255,.55)"/></g>'}
function leaf(x,y,rot,s){return '<ellipse cx="'+x+'" cy="'+y+'" rx="'+(11*s)+'" ry="'+(4.6*s)+'" transform="rotate('+rot+' '+x+' '+y+')" fill="'+(rot%2?'#7fa865':'#6a9556')+'"/>'}
function sprig(seed){var r=rng(seed),h='',c1=FLOW[seed%FLOW.length],c2=FLOW[(seed+2)%FLOW.length],c3=FLOW[(seed+4)%FLOW.length];
  var tips=[[38+r()*10,72],[100+r()*10,58],[70+r()*8,22]];
  tips.forEach(function(tp){var mx=(70+tp[0])/2+(r()*20-10);h+='<path d="M70 222 Q'+mx+' '+(tp[1]+70)+' '+tp[0]+' '+tp[1]+'" stroke="#6a9556" stroke-width="2.4" fill="none" stroke-linecap="round"/>';
    h+=leaf((70+tp[0])/2+(tp[0]<70?-6:6),(tp[1]+222)/2,tp[0]<70?-35:35,1.1)});
  h+=leaf(62,190,-48,1)+leaf(80,176,44,1);
  h+=flower(tips[0][0],tips[0][1],1.25,c1,r()*60)+flower(tips[1][0],tips[1][1],1.05,c2,r()*60)+flower(tips[2][0],tips[2][1],1.45,c3,r()*60);
  h+='<circle cx="'+(tips[0][0]+16)+'" cy="'+(tips[0][1]+30)+'" r="4" fill="'+c2[0]+'"/><circle cx="'+(tips[1][0]-14)+'" cy="'+(tips[1][1]+34)+'" r="3.4" fill="'+c1[0]+'"/>';
  return '<svg viewBox="0 0 140 225" aria-hidden="true">'+h+'</svg>'}
function bloom(seed){var c=FLOW[seed%FLOW.length],d=FLOW[(seed+3)%FLOW.length];
  return '<svg viewBox="0 0 70 56" aria-hidden="true">'+leaf(20,40,-30,1)+leaf(50,42,25,1)+flower(24,26,1.1,c,10)+flower(46,22,.85,d,40)+'<circle cx="38" cy="42" r="3" fill="'+d[0]+'"/></svg>'}
var BFLY=[['#ff9eb5','#ffd0dc'],['#ffb347','#ffdc9a'],['#8fb8ff','#cfe0ff'],['#c79bff','#e6d4ff'],['#7fd1b9','#c4f0e2'],['#ff7b6b','#ffc0a8']];
function butterfly(c){var wing='<path d="M0 -1 C-7 -21 -29 -27 -27 -9 C-26 2 -12 4 0 1Z" fill="'+c[0]+'" stroke="#3a2a3a" stroke-width=".9"/><path d="M0 1 C-10 3 -23 11 -17 20 C-11 25 -3 14 0 3Z" fill="'+c[1]+'" stroke="#3a2a3a" stroke-width=".9"/><circle cx="-17" cy="-11" r="2.6" fill="#fff" opacity=".8"/><circle cx="-10" cy="12" r="1.8" fill="#fff" opacity=".7"/>';
  return '<svg viewBox="-30 -26 60 52" aria-hidden="true"><g class="wing">'+wing+'</g><g transform="scale(-1 1)"><g class="wing">'+wing+'</g></g><ellipse rx="1.9" ry="10" fill="#2b2230"/><path d="M-.5 -9 Q-4 -18 -7 -21 M.5 -9 Q4 -18 7 -21" stroke="#2b2230" stroke-width=".9" fill="none" stroke-linecap="round"/></svg>'}
B.polaroids=function(){var p=G.polaroids,r=rng(11),caps=p.items.length?p.items:[''],h='',deco='';
  caps.forEach(function(c,i){var bl=p.flowers&&i%2===0?'<span class="pol-bloom '+(i%4===0?'tr':'bl')+'">'+bloom(i+1)+'</span>':'';
    h+='<figure class="pol" style="--r:'+((r()*12-6).toFixed(1))+'deg">'+bl+'<img alt="" src="'+pickAt(p.pics,i)+'"><figcaption class="hand">'+t(c)+'</figcaption></figure>'});
  if(p.flowers){[['left:-14px;bottom:-12px',-14,1],['right:-14px;bottom:-12px',14,2],['left:-30px;top:-20px',156,3],['right:-30px;top:-20px',-156,4],['left:-24px;top:42%',62,5],['right:-24px;top:50%',-62,6]].forEach(function(o,i){
    deco+='<div class="sprig" style="'+o[0]+';--rot:'+o[1]+'deg;animation-delay:-'+(i*1.3).toFixed(1)+'s">'+sprig(o[2])+'</div>'})}
  return '<section id="s-polaroids" class="s-pol" aria-label="Polaroid wall">'+deco+'<h2 class="pol-title display">'+t(p.title)+'</h2><p class="pol-sub">Drag them around.</p><div class="pol-board">'+h+'</div>'+(p.butterflies?'<div class="bfly-layer" aria-hidden="true"></div>':'')+'</section>'};
I.polaroids=function(sec){var z=10;
  sec.querySelectorAll('.pol').forEach(function(el){var x=0,y=0,sx,sy,on=false;
    el.addEventListener('pointerdown',function(e){on=true;sx=e.clientX-x;sy=e.clientY-y;el.setPointerCapture(e.pointerId);el.classList.add('drag');el.style.zIndex=++z});
    el.addEventListener('pointermove',function(e){if(!on)return;x=e.clientX-sx;y=e.clientY-sy;el.style.setProperty('--x',x+'px');el.style.setProperty('--y',y+'px')});
    function up(){on=false;el.classList.remove('drag')}
    el.addEventListener('pointerup',up);el.addEventListener('pointercancel',up)});
  var layer=sec.querySelector('.bfly-layer');if(!layer)return;
  /* butterflies: wander between random spots and polaroid corners, rest a moment, and flutter away from the pointer */
  var n=Math.max(1,Math.min(14,+G.polaroids.count||7)),r=rng(77),W=0,H=0,bs=[],px=null,py=null,vis=false,last=0,placed=false,running=false;
  function spread(b){b.x=r()*W;b.y=80+r()*Math.max(40,H-160);pickTarget(b);if(reduce)draw(b,0)}
  function size(){W=sec.clientWidth;H=sec.clientHeight;if(!placed&&W>0&&H>0){placed=true;bs.forEach(spread)}}
  size();addEventListener('resize',size);
  try{new ResizeObserver(size).observe(sec)}catch(e){}   // the section starts hidden behind the puzzle lock; spread them once it has a real size
  function pickTarget(b){var pols=sec.querySelectorAll('.pol');
    if(pols.length&&Math.random()<.45){var sr=sec.getBoundingClientRect(),pr=pols[Math.floor(Math.random()*pols.length)].getBoundingClientRect();
      b.tx=pr.left-sr.left+pr.width*(.15+Math.random()*.7);b.ty=pr.top-sr.top+6;b.land=true}
    else{b.tx=40+Math.random()*(W-80);b.ty=60+Math.random()*(H-120);b.land=false}}
  for(var i=0;i<n;i++){var el=document.createElement('div');el.className='bfly';el.style.setProperty('--b',(W<600?38+r()*14:48+r()*22).toFixed(0)+'px');
    el.innerHTML=butterfly(BFLY[i%BFLY.length]);el.querySelectorAll('.wing').forEach(function(w){w.style.animationDelay='-'+(r()*.2).toFixed(2)+'s'});
    layer.appendChild(el);var b={el:el,half:parseFloat(el.style.getPropertyValue('--b'))/2,x:placed?r()*W:0,y:placed?80+r()*(H-160):0,a:r()*6.28,v:1.2+r()*.8,rest:0,ph:r()*6.28};pickTarget(b);bs.push(b)}
  function draw(b,t){var bob=b.rest?0:Math.sin(t/260+b.ph)*5;var deg=b.rest?(b.restDeg||0):b.a*57.3+90;
    b.el.style.transform='translate('+(b.x-b.half).toFixed(1)+'px,'+(b.y-b.half+bob).toFixed(1)+'px) rotate('+deg.toFixed(1)+'deg)'}
  if(reduce){bs.forEach(function(b){b.rest=1;b.restDeg=(Math.random()*40-20);b.el.classList.add('rest');draw(b,0)});return}
  sec.addEventListener('pointermove',function(e){var sr=sec.getBoundingClientRect();px=e.clientX-sr.left;py=e.clientY-sr.top});
  sec.addEventListener('pointerleave',function(){px=py=null});
  var bLast=0;
  function loop(t){if(!vis){running=false;return}requestAnimationFrame(loop);if(t-bLast<FRAME)return;var dt=Math.min(50,t-(last||t))/16.7;last=t;bLast=t;
    bs.forEach(function(b){
      var fleeing=px!==null&&Math.hypot(b.x-px,b.y-py)<110;
      if(b.rest>0&&!fleeing){b.rest-=dt;if(b.rest<=0){b.rest=0;b.el.classList.remove('rest');pickTarget(b)}draw(b,t);return}
      if(b.rest>0){b.rest=0;b.el.classList.remove('rest')}
      var want;
      if(fleeing){want=Math.atan2(b.y-py,b.x-px);b.v=Math.min(4.2,b.v+.25*dt)}
      else{var dx=b.tx-b.x,dy=b.ty-b.y,d=Math.hypot(dx,dy);want=Math.atan2(dy,dx)+Math.sin(t/420+b.ph)*.6;b.v+=((d<80?.8:1.7)-b.v)*.04*dt;
        if(d<12){if(b.land||Math.random()<.3){b.rest=90+Math.random()*120;b.restDeg=Math.random()*50-25;b.el.classList.add('rest')}else pickTarget(b)}}
      var diff=Math.atan2(Math.sin(want-b.a),Math.cos(want-b.a));b.a+=diff*(fleeing?.25:.06)*dt;
      b.x+=Math.cos(b.a)*b.v*dt;b.y+=Math.sin(b.a)*b.v*dt;
      if(b.x<-30||b.x>W+30||b.y<-30||b.y>H+30){b.x=Math.max(-30,Math.min(W+30,b.x));b.y=Math.max(-30,Math.min(H+30,b.y));pickTarget(b)}
      draw(b,t)})}
  bs.forEach(function(b){draw(b,0)});onVisible(sec,function(v){vis=v;if(v&&!running){running=true;last=0;bLast=0;requestAnimationFrame(loop)}})};

/* ---- sketchbook ---- */
var STICK=['🌸','⭐','🎀','🍒','🦋','💌','🌷','✨','🍓','🐱','🧸','💐'];
var PAPERS=['paper-lined','paper-grid','paper-kraft','paper-dots'];
var LAYOUTS=[
  {p:[[8,7,44,-5],[47,40,42,4]],q:[6,70,46,-2],s:[[72,8],[34,52]]},
  {p:[[32,6,50,3],[54,56,36,-6]],q:[7,58,48,2],s:[[8,9],[82,46]]},
  {p:[[9,28,40,-3],[52,10,40,5]],q:[44,72,50,-3],s:[[14,7],[62,58]]}];
B.sketchbook=function(){var s=G.sketchbook,quotes=s.items.length?s.items:['always you'],r=rng(5),PAGES=Math.max(2,Math.min(12,+s.pages||6)),LEAVES=PAGES/2+1,faces=[],SP=s.photos||{};
  function sp(k){return SP[k]||ph(k)}
  faces.push('<div class="face cover'+(s.cover?' has-photo':'')+'">'+(s.cover?'<div class="sk-photo cover-ph"><span class="sk-tape"></span><img alt="" src="'+s.cover+'"></div>':'')+'<div class="label"><h3 class="hand">'+t(s.title)+'</h3><p>for '+esc(NAME)+'</p></div><span class="sk-sticker" style="left:8%;top:8%">🍒</span><span class="sk-sticker" style="right:10%;bottom:10%">⭐</span></div>');
  var pi=0;
  for(var f=1;f<LEAVES*2-1;f++){var L=LAYOUTS[(f-1)%3],h='';
    L.p.forEach(function(a){h+='<div class="sk-photo" style="left:'+a[0]+'%;top:'+a[1]+'%;width:'+a[2]+'%;transform:rotate('+a[3]+'deg)"><span class="sk-tape"></span><img alt="" src="'+sp(pi++)+'"></div>'});
    var q=L.q;h+='<div class="sk-quote hand" style="left:'+q[0]+'%;top:'+q[1]+'%;width:'+q[2]+'%;transform:rotate('+q[3]+'deg)">'+t(quotes[(f-1)%quotes.length])+'</div>';
    L.s.forEach(function(p){h+='<span class="sk-sticker" style="left:'+p[0]+'%;top:'+p[1]+'%;transform:rotate('+Math.round(r()*40-20)+'deg)">'+STICK[Math.floor(r()*STICK.length)]+'</span>'});
    faces.push('<div class="face '+PAPERS[(f-1)%PAPERS.length]+'">'+h+'</div>')}
  faces.push('<div class="face paper-dots sk-end"><div class="hand">to be continued…<br>♥</div></div>');
  var leaves='';for(var l=0;l<LEAVES;l++){leaves+='<div class="leaf" style="z-index:'+(LEAVES-l)+'">'+faces[l*2]+faces[l*2+1].replace('class="face','class="face back')+'</div>'}
  var spiral='';for(var k=0;k<18;k++)spiral+='<i></i>';
  var fl='',rr=rng(23);for(var j=0;j<9;j++){fl+='<img class="floaty" alt="" src="'+sp(j+3)+'" style="left:'+(rr()*92).toFixed(1)+'%;top:'+(rr()*86).toFixed(1)+'%;animation-delay:-'+(rr()*9).toFixed(1)+'s">'}
  return '<section id="s-sketchbook" class="s-sketch" aria-label="Sketchbook">'+fl+'<div class="sk-wrap"><div class="sk-head"><h2 class="display">'+t(s.title)+'</h2><p>Tap a page to turn it.</p></div><div class="book closed" tabindex="0" aria-label="Sketchbook, use arrow keys to turn pages">'+leaves+'<div class="spiral">'+spiral+'</div></div><div class="sk-ctrl"><button class="prev">Previous page</button><button class="next">Next page</button></div></div></section>'};
I.sketchbook=function(sec){var book=sec.querySelector('.book'),leaves=[].slice.call(book.querySelectorAll('.leaf')),n=leaves.length,p=0,prev=sec.querySelector('.prev'),next=sec.querySelector('.next');
  var turning=-1,settle=null;
  function render(){leaves.forEach(function(l,i){var f=i<p;l.classList.toggle('flipped',f);
      /* right stack: lower index on top; left stack: higher index on top; the turning leaf stays above both until it lands */
      l.style.zIndex=i===turning?n*3:(f?i+1:n-i)});
    book.classList.toggle('closed',p===0);book.classList.toggle('ended',p===n);prev.disabled=p===0;next.disabled=p===n}
  function go(d){var np=Math.max(0,Math.min(n,p+d));if(np===p)return;
    var leaf=leaves[d>0?p:np];turning=d>0?p:np;p=np;render();
    function land(e){if(e&&(e.target!==leaf||e.propertyName!=='transform'))return;leaf.removeEventListener('transitionend',land);clearTimeout(settle);if(turning===leaves.indexOf(leaf)){turning=-1;render()}}
    clearTimeout(settle);
    if(reduce){land()}else{leaf.addEventListener('transitionend',land);settle=setTimeout(land,3000)}}
  book.addEventListener('click',function(e){var b=book.getBoundingClientRect(),mid=b.left+b.width/2;
    if(p===0)return go(1);if(p===n)return go(-1);go(e.clientX>=mid?1:-1)});
  book.addEventListener('keydown',function(e){if(e.key==='ArrowRight'){go(1);e.preventDefault()}if(e.key==='ArrowLeft'){go(-1);e.preventDefault()}});
  prev.onclick=function(){go(-1)};next.onclick=function(){go(1)};render()};

/* ---- galaxy ---- */
/* ---- astronaut couple: float through the galaxy holding hands; faces come from a photo chosen in the builder ---- */
function astronautSVG(mirror){
  return '<svg class="astro-svg" viewBox="0 0 120 170"'+(mirror?' style="transform:scaleX(-1)"':'')+' aria-hidden="true">'+
    '<rect x="26" y="64" width="68" height="56" rx="16" fill="#b9c3d6"/>'+                                    // backpack
    '<path d="M40 112 Q36 138 42 156" stroke="#eef1f8" stroke-width="18" stroke-linecap="round" fill="none"/>'+ // legs
    '<path d="M80 112 Q86 136 82 154" stroke="#e4e8f2" stroke-width="18" stroke-linecap="round" fill="none"/>'+
    '<ellipse cx="43" cy="158" rx="11" ry="7" fill="#8f9ab3"/><ellipse cx="82" cy="156" rx="11" ry="7" fill="#8f9ab3"/>'+
    '<path d="M36 78 Q20 92 18 110" stroke="#e4e8f2" stroke-width="14" stroke-linecap="round" fill="none"/>'+    // arm down
    '<circle cx="18" cy="112" r="7.5" fill="#8f9ab3"/>'+
    '<rect x="30" y="66" width="60" height="58" rx="20" fill="#f7f8fc"/>'+                                     // torso
    '<rect x="46" y="84" width="28" height="18" rx="5" fill="#dde3ee"/>'+
    '<circle cx="53" cy="93" r="3" fill="#ff7a9c"/><circle cx="61" cy="93" r="3" fill="#ffc24f"/><circle cx="69" cy="93" r="3" fill="#7fc8ff"/>'+
    '<path d="M84 78 Q102 80 114 88" stroke="#f1f3f9" stroke-width="14" stroke-linecap="round" fill="none"/>'+   // arm reaching out
    '<circle cx="114" cy="88" r="7.5" fill="#8f9ab3"/>'+
    '<circle cx="60" cy="40" r="35" fill="#fbfcff" stroke="#cfd6e4" stroke-width="3"/>'+                       // helmet
    '<circle cx="60" cy="42" r="26.5" fill="#1b2140"/>'+
    '<rect x="57" y="1" width="6" height="9" rx="3" fill="#cfd6e4"/><circle cx="60" cy="2" r="3.5" fill="#ff7a9c"/>'+
    '</svg>'}
function astroCount(){var g=G.galaxy||{};return Math.max(0,Math.min(2,+g.astroCount||0))}
function astroHTML(){var n=astroCount();if(!n)return '';
  var oval=(G.galaxy.faceShape==='oval')?' oval':'';
  var one=function(i){return '<div class="astro a'+i+'">'+astronautSVG(i===1)+'<div class="astro-face'+((G.galaxy.astroPhoto)?'':' glass')+oval+'" data-i="'+i+'"></div></div>'};
  return '<div class="astro-layer" aria-hidden="true"><div class="astro-couple n'+n+'">'+one(0)+(n>1?one(1)+'<div class="astro-heart">♥</div>':'')+'</div></div>'}
/* place face circle {x,y,r} (fractions of the photo; r relative to its width) inside a round visor of any size */
function faceCSS(el,f,aspect){var r=Math.max(.02,Math.min(.5,+f.r||.12)),x=+f.x,y=+f.y,a=aspect||1;
  var dx=2*r-1,dy=2*r-a;if(Math.abs(dy)<1e-3)dy=1e-3;
  el.style.backgroundSize=(100/(2*r))+'% auto';
  el.style.backgroundPosition=((r-x)/dx*100)+'% '+((r-y*a)/dy*100)+'%'}
function initAstro(sec){
  var layer=sec.querySelector('.astro-layer');if(!layer)return;
  var g=G.galaxy,src=g.astroPhoto,faces=g.astroFaces||[];
  if(src){var im=new Image();im.onload=function(){var a=im.naturalHeight/im.naturalWidth||1;
      layer.querySelectorAll('.astro-face').forEach(function(el){var f=faces[+el.dataset.i]||{x:.5,y:.4,r:.15};
        el.style.backgroundImage='url("'+src+'")';faceCSS(el,f,a)})};im.src=src}
  /* they orbit the photo sphere: behind it across the top, in front of it (and a little bigger) across the bottom */
  var couple=layer.querySelector('.astro-couple'),vis=false,t0=performance.now(),front=null;
  function place(t){var W=layer.clientWidth,H=layer.clientHeight,cw=couple.offsetWidth,ch=couple.offsetHeight,R=Math.min(W*.36,H*.3);
    var rx=Math.max(0,Math.min(W/2-cw/2-6,R+cw*.7)),ry=Math.max(0,Math.min(H*.44-ch/2-6,R*.78+ch*.45));
    var th=t*.12+2.2,s=Math.sin(th),k=.84+.16*(s+1)/2,bob=Math.sin(t*1.3)*6,rot=7*Math.sin(t*.35)-6*Math.cos(th);
    var x=W/2+rx*Math.cos(th)-cw/2,y=H*.56+ry*s-ch/2+bob;
    couple.style.transform='translate('+x.toFixed(1)+'px,'+y.toFixed(1)+'px) rotate('+rot.toFixed(2)+'deg) scale('+k.toFixed(3)+')';
    var f=s>0;if(f!==front){front=f;layer.classList.toggle('front',f)}}
  var aRunning=false,aLast=0;
  function frame(n){if(!vis){aRunning=false;return}requestAnimationFrame(frame);if(n-aLast<FRAME)return;aLast=n;place((n-t0)/1000)}
  if(reduce){requestAnimationFrame(function(){place(10.5)});addEventListener('resize',function(){place(10.5)});return}
  onVisible(sec,function(v){vis=v;if(v&&!aRunning){aRunning=true;requestAnimationFrame(frame)}})}
B.galaxy=function(){var g=G.galaxy,names=g.items.length?g.items:[NAME],h='';
  names.forEach(function(nm,i){h+='<button class="gcard" data-i="'+i+'" aria-label="Open '+t(nm)+'"><img alt="" src="'+pickAt(g.pics,i)+'"><span>'+t(nm)+'</span></button>'});
  return '<section id="s-galaxy" class="s-galaxy" aria-label="Photo galaxy"><canvas class="stars"></canvas>'+astroHTML()+'<div class="gal-head"><h2 class="display">'+t(g.title)+'</h2><p>Drag to spin. Tap a card to open it.</p></div><div class="sphere">'+h+'</div><div class="lightbox" hidden><button class="lb-close">Close</button><figure><img alt=""><figcaption></figcaption></figure></div></section>'};
I.galaxy=function(sec){
  initAstro(sec);
  var cv=sec.querySelector('.stars'),ctx=cv.getContext('2d'),stars=[],vis=false,r=rng(99);
  for(var i=0;i<150;i++)stars.push([r(),r(),r()*1.4+.2,r()*6.28]);
  var cards=[].slice.call(sec.querySelectorAll('.gcard')),n=cards.length,pts=[];
  cards.forEach(function(c,i){var y=n===1?0:1-(i/(n-1))*2,rad=Math.sqrt(1-y*y),th=i*2.399963;pts.push([Math.cos(th)*rad,y,Math.sin(th)*rad])});
  var rx=-.25,ry=0,vx=0,vy=0,drag=false,moved=0,lx,ly,W,H,R;
  function size(){W=sec.clientWidth;H=sec.clientHeight;var d=Math.min(2,devicePixelRatio||1);cv.width=W*d;cv.height=H*d;ctx.setTransform(d,0,0,d,0,0);R=Math.min(W*.36,H*.3);sec.style.setProperty('--c',Math.max(70,Math.min(130,R*.42))+'px')}
  /* shooting stars: streak diagonally with a glowing head and a fading tail */
  var shots=[],nextShot=0,lastT=0,SHOOT=G.galaxy.shooting!==false&&!reduce;
  function spawn(){var a=Math.PI*(.13+Math.random()*.14);
    shots.push({x:W*(.25+Math.random()*.85),y:-20+Math.random()*H*.45,a:a,v:.7+Math.random()*.5,len:Math.min(420,W*.2+Math.random()*W*.14),life:0,max:1000+Math.random()*700,w:1.8+Math.random()*1.4})}
  function shoot(n){var dt=lastT?Math.min(50,n-lastT):16;lastT=n;
    if(n>nextShot){spawn();if(Math.random()<.22)spawn();nextShot=n+800+Math.random()*2200}
    shots=shots.filter(function(s){return s.life<s.max});
    shots.forEach(function(s){s.life+=dt;s.x-=Math.cos(s.a)*s.v*dt;s.y+=Math.sin(s.a)*s.v*dt;
      var k=s.life/s.max,al=k<.12?k/.12:Math.max(0,1-(k-.12)/.88),tl=s.len*(k<.2?.4+k*3:1);
      var tx=s.x+Math.cos(s.a)*tl,ty=s.y-Math.sin(s.a)*tl,g=ctx.createLinearGradient(s.x,s.y,tx,ty);
      g.addColorStop(0,'rgba(255,255,255,'+al+')');g.addColorStop(.12,'rgba(225,232,255,'+(al*.85)+')');g.addColorStop(.45,'rgba(170,190,255,'+(al*.35)+')');g.addColorStop(1,'rgba(140,160,255,0)');
      ctx.strokeStyle=g;ctx.lineWidth=s.w;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(s.x,s.y);ctx.lineTo(tx,ty);ctx.stroke();
      var h=ctx.createRadialGradient(s.x,s.y,0,s.x,s.y,7*s.w);h.addColorStop(0,'rgba(255,255,255,'+al+')');h.addColorStop(1,'rgba(180,200,255,0)');
      ctx.fillStyle=h;ctx.beginPath();ctx.arc(s.x,s.y,7*s.w,0,6.283);ctx.fill()})}
  function draw(n){ctx.clearRect(0,0,W,H);stars.forEach(function(s){ctx.globalAlpha=reduce?.7:.35+.65*Math.abs(Math.sin(n/900+s[3]));ctx.fillStyle='#fff';ctx.fillRect(s[0]*W,s[1]*H,s[2],s[2])});ctx.globalAlpha=1;
    if(SHOOT&&n)shoot(n);
    var cy=Math.cos(ry),sy=Math.sin(ry),cx=Math.cos(rx),sx=Math.sin(rx);
    pts.forEach(function(p,i){var x=p[0]*cy+p[2]*sy,z=-p[0]*sy+p[2]*cy,y=p[1]*cx-z*sx;z=p[1]*sx+z*cx;
      var k=.62+.38*(z+1)/2,c=cards[i];c.style.transform='translate(-50%,-50%) translate3d('+(x*R).toFixed(1)+'px,'+(y*R).toFixed(1)+'px,0) scale('+k.toFixed(3)+')';
      c.style.zIndex=Math.round(100+z*100);c.style.opacity=(.3+.7*(z+1)/2).toFixed(2);c.style.filter=z<-.2?'blur(1px)':'none'})}
  var running=false,gLast=0;
  function loop(n){if(!vis){running=false;return}requestAnimationFrame(loop);if(!drag&&n-gLast<FRAME)return;gLast=n;if(!drag){vy*=.95;vx*=.95;ry+=vy+(reduce?0:.0022);rx+=vx;rx=Math.max(-1.1,Math.min(1.1,rx))}draw(n)}
  var sph=sec.querySelector('.sphere');
  sph.addEventListener('pointerdown',function(e){drag=true;moved=0;lx=e.clientX;ly=e.clientY;vx=vy=0;sph.classList.add('dragging')});
  addEventListener('pointermove',function(e){if(!drag)return;var dx=e.clientX-lx,dy=e.clientY-ly;moved+=Math.abs(dx)+Math.abs(dy);lx=e.clientX;ly=e.clientY;vy=dx*.006;vx=dy*.006;ry+=vy;rx+=vx;rx=Math.max(-1.1,Math.min(1.1,rx))});
  addEventListener('pointerup',function(){drag=false;sph.classList.remove('dragging')});
  var lb=sec.querySelector('.lightbox'),names=G.galaxy.items.length?G.galaxy.items:[NAME];
  sph.addEventListener('click',function(e){var c=e.target.closest('.gcard');if(!c||moved>8)return;var i=+c.dataset.i;
    var limg=lb.querySelector('img');limg.src=pickAt(g.pics,i);limg.style.objectPosition=foc(limg.getAttribute('src'));lb.querySelector('figcaption').textContent=T(names[i]);lb.hidden=false;lb.querySelector('.lb-close').focus()});
  function close(){lb.hidden=true}
  lb.addEventListener('click',function(e){if(e.target===lb||e.target.classList.contains('lb-close'))close()});
  addEventListener('keydown',function(e){if(e.key==='Escape')close()});
  size();addEventListener('resize',size);
  try{new ResizeObserver(size).observe(sec)}catch(e){}   // the section starts hidden behind the puzzle lock; resize the canvas and sphere once it has a real size
  onVisible(sec,function(v){vis=v;if(v&&!running){running=true;requestAnimationFrame(loop)}});draw(0)};

/* ---- chat ---- */
B.chat=function(){var c=G.chat,d=new Date(),tm=d.toLocaleTimeString([],{hour:'numeric',minute:'2-digit'});
  return '<section id="s-chat" class="s-chat" aria-label="Messages"><div class="phone"><div class="screen"><div class="sbar"><span>'+tm+'</span><span class="island"></span><span>●●●</span></div><div class="chead"><img class="cav" alt="" src="'+ph(0)+'"><div><strong>'+t(c.contact)+'</strong><small>online now</small></div></div><div class="msgs" aria-live="polite"><div class="day">Today '+tm+'</div></div><div class="compose"><span>Message</span><button aria-label="Replay messages">↻</button></div></div></div></section>'};
I.chat=function(sec){var box=sec.querySelector('.msgs'),msgs=G.chat.items,run=0,started=false;
  function wait(ms){return new Promise(function(r){setTimeout(r,ms)})}
  function scroll(){box.scrollTop=box.scrollHeight}
  async function play(){var id=++run;box.querySelectorAll('.bubble,.read').forEach(function(e){e.remove()});
    for(var i=0;i<msgs.length;i++){if(id!==run)return;var ty=document.createElement('div');ty.className='bubble typing';ty.innerHTML='<i></i><i></i><i></i>';box.appendChild(ty);scroll();
      await wait(reduce?0:Math.min(1700,650+msgs[i].length*18));if(id!==run)return;ty.remove();
      var b=document.createElement('div');b.className='bubble';b.textContent=T(msgs[i]);box.appendChild(b);scroll();await wait(reduce?0:350)}
    var last=box.querySelector('.bubble:last-of-type');if(last){var re=document.createElement('span');re.className='react';re.textContent='❤️';last.appendChild(re)}
    var rd=document.createElement('div');rd.className='read';rd.textContent='Read just now';box.appendChild(rd);scroll()}
  onVisible(sec,function(v){if(v&&!started){started=true;play()}},.35);
  sec.querySelector('.compose button').onclick=play};

/* ---- gifts: the birthday person ticks what they'd like, adds a note, and sends it back to the creator ---- */
B.gifts=function(){var z=G.gifts||{},labels=(z.items&&z.items.length?z.items:['Surprise me']),h='';
  labels.forEach(function(o,i){h+='<label class="gf-opt"><input type="checkbox" value="'+i+'"><span class="gf-box" aria-hidden="true"></span><span class="gf-txt">'+t(o)+'</span></label>'});
  var note=z.allowText!==false?'<div class="gf-note"><label class="gf-nlabel" for="gf-note">'+t(z.textLabel||'Anything else you want to add?')+'</label><textarea id="gf-note" class="gf-area" rows="3" maxlength="500"></textarea></div>':'';
  return '<section id="s-gifts" class="s-gifts" aria-label="Their reply"><div class="gf-wrap"><div class="gf-card">'+
    '<div class="gf-ribbon" aria-hidden="true">🎁</div>'+
    '<h2 class="display">'+t(z.title||'Your turn')+'</h2>'+
    (z.intro?'<p class="gf-intro">'+t(z.intro)+'</p>':'')+
    '<form class="gf-form"><div class="gf-opts">'+h+'</div>'+note+
    '<button class="gf-send" type="submit">Send it back 💌</button><p class="gf-err" role="alert" hidden></p></form>'+
    '<div class="gf-done" hidden><div class="gf-check" aria-hidden="true">✓</div><p class="gf-thanks hand"></p></div>'+
    '</div><p class="gf-gate" aria-hidden="true">\ud83d\udd12 Send it back to keep going</p></div></section>'};
I.gifts=function(sec){var z=G.gifts||{},labels=(z.items&&z.items.length?z.items:['Surprise me']);
  var form=sec.querySelector('.gf-form'),done=sec.querySelector('.gf-done'),err=sec.querySelector('.gf-err'),
      btn=sec.querySelector('.gf-send'),area=sec.querySelector('.gf-area'),sent=false;
  function finish(){sent=true;form.hidden=true;document.body.classList.remove('gf-lock');
    done.querySelector('.gf-thanks').textContent=T(z.thanks||'Got it — thank you! 💛')||'Thank you!';done.hidden=false}
  /* like the puzzle: can't scroll past this page until they've sent their reply (only if there's a page after it) */
  if(!G.preview&&sec.parentNode.querySelector('#s-gifts ~ section'))document.body.classList.add('gf-lock');
  form.addEventListener('submit',function(e){e.preventDefault();if(sent)return;
    var picked=[].slice.call(sec.querySelectorAll('.gf-opt input:checked')).map(function(c){return labels[+c.value]}).filter(Boolean);
    var note=area?area.value.trim():'';
    if(!picked.length&&!note){err.textContent='Tick at least one, or write a line.';err.hidden=false;return}
    err.hidden=true;
    if(G.preview||typeof opts.onReply!=='function'){finish();return}   // builder preview / downloaded gift: show the thank-you, send nothing
    btn.disabled=true;btn.textContent='Sending…';
    Promise.resolve(opts.onReply({choices:picked,note:note})).then(finish)
      .catch(function(){btn.disabled=false;btn.textContent='Send it back 💌';err.textContent="Couldn't send — check your connection and try again.";err.hidden=false})});};

/* ---- glimpse: a cinematic photo slideshow that plays first, one photo at a time with a slow cross-fade + zoom ---- */
/* the closing glimpse (after the chat) plays the same photos and videos, starting where the opening one stopped */
var glNext=0,glResume=null;
function glimpseHTML(id,label,caption,end){var z=G.glimpse||{};
  var M=(z.pics&&z.pics.length)?z.pics:((G.photos&&G.photos.length)?G.photos:PLACEHOLDERS);   // the chosen pics/videos, else all photos
  var slides=M.map(function(src,i){
    return isVid(src)
      ? '<video class="gl-slide'+(i?'':' on')+'" src="'+esc(src)+'" muted playsinline preload="metadata"></video>'
      : '<img class="gl-slide'+(i?'':' on')+'" src="'+esc(src)+'" alt="" draggable="false"'+(i||end?' loading="lazy"':'')+'>';
  }).join('');
  return '<section id="s-'+id+'" class="s-glimpse" aria-label="'+label+'"><div class="gl-stage">'+slides+'</div><div class="gl-veil" aria-hidden="true"></div>'+
    '<div class="gl-text">'+(caption?'<p class="gl-cap hand">'+t(caption)+'</p>':'')+'</div>'+
    (end?'':'<div class="gl-cue" aria-hidden="true"><span>scroll</span><em></em></div>')+'</section>'}
B.glimpse=function(){return glimpseHTML('glimpse','A glimpse',(G.glimpse||{}).caption,false)};
B.ending=function(){return glimpseHTML('ending','A closing glimpse',(G.ending||{}).caption,true)};
I.glimpse=function(sec){playGlimpse(sec,false)};
I.ending=function(sec){playGlimpse(sec,true)};
function playGlimpse(sec,end){var slides=[].slice.call(sec.querySelectorAll('.gl-slide'));if(!slides.length)return;
  var i=0,timer=0,vis=false,DUR={slow:6000,medium:4200,fast:2500}[(G.glimpse||{}).speed]||4200;
  function cur(){return slides[i]}
  function play(el){if(el&&el.tagName==='VIDEO'){try{el.currentTime=0;var p=el.play();if(p&&p.catch)p.catch(function(){})}catch(e){}}}
  function schedule(){clearTimeout(timer);var el=cur();
    if(el&&el.tagName==='VIDEO')timer=setTimeout(advance,20000);          // safety cap; 'ended' usually advances first
    else if(slides.length>1)timer=setTimeout(advance,DUR);}               // photos cross-fade on a timer (speed set in the builder)
  function advance(){if(slides.length<2){play(cur());return}              // a single video just loops
    cur().classList.remove('on');i=(i+1)%slides.length;cur().classList.add('on');play(cur());schedule()}
  slides.forEach(function(el){if(el.tagName==='VIDEO')el.addEventListener('ended',function(){if(vis&&el.classList.contains('on')){clearTimeout(timer);advance()}})});
  function start(){if(vis)return;vis=true;play(cur());schedule()}
  function stop(){if(!vis)return;vis=false;clearTimeout(timer);var el=cur();if(el&&el.tagName==='VIDEO'){try{el.pause()}catch(e){}}
    if(!end){glNext=(i+1)%slides.length;if(glResume)glResume()}}
  if(end)glResume=function(){if(vis)return;cur().classList.remove('on');i=glNext;cur().classList.add('on')};
  /* a quarter on screen, not just touching its edge, or it would keep playing unseen while the next page is showing */
  new IntersectionObserver(function(es){es.forEach(function(e){e.intersectionRatio>=.25?start():stop()})},{threshold:[0,.25]}).observe(sec)}

/* ---- assemble (only once the doors are open, so nothing can be scrolled to early) ---- */
var ORDER=['glimpse','puzzle','age','birthday','polaroids','sketchbook','galaxy','gifts','chat','ending'],app=document.getElementById('gift'),built=false;
/* a small "which page am I on" badge, e.g. 3/10, that follows the section in view */
function pageCounter(){
  var secs=[].slice.call(app.querySelectorAll('section'));if(secs.length<2)return;
  var badge=document.createElement('div');badge.className='pagecount';badge.setAttribute('aria-hidden','true');
  badge.innerHTML='<b>1</b><i>/'+secs.length+'</i>';document.body.appendChild(badge);
  var num=badge.querySelector('b'),cur=-1;
  /* the current page is the one crossing the middle of the screen, so sections taller than a phone still count */
  var io=new IntersectionObserver(function(es){
    es.forEach(function(e){if(!e.isIntersecting)return;var bi=secs.indexOf(e.target);
      if(bi!==cur){cur=bi;num.textContent=bi+1;if(bi+1>(window.__giftFurthest||0))window.__giftFurthest=bi+1}});
  },{rootMargin:'-50% 0px -50% 0px',threshold:0});
  secs.forEach(function(s){io.observe(s)});
}
/* apply each photo's saved focal point everywhere it appears, so cropped-off faces can be brought into view */
function applyFocus(){
  if(!G.focus)return;
  app.querySelectorAll('.pol img,.gcard img,.tile img,.sk-photo img,.pz-surprise img,.floaty,.gl-slide,.cav').forEach(function(el){
    var u=el.getAttribute('src'),f=u&&G.focus[u];if(f)el.style.objectPosition=f;
  });
}
/* hold each page for 5s before the next one appears; the puzzle and gifts pages keep their own locks (solve / send) */
function gate(){
  if(G.preview)return;
  var secs=[].slice.call(app.querySelectorAll('section'));if(secs.length<2)return;
  var HOLD=5,timed=function(s){return s.id!=='s-puzzle'&&s.id!=='s-gifts'};   // puzzle & gifts are gated by their own locks, not the timer
  var cleared=secs.map(function(s){return !timed(s)});                        // start them already "passed" here
  var timers=secs.map(function(){return 0});
  var badge=document.createElement('div');badge.className='holdbadge';badge.setAttribute('aria-hidden','true');document.body.appendChild(badge);
  function frontier(){for(var i=0;i<secs.length;i++)if(!cleared[i])return i;return secs.length}
  function apply(){var f=frontier();secs.forEach(function(s,i){s.style.display=i>f?'none':''})}   // reveal up to the current page only
  function hideBadge(){badge.classList.remove('on')}
  function clear(i){if(cleared[i])return;cleared[i]=true;clearInterval(timers[i]);timers[i]=0;hideBadge();apply()}
  function startTimer(i){if(cleared[i]||timers[i]||!timed(secs[i])||i===secs.length-1)return;   // nothing to wait for on the last page
    var left=HOLD;badge.textContent='A moment… '+left;badge.classList.add('on');
    timers[i]=setInterval(function(){left--;if(left<=0)clear(i);else badge.textContent='A moment… '+left},1000)}
  secs.forEach(function(s,i){onVisible(s,function(v){
    if(v&&i===frontier())startTimer(i);
    else if(!v&&timers[i]){clearInterval(timers[i]);timers[i]=0;if(i===frontier())hideBadge()}   // left the page before 5s: restart next time
  })});
  apply();
}
function build(){if(built)return;built=true;var html='';
  ORDER.forEach(function(id){if(G.show&&G.show[id]&&G[id])html+=B[id]()});
  html+='<footer class="foot"><span class="h">♥</span> '+t((G.birthday&&G.birthday.footer)||'Made for you')+(opts.footerHTML||'')+'</footer>';
  app.innerHTML=html;ORDER.forEach(function(id){var s=document.getElementById('s-'+id);if(s)I[id](s)});
  window.__giftPages=app.querySelectorAll('section').length;window.__giftFurthest=1;applyFocus();pageCounter();gate()}
function goto(id,smooth){var el=document.getElementById('s-'+id);if(el)el.scrollIntoView({behavior:smooth?'smooth':'auto'})}

/* ---- lock: opens at 12:00 AM on the chosen date ---- */
var U=G.unlock,lockAt=0;
if(U&&U.date){if(U.local){var q=U.date.split('-');lockAt=new Date(+q[0],+q[1]-1,+q[2],0,0,0).getTime()}else lockAt=U.at||0}
function isLocked(){return lockAt>0&&now()<lockAt}

/* ---- background song: starts on the visitor's first tap, plays across every section, loops forever ---- */
/* a 0.1s silent clip played inside the tap "unlocks" audio on phones, so the song can start after a network wait */
var SILENT='data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=';
var song=null,songBtn=null,songWanted=false;
function songSrc(){return G.music&&G.music.src}
function primeSong(){ /* call inside a tap */
  if(!song){song=new Audio();song.loop=true;song.preload='auto';song.setAttribute('playsinline','')}
  if(!song.src||song.src===SILENT){song.src=SILENT;var p=song.play();if(p&&p.catch)p.catch(function(){})}}
function fade(to,ms){if(!song)return;var from=song.volume,t0=performance.now();
  (function f(n){var k=Math.min(1,(n-t0)/ms);try{song.volume=from+(to-from)*k}catch(e){}if(k<1)requestAnimationFrame(f)})(t0)}
function setSongUI(){if(!songBtn)return;var on=song&&!song.paused&&song.src!==SILENT;
  songBtn.classList.toggle('on',!!on);songBtn.setAttribute('aria-pressed',on?'true':'false');
  songBtn.setAttribute('aria-label',on?'Pause the music':'Play the music');songBtn.title=on?'Pause the music':'Play the music'}
function startSong(){var src=songSrc();if(!src)return;songWanted=true;primeSong();
  if(song.src!==src&&song.currentSrc!==src){song.src=src;song.loop=true}
  try{song.volume=0}catch(e){}
  var p=song.play();
  if(p&&p.then)p.then(function(){fade((G.music&&+G.music.volume>0)?Math.min(1,+G.music.volume):.85,1800);setSongUI()}).catch(function(){
    /* the browser still blocked it: the next tap anywhere starts it */
    songBtn&&songBtn.classList.add('nudge');
    var once=function(){document.removeEventListener('pointerdown',once,true);if(songWanted)startSong()};
    document.addEventListener('pointerdown',once,true)});
  else setSongUI()}
function songHidden(){return !!(G.music&&G.music.hideButton)}
/* with no button to stop it, the song pauses when they leave the page and carries on when they come back */
document.addEventListener('visibilitychange',function(){if(!songHidden()||!song||!songWanted)return;
  if(document.hidden)song.pause();else{var p=song.play();if(p&&p.catch)p.catch(function(){})}});
function makeSongButton(){if(songBtn||!songSrc()||songHidden())return;
  songBtn=document.createElement('button');songBtn.type='button';songBtn.className='song-btn';
  songBtn.innerHTML='<span class="eq" aria-hidden="true"><i></i><i></i><i></i><i></i></span><span class="note" aria-hidden="true">♪</span>';
  songBtn.onclick=function(e){e.stopPropagation();songBtn.classList.remove('nudge');
    if(song&&!song.paused&&song.src!==SILENT){songWanted=false;song.pause();setSongUI()}else startSong()};
  document.body.appendChild(songBtn);setSongUI()}

/* ---- curtain ---- */
var cur=null,iv=null;
function openCurtain(instant){build();clearInterval(iv);if(!cur)return;var c=cur;cur=null;document.body.classList.remove('locked');
  if(instant){c.remove();return}c.classList.add('open');setTimeout(function(){c.remove()},1800)}
function pad(n){return n<10?'0'+n:''+n}
function setVal(el,v){if(el.textContent!==v){el.textContent=v;if(!reduce){el.classList.remove('tick');void el.offsetWidth;el.classList.add('tick')}}}
/* "Skip the waiting": asks for the password; the server only hands over the gift if it's right */
function skipBox(){
  var box=document.createElement('div');box.className='skip';
  box.innerHTML='<button type="button" class="skip-btn">Skip the waiting, open now</button>'+
    '<form hidden><div class="skip-row"><input type="password" placeholder="you know the password" aria-label="Password" autocomplete="off" required><button type="submit">Open</button></div><p class="skip-msg" role="alert"></p></form>';
  var btn=box.querySelector('.skip-btn'),form=box.querySelector('form'),input=box.querySelector('input'),send=form.querySelector('button'),msg=box.querySelector('.skip-msg');
  btn.onclick=function(){btn.hidden=true;form.hidden=false;input.focus()};
  form.onsubmit=async function(e){
    e.preventDefault();if(send.disabled)return;
    primeSong();   /* inside the tap, before any waiting */
    send.disabled=true;send.textContent='Opening…';msg.textContent='';
    try{var full=await opts.skipWait(input.value)}
    catch(x){send.disabled=false;send.textContent='Open';msg.textContent=x.message;input.select();return}
    for(var k in full)G[k]=full[k];G.complete=true;
    openCurtain(false);makeSongButton();startSong();if(opts.onOpen)try{opts.onOpen()}catch(x){}};
  return box}
function ready(stage,justOpened){var skip=cur.querySelector('.skip');if(skip)skip.remove();var sub=cur.querySelector('.sub');sub.innerHTML=t(G.curtain.label)+' '+esc(NAME);
  stage.removeAttribute('role');stage.removeAttribute('aria-label');
  stage.innerHTML=(justOpened?'<p class="doors-open">The doors are open</p>':'')+'<button class="go">'+t(G.curtain.button)+'</button>';
  var go=stage.querySelector('.go');
  go.onclick=async function(){
    if(!G.preview)primeSong();   /* inside the tap, before any waiting */
    /* hosted gifts: the server only hands over photos and messages once the doors are open */
    if(opts.loadFull&&!G.complete){go.disabled=true;go.textContent='Opening…';var full=null;
      for(var i=0;i<6&&!full;i++){try{full=await opts.loadFull()}catch(e){}if(!full)await new Promise(function(r){setTimeout(r,2000)})}
      if(!full){go.disabled=false;go.textContent='Try again';return}
      for(var k in full)G[k]=full[k];G.complete=true}
    openCurtain(false);makeSongButton();if(!G.preview)startSong();if(opts.onOpen)try{opts.onOpen()}catch(e){}}}
function countdown(stage){
  stage.setAttribute('role','timer');
  stage.innerHTML='<div class="days" aria-hidden="true"></div><p class="lbl" aria-hidden="true">Days to curtain</p><div class="units" aria-hidden="true"><div class="unit"><b></b><small>Hrs</small></div><div class="unit"><b></b><small>Min</small></div><div class="unit"><b></b><small>Sec</small></div></div><p class="doors">Doors open at midnight, '+esc(U.zone||'')+'</p>';
  var days=stage.querySelector('.days'),u=stage.querySelectorAll('.unit b');
  function tick(){var ms=lockAt-now();if(ms<=0){clearInterval(iv);ready(stage,true);return}
    var s=Math.floor(ms/1000),d=Math.floor(s/86400),h=Math.floor(s%86400/3600),m=Math.floor(s%3600/60),sc=s%60,ds=pad(d);
    if(days.children.length!==ds.length){days.innerHTML=ds.split('').map(function(){return '<span class="d"></span>'}).join('')}
    ds.split('').forEach(function(c,i){setVal(days.children[i],c)});
    setVal(u[0],pad(h));setVal(u[1],pad(m));setVal(u[2],pad(sc));
    stage.setAttribute('aria-label',d+' days, '+h+' hours and '+m+' minutes until it opens')}
  tick();iv=setInterval(tick,1000);
  document.addEventListener('visibilitychange',function(){if(!document.hidden&&cur)tick()})}
function makeCurtain(){
  cur=document.createElement('div');cur.className='curtain';
  var bulbs='';for(var i=0;i<24;i++)bulbs+='<i style="animation-delay:-'+((i%4)*.4).toFixed(1)+'s"></i>';
  var item='<span>'+t(G.curtain.ticker)+'</span><b>'+esc((U&&U.short)||NAME)+'</b>',track='';for(var k=0;k<10;k++)track+=item;
  var locked=isLocked();
  cur.innerHTML='<div class="half l"></div><div class="half r"></div><div class="frame"><i></i><i></i><i></i><i></i></div><div class="bulbs" aria-hidden="true">'+bulbs+'</div><div class="ticker" aria-hidden="true"><div class="track">'+track+track+'</div></div>'+
    (G.preview?'<button class="pv" title="Only you see this in the builder">Preview · skip</button>':'')+
    '<div class="cmsg"><div class="title"><span class="spark" aria-hidden="true">✦</span><h2>'+t(G.curtain.title)+'</h2><span class="spark" aria-hidden="true">✦</span></div><p class="sub">'+t(G.curtain.subtitle)+'</p><div class="stage"></div></div>';
  document.body.appendChild(cur);document.body.classList.add('locked');
  if(G.preview)cur.querySelector('.pv').onclick=function(){openCurtain(false);makeSongButton()};
  var stage=cur.querySelector('.stage');
  if(locked){if(opts.skipWait&&!G.preview)cur.querySelector('.cmsg').appendChild(skipBox());countdown(stage)}else ready(stage,false)}

if(G.startAt&&G.complete!==false){build();requestAnimationFrame(function(){goto(G.startAt,false)});makeSongButton()}
else if((G.show&&G.show.curtain)||isLocked()||G.complete===false)makeCurtain();
else{build();makeSongButton();if(opts.onOpen&&!G.preview)try{opts.onOpen()}catch(e){}
  /* no curtain to press: the first tap anywhere starts the song */
  if(!G.preview&&songSrc()){var first=function(){document.removeEventListener('pointerdown',first,true);document.removeEventListener('keydown',first,true);startSong()};
    document.addEventListener('pointerdown',first,true);document.addEventListener('keydown',first,true);songBtn&&songBtn.classList.add('nudge')}}

/* the builder can jump around the preview; a downloaded gift ignores this */
if(G.preview)addEventListener('message',function(e){
  if(!e.data||!e.data.goto)return;
  /* "go to the curtain" brings it back down, so the Curtain tab always shows the curtain */
  if(e.data.goto==='curtain'){scrollTo(0,0);if(!cur)makeCurtain();return}
  openCurtain(true);makeSongButton();goto(e.data.goto,true)});
};
})();
