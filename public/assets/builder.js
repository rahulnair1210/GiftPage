const { TZ, makeDefaults, unlockInfoFor, unlockNoteFor, giftData, FONTS } = window.GiftShared;

const SCHEMA = {
  basics:    { label:'Basics', title:'Basics', desc:'Who the gift is for, and the photos used across every section.' },
  glimpse:   { label:'Glimpse', title:'Opening glimpse', desc:'A cinematic slideshow that plays first, before anything else — one photo or video at a time with a slow fade and gentle zoom.',
               fields:[{k:'caption',label:'Caption shown over the photos (optional)'}],
               extra:'glimpsePics',
               hint:'Pick which photos and videos play here. Leave the caption empty for photos only.' },
  curtain:   { label:'Curtain', title:'Curtain', desc:'A theatre marquee with a countdown. It stays closed until 12:00 AM on the date set in Basics, then they open the curtains.',
               fields:[{k:'title',label:'Marquee title'},{k:'subtitle',label:'Line under the title'},{k:'ticker',label:'Scrolling banner text'},{k:'label',label:'Line before their name, once it opens'},{k:'button',label:'Button text'}],
               hint:'Use {date} for the opening date, like “2nd October”. While the date is still ahead, the countdown shows even if this section is hidden.' },
  puzzle:    { label:'Photo puzzle', title:'Photo puzzle', desc:'They swap the pieces of a photo back into place. When it’s solved, the sky turns to night, the moon rises and your message appears.',
               fields:[{k:'title',label:'Heading'},{k:'size',label:'Difficulty',type:'select',options:[[3,'Easy · 3 × 3 (9 pieces)'],[4,'Harder · 4 × 4 (16 pieces)']]},{k:'message',label:'Message revealed when it’s solved',type:'textarea'},{k:'closing',label:'Closing line'}],
               extra:'puzzlePhoto', hint:'If they get stuck, a “Solve it for me” button appears after a while, so they always reach your message.' },
  age:       { label:'Age reveal', title:'Age reveal', desc:'A huge number that counts up to their new age.',
               fields:[{k:'age',label:'Age they’re turning',type:'number'},{k:'above',label:'Line above the number'},{k:'below',label:'Line below the number'}] },
  birthday:  { label:'Happy birthday', title:'Happy birthday', desc:'Their name in big type, your wish, and a ribbon of photos.',
               fields:[{k:'date',label:'Date label'},{k:'first',label:'First line',half:true},{k:'second',label:'Second line',half:true},{k:'wish',label:'Your wish',type:'textarea'},{k:'footer',label:'Footer'}],
               hint:'Their name is filled in from Basics.' },
  polaroids: { label:'Polaroid wall', title:'Polaroid wall', desc:'Pinned polaroids they can drag around, each with a handwritten caption, among flowers and fluttering butterflies.',
               fields:[{k:'title',label:'Heading'},{k:'flowers',label:'Flowers around the wall and on the polaroids',type:'check'},{k:'butterflies',label:'Flying butterflies',type:'check'},{k:'count',label:'How many butterflies',type:'number',min:1,max:14}], list:{label:'Polaroids',add:'Add polaroid',offset:0} },
  sketchbook:{ label:'Sketchbook', title:'Sketchbook', desc:'A spiral scrapbook of stickers, quotes and photos, with pages that turn.',
               fields:[{k:'title',label:'Cover title'},{k:'pages',label:'Number of pages',type:'select',options:[[4,'4 pages (2 spreads)'],[6,'6 pages (3 spreads)'],[8,'8 pages (4 spreads)'],[10,'10 pages (5 spreads)']],rerender:true}],
               extra:'sketchPhotos', list:{label:'Quotes',add:'Add quote',offset:null,hint:'One quote is written on each page, in order. If there are more pages than quotes, they repeat.'} },
  galaxy:    { label:'Photo galaxy', title:'Photo galaxy', desc:'Photo cards on a sphere in space, each with a nickname. They drag to spin it and tap a card to open it.',
               fields:[{k:'title',label:'Heading'},{k:'shooting',label:'Shooting stars in the background',type:'check'}], extra:'astro', list:{label:'Cards',add:'Add card',offset:0} },
  gifts:     { label:'Gifts', title:'Their reply', desc:'A little form at the end: the birthday person ticks what they’d like, adds a note and sends it back to you. Their replies show up in the Replies tab once the gift is live.',
               fields:[{k:'title',label:'Heading'},{k:'intro',label:'Line under the heading',type:'textarea'},{k:'allowText',label:'Include a free-text box',type:'check'},{k:'textLabel',label:'Label above the free-text box'},{k:'thanks',label:'Thank-you message after they send'}],
               list:{label:'Options to tick',add:'Add option',offset:null,max:8,hint:'They can tick any of these. Mix gift ideas with a “yes, I’ll celebrate” line if you like — up to 8.'},
               hint:'Replies come to you only, in the Replies tab — nothing is emailed to anyone.' },
  chat:      { label:'Chat', title:'Chat', desc:'A phone that receives your messages one by one, with typing dots in between.',
               fields:[{k:'contact',label:'Contact name'}], list:{label:'Messages',add:'Add message',offset:null} },
  ending:    { label:'Closing glimpse', title:'Closing glimpse', desc:'The slideshow comes back after the chat to end the gift, starting with the next photo or video after the one where the opening glimpse stopped.',
               fields:[{k:'caption',label:'Caption shown over the photos (optional)'}],
               hint:'It uses the same photos, videos, order and speed as the Glimpse tab. If the opening glimpse is hidden, it starts from the first one.' }
};
const ORDER = ['basics','glimpse','curtain','puzzle','age','birthday','polaroids','sketchbook','galaxy','gifts','chat','ending'];

let state = makeDefaults();
let active = 'basics';
let device = 'desktop';

const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

/* ---------- placeholder photos (drawn by gift.js) ---------- */
const PLACEHOLDERS = window.GIFT_PLACEHOLDERS;
const photoAt = i => { const p = state.photos.length ? state.photos : PLACEHOLDERS; return p[i % p.length]; };

/* ---------- opening date ---------- */
const unlockInfo = () => unlockInfoFor(state.unlock);
const unlockNote = () => unlockNoteFor(state.unlock);

/* ---------- preview document (iframe srcdoc resolves /gift/... against this page) ---------- */
const ASSET_V = '4';
function previewDoc(opts={}){
  const data = giftData(state, opts);
  if(songDraft) data.music = { src: songDraft.url, name: songDraft.name, volume: songVolume(), hideButton: !!state.music.hideButton };   // demo song, preview only
  const json = JSON.stringify(data).replace(/</g,'\\u003c');
  const close = '</' + 'script>';
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Preview</title>`+
    `<link href="${FONTS}" rel="stylesheet"><link rel="stylesheet" href="/gift/gift.css?v=${ASSET_V}"></head>`+
    `<body><main id="gift"></main><script src="/gift/gift.js?v=${ASSET_V}">${close}<script>renderGift(${json});${close}</body></html>`;
}

/* ---------- preview ---------- */
let timer=null;
function setStatus(busy){
  const s=$('#status'), f=$('#foot-chip');
  [s,f].forEach(el=>{el.textContent=busy?'Updating…':'Up to date';el.classList.toggle('busy',busy)});
  $('#foot-status').textContent = busy ? 'Updating the preview…' : 'The preview is up to date.';
}
function refresh(now){
  setStatus(true); clearTimeout(timer); scheduleSave();
  timer=setTimeout(()=>{
    const start = (active==='basics'||active==='curtain'||!state.show[active]) ? null : active;
    $('#preview').srcdoc = previewDoc({startAt:start, preview:true});
    setStatus(false);
  }, now?0:450);
}
function fitPhone(){
  const st=$('#stage'), fr=$('#preview');
  if(device!=='phone'){fr.style.transform='';return}
  const k=Math.min(1,(st.clientHeight-40)/800,(st.clientWidth-40)/390);
  fr.style.transform=`translate(-50%,-50%) scale(${k})`;
}
addEventListener('resize',fitPhone);

/* ---------- editor UI ---------- */
function renderTabs(){
  if((active==='visits'||active==='replies')&&meta.status!=='paid') active='basics';
  $('#tabs').innerHTML = ORDER.map(id=>{
    const off = id!=='basics' && !state.show[id];
    return `<button class="tab" role="tab" data-id="${id}" aria-selected="${id===active}">${off?'<span class="off" title="Hidden"></span>':''}${SCHEMA[id].label}</button>`;
  }).join('') + (meta.status==='paid' ? `<button class="tab tab-visits" role="tab" data-id="visits" aria-selected="${active==='visits'}">Visits</button><button class="tab tab-visits" role="tab" data-id="replies" aria-selected="${active==='replies'}">Replies</button>` : '');
  $('#tabs').querySelectorAll('.tab').forEach(b=>b.onclick=()=>{
    active=b.dataset.id; renderTabs(); renderPanel();
    if(active!=='basics'&&active!=='visits'&&active!=='replies') postGoto(active);
  });
  const sel=$('#jump');
  sel.innerHTML = ORDER.filter(id=>id!=='basics'&&state.show[id]).map(id=>`<option value="${id}">${SCHEMA[id].label}</option>`).join('');
  if(state.show[active]) sel.value=active;
  $('#crumb-name').textContent = `Birthday gift for ${state.name.trim()||'someone'}`;
}
function postGoto(id){ const w=$('#preview').contentWindow; if(w) w.postMessage({goto:id},'*'); }

function fieldHTML(sec,f){
  const v = state[sec][f.k] ?? '';
  const id = `f-${sec}-${f.k}`;
  if(f.type==='select') return `<div class="field"><label for="${id}">${f.label}</label><select class="inp" style="width:100%" id="${id}" data-sec="${sec}" data-k="${f.k}" ${f.rerender?'data-rerender':''}>${f.options.map(o=>`<option value="${o[0]}" ${String(o[0])===String(v)?'selected':''}>${o[1]}</option>`).join('')}</select></div>`;
  if(f.type==='check') return `<label class="check"><input type="checkbox" id="${id}" data-sec="${sec}" data-k="${f.k}" ${v?'checked':''}> ${f.label}</label>`;
  const input = f.type==='textarea'
    ? `<textarea class="inp" id="${id}" data-sec="${sec}" data-k="${f.k}">${esc(v)}</textarea>`
    : `<input class="inp" id="${id}" data-sec="${sec}" data-k="${f.k}" type="${f.type==='number'?'number':'text'}" ${f.type==='number'?`min="${f.min||1}" max="${f.max||120}"`:''} value="${esc(v)}">`;
  return `<div class="field"><label for="${id}">${f.label}</label>${input}</div>`;
}

/* ---------- background song ----------
   Picking a song only loads it in this browser (a "demo"): you can listen, set the volume and hear it in
   the preview. Nothing is uploaded to storage until "Save song", so trying songs doesn't use up space. */
const SONG_TYPES={'audio/mpeg':1,'audio/mp3':1,'audio/mp4':1,'audio/x-m4a':1,'audio/aac':1,'audio/ogg':1,'audio/webm':1};
const songType=f=>f.type||({mp3:'audio/mpeg',m4a:'audio/mp4',aac:'audio/aac',ogg:'audio/ogg'})[(f.name.split('.').pop()||'').toLowerCase()]||'';
let songBusy=null;    // {pct,name} while uploading
let songDraft=null;   // {file,url,name} picked but not saved
const edAudio=new Audio(); edAudio.loop=true; edAudio.preload='metadata';
const songVolume=()=>{ const v=+(state.music&&state.music.volume); return v>0?Math.min(1,v):0.85; };
const fmtTime=t=>!isFinite(t)?'0:00':`${Math.floor(t/60)}:${String(Math.floor(t%60)).padStart(2,'0')}`;
const fmtSize=b=>b<1048576?`${Math.max(1,Math.round(b/1024))} KB`:`${(b/1048576).toFixed(1)} MB`;
const edWanted=()=>songDraft?songDraft.url:(state.music&&state.music.src)||'';
function edSync(){
  const btn=document.getElementById('ed-play'), tm=document.getElementById('ed-time'), bar=document.querySelector('#ed-seek');
  if(btn){ const on=!edAudio.paused; btn.textContent=on?'❚❚':'▶'; btn.setAttribute('aria-label',on?'Pause':'Play'); }
  if(tm) tm.textContent=`${fmtTime(edAudio.currentTime)} / ${fmtTime(edAudio.duration)}`;
  if(bar&&isFinite(edAudio.duration)&&!bar.matches(':active')) bar.value=Math.round(edAudio.currentTime/edAudio.duration*1000)||0;
}
['play','pause','timeupdate','loadedmetadata','ended'].forEach(ev=>edAudio.addEventListener(ev,edSync));
function edToggle(){
  const want=edWanted(); if(!want) return;
  if(!edAudio.paused){ edAudio.pause(); return; }
  if(edAudio.src!==want){ edAudio.src=want; }
  edAudio.volume=songVolume();
  edAudio.play().catch(()=>toast("This browser couldn't play that file. Try an MP3.",true));
}
function songControls(){
  const vol=Math.round(songVolume()*100);
  return `<div class="ed-player">
      <button class="ed-btn" id="ed-play" type="button" aria-label="Play">▶</button>
      <input type="range" id="ed-seek" min="0" max="1000" value="0" aria-label="Position in the song">
      <span class="ed-time" id="ed-time">0:00 / 0:00</span>
    </div>
    <div class="ed-vol"><label for="ed-vol">Volume</label><span aria-hidden="true">🔈</span><input type="range" id="ed-vol" min="5" max="100" step="5" value="${vol}"><span aria-hidden="true">🔊</span><output id="ed-vol-out">${vol}%</output></div>`;
}
function songHTML(){
  const m=state.music||{};
  let h=`<div class="song-box"><span class="flabel">Background song</span>`;
  if(songBusy) h+=`<div class="song-up"><div class="bar"><i style="width:${songBusy.pct}%"></i></div><small>Saving ${esc(songBusy.name)} · ${songBusy.pct}%</small></div>`;
  else if(songDraft) h+=`<div class="song-row draft"><span class="song-ic" aria-hidden="true">♪</span><div class="song-meta"><span>${esc(songDraft.name)}</span><small><b class="demo-tag">Demo</b> ${fmtSize(songDraft.file.size)} · not saved yet</small></div><button class="icon-btn" id="song-discard" aria-label="Discard this song">×</button></div>
      ${songControls()}
      <p class="hint">Only you can hear this. Play it with ▶ here${m.hideButton?'':', or hear it in the gift: press “Preview · skip” in the preview, then the ♪ button'}. Nothing is uploaded until you save.</p>
      <div class="song-actions"><button class="btn-dark" id="song-save" type="button">Save song</button><button class="ghost-btn" id="song-discard2" type="button">Discard</button>
      <label class="link-btn song-change"><input type="file" id="song-file" accept="audio/*,.mp3,.m4a" hidden>Try a different song</label></div>`;
  else if(m.src) h+=`<div class="song-row"><span class="song-ic" aria-hidden="true">♪</span><div class="song-meta"><span>${esc(m.name||'Your song')}</span><small>Saved · plays on repeat once they open the gift</small></div><button class="icon-btn" id="song-rm" aria-label="Remove the song">×</button></div>
      ${songControls()}
      <label class="link-btn song-change"><input type="file" id="song-file" accept="audio/*,.mp3,.m4a" hidden>Change song</label>`;
  else h+=`<label class="drop song-drop" id="song-drop"><input type="file" id="song-file" accept="audio/*,.mp3,.m4a" hidden><strong>♪ Add a song</strong><br>MP3 or M4A, up to 15 MB. You can listen before saving.</label>`;
  if(songDraft||m.src) h+=`<label class="check"><input type="checkbox" id="song-hide" ${m.hideButton?'checked':''}> Hide the song button in the gift</label>`;
  h+=`<p class="hint">It starts when they press “Open your gift”, keeps playing through every section, and starts again from the beginning when it ends. ${m.hideButton?'The ♪ button is hidden, so they can’t pause it; it pauses by itself when they leave the page.':'They can pause it with the ♪ button.'} The volume slider is only here for you. Only use a song you're allowed to share.</p></div>`;
  return h;
}
function pickSong(f){
  if(!f) return;
  const type=songType(f);
  if(!SONG_TYPES[type]){ toast('Use an MP3 or M4A song file.',true); return; }
  if(f.size>15*1024*1024){ toast(`That song is ${fmtSize(f.size)}. The limit is 15 MB.`,true); return; }
  dropDraft();
  songDraft={file:f,type,url:URL.createObjectURL(f),name:f.name.replace(/\.[a-z0-9]+$/i,'')};
  edAudio.pause(); edAudio.src=songDraft.url; edAudio.volume=songVolume();
  renderPanel(); refresh(true);
  edAudio.play().catch(()=>{});   // start the demo straight away (the file pick counts as a tap)
}
function dropDraft(){
  if(!songDraft) return;
  if(edAudio.src===songDraft.url){ edAudio.pause(); edAudio.removeAttribute('src'); edAudio.load(); }
  URL.revokeObjectURL(songDraft.url); songDraft=null;
}
function wireSong(p){
  const file=p.querySelector('#song-file'); if(file) file.onchange=()=>pickSong(file.files[0]);
  const drop=p.querySelector('#song-drop');
  if(drop){ ['dragenter','dragover'].forEach(ev=>drop.addEventListener(ev,e=>{e.preventDefault();drop.classList.add('over')}));
    ['dragleave','drop'].forEach(ev=>drop.addEventListener(ev,e=>{e.preventDefault();drop.classList.remove('over')}));
    drop.addEventListener('drop',e=>pickSong(e.dataTransfer.files[0])); }
  const play=p.querySelector('#ed-play'); if(play) play.onclick=edToggle;
  const seek=p.querySelector('#ed-seek'); if(seek) seek.oninput=()=>{ if(isFinite(edAudio.duration)) edAudio.currentTime=seek.value/1000*edAudio.duration; };
  const vol=p.querySelector('#ed-vol');
  if(vol) vol.oninput=()=>{ const v=+vol.value/100; state.music=state.music||{src:'',name:''}; state.music.volume=v; edAudio.volume=v;
    p.querySelector('#ed-vol-out').textContent=`${vol.value}%`; scheduleSave(); };
  if(vol) vol.onchange=()=>refresh(true);
  const hide=p.querySelector('#song-hide'); if(hide) hide.onchange=()=>{ state.music={...(state.music||{}),hideButton:hide.checked}; renderPanel(); refresh(true); };
  const save=p.querySelector('#song-save'); if(save) save.onclick=saveSong;
  p.querySelectorAll('#song-discard,#song-discard2').forEach(b=>b.onclick=()=>{ dropDraft(); renderPanel(); refresh(true); });
  const rm=p.querySelector('#song-rm');
  if(rm) rm.onclick=()=>{ if(!confirm('Remove the song from this gift?')) return; if(edAudio.src===state.music.src){ edAudio.pause(); edAudio.removeAttribute('src'); }
    state.music={...state.music,src:'',name:''}; renderPanel(); refresh(true); };
  edSync();
}
function putWithProgress(url,body,headers,onPct){
  return new Promise((res,rej)=>{
    const x=new XMLHttpRequest(); x.open('PUT',url);
    for(const k in headers) x.setRequestHeader(k,headers[k]);
    x.upload.onprogress=e=>{ if(e.lengthComputable) onPct(Math.round(e.loaded/e.total*100)); };
    x.onload=()=>{ if(x.status>=200&&x.status<300) res(); else {
      let msg=''; try{ const j=JSON.parse(x.responseText); msg=j.message||j.error||''; }catch{}
      rej(new Error(/mime|type/i.test(msg)?'Storage refused the song file type. The site owner needs to run supabase/music.sql.':/size|large|exceed|quota/i.test(msg)?'That song is too large for the storage limits.':`The song didn't upload (${x.status}${msg?': '+msg:''}).`)); } };
    x.onerror=()=>rej(new Error("The song didn't upload. Check your connection and try again."));
    x.send(body);
  });
}
/* "Save song": the server checks storage space first, then the song goes to storage and onto the gift. */
async function saveSong(){
  if(!songDraft) return;
  const d=songDraft;
  songBusy={pct:0,name:d.file.name}; renderPanel();
  try{
    await ensureGift();
    const up=await api(`gifts/${session.id}/music-upload`,{method:'POST',body:{type:d.type,size:d.file.size,name:d.file.name}});
    await putWithProgress(up.uploadUrl,d.file,up.headers,pct=>{ songBusy.pct=pct; const b=document.querySelector('.song-up i'), s=document.querySelector('.song-up small'); if(b) b.style.width=pct+'%'; if(s) s.textContent=`Saving ${d.file.name} · ${pct}%`; });
    state.music={...state.music,src:up.url,name:d.name,volume:songVolume()};
    const wasPlaying=!edAudio.paused&&edAudio.src===d.url;
    songDraft=null;
    if(!wasPlaying) URL.revokeObjectURL(d.url);   // a playing demo keeps going; it switches to the saved copy on next play
    songBusy=null; renderPanel(); refresh(true); await saveNow();
    toast('Song saved to the gift.');
  }catch(e){
    songBusy=null; renderPanel();   // the demo stays, so they can try again
    toast(e.message||'The song could not be saved.',true);
  }
}

/* ---------- puzzle photo ---------- */
function puzzlePhotoHTML(){
  const own=state.puzzle.photo, img=own||(state.photos.length?state.photos[0]:window.GIFT_PUZZLE_DEFAULT);
  const note=own?'Your photo':state.photos.length?'Using your first photo from Basics':'Using the birthday-cake picture';
  return `<span class="flabel">Puzzle photo</span>
  <div class="slots"><div class="slot ${own?'':'auto'}" id="pz-slot">
    <button class="slot-pic" id="pz-pick" aria-label="${own?'Replace':'Choose'} the puzzle photo"><img src="${img}" alt=""></button>
    <input type="file" accept="image/*" hidden id="pz-file">
    <div class="slot-meta"><span>Photo to put back together</span><small>${note}</small></div>
    ${own?'<button class="icon-btn" id="pz-rm" aria-label="Remove the puzzle photo">×</button>':'<span></span>'}
  </div></div>
  ${state.photos.length?`<button class="ghost-btn" id="pz-choose" type="button" style="margin:-2px 0 10px">Choose from your photos</button>`:''}
  <p class="hint" style="margin:-4px 0 16px">Tap the photo, drop one on it, or choose one you've uploaded. A picture with clear shapes and colours is easiest to solve. It’s cropped to a square.</p>`+candlesPanelHTML();
}
function candlesPanelHTML(){
  const z=state.puzzle;
  let h=`<div class="subsec"><span class="flabel">After it’s solved</span>`+fieldHTML('puzzle',{k:'candles',label:'A cake with candles to blow out, then a surprise photo',type:'check'});
  if(!z.candles) return h+`</div>`;
  const own=z.surprise, img=own||photoAt(1);
  h+=fieldHTML('puzzle',{k:'wish',label:'Wish prompt'});
  h+=`<span class="flabel">Surprise photo</span>
  <div class="slots"><div class="slot ${own?'':'auto'}" id="sp-slot">
    <button class="slot-pic" id="sp-pick" aria-label="${own?'Replace':'Choose'} the surprise photo"><img src="${img}" alt=""></button>
    <input type="file" accept="image/*" hidden id="sp-file">
    <div class="slot-meta"><span>Revealed after the candles go out</span><small>${own?'Your photo':'Using your second photo from Basics'}</small></div>
    ${own?'<button class="icon-btn" id="sp-rm" aria-label="Remove the surprise photo">×</button>':'<span></span>'}
  </div></div>`;
  h+=fieldHTML('puzzle',{k:'caption',label:'Caption under the surprise photo'});
  h+=`<p class="hint" style="margin-top:-8px">They can blow into their microphone to put the candles out, or just tap them.</p></div>`;
  return h;
}
function wirePuzzlePhoto(p){
  const file=p.querySelector('#pz-file'), slot=p.querySelector('#pz-slot');
  p.querySelector('#pz-pick').onclick=()=>file.click();
  const set=async f=>{ if(!f||!f.type.startsWith('image/')) return; setStatus(true);
    try{ state.puzzle.photo=await uploadPhoto(f); }catch(e){ toast(e.message||'That photo could not be uploaded.',true); }
    renderPanel(); refresh(true); };
  file.onchange=()=>set(file.files[0]);
  slot.addEventListener('dragover',e=>{e.preventDefault();slot.classList.add('over')});
  slot.addEventListener('dragleave',()=>slot.classList.remove('over'));
  slot.addEventListener('drop',e=>{e.preventDefault();slot.classList.remove('over');set(e.dataTransfer.files[0])});
  const rm=p.querySelector('#pz-rm'); if(rm) rm.onclick=()=>{ state.puzzle.photo=''; renderPanel(); refresh(true); };
  const ch=p.querySelector('#pz-choose'); if(ch) ch.onclick=()=>openPhotoPicker(state.puzzle.photo,url=>{ state.puzzle.photo=url||''; renderPanel(); refresh(true); });
  const cb=p.querySelector('[data-sec="puzzle"][data-k="candles"]'); if(cb) cb.addEventListener('change',()=>renderPanel());
  wirePhotoSlot(p,'sp',url=>{ state.puzzle.surprise=url; },()=>{ state.puzzle.surprise=''; });
}
/* a one-photo slot: tap or drop to upload, × to clear */
function wirePhotoSlot(p,prefix,onSet,onClear){
  const slot=p.querySelector('#'+prefix+'-slot'); if(!slot) return;
  const file=p.querySelector('#'+prefix+'-file');
  p.querySelector('#'+prefix+'-pick').onclick=()=>file.click();
  const set=async f=>{ if(!f||!f.type.startsWith('image/')) return; setStatus(true);
    try{ onSet(await uploadPhoto(f)); }catch(e){ toast(e.message||'That photo could not be uploaded.',true); }
    renderPanel(); refresh(true); };
  file.onchange=()=>set(file.files[0]);
  slot.addEventListener('dragover',e=>{e.preventDefault();slot.classList.add('over')});
  slot.addEventListener('dragleave',()=>slot.classList.remove('over'));
  slot.addEventListener('drop',e=>{e.preventDefault();slot.classList.remove('over');set(e.dataTransfer.files[0])});
  const rm=p.querySelector('#'+prefix+'-rm'); if(rm) rm.onclick=()=>{ onClear(); renderPanel(); refresh(true); };
}

/* ---------- astronaut couple: pick their faces on a photo ---------- */
let astroSel=0, astroAspect=1;
const astroFaces=()=>{ const g=state.galaxy; if(!Array.isArray(g.astroFaces)||g.astroFaces.length<2) g.astroFaces=[{x:.35,y:.4,r:.12},{x:.65,y:.4,r:.12}]; return g.astroFaces; };
function helmetCSS(f){ // same maths as the gift: put circle {x,y,r} of the photo inside a round visor
  const r=Math.max(.02,Math.min(.5,f.r)), a=astroAspect||1; let dy=2*r-a; if(Math.abs(dy)<1e-3) dy=1e-3;
  return `background-size:${100/(2*r)}% auto;background-position:${(r-f.x)/(2*r-1)*100}% ${(r-f.y*a)/dy*100}%`;
}
function astroHTML(){
  const g=state.galaxy, n=+g.astroCount||0;
  let h=`<div class="subsec"><span class="flabel">Astronauts</span>`+fieldHTML('galaxy',{k:'astroCount',label:'Floating through space',type:'select',options:[[0,'No astronauts'],[1,'One astronaut'],[2,'A couple, holding hands']]});
  if(!n) return h+`</div>`;
  const own=g.astroPhoto;
  h+=`<div class="slots"><div class="slot ${own?'':'auto'}" id="as-slot">
    <button class="slot-pic" id="as-pick" aria-label="${own?'Replace':'Choose'} the photo for the faces">${own?`<img src="${own}" alt="">`:'<span aria-hidden="true">+</span>'}</button>
    <input type="file" accept="image/*" hidden id="as-file">
    <div class="slot-meta"><span>Photo with their face${n>1?'s':''}</span><small>${own?'Drag the circle'+(n>1?'s':'')+' onto the face'+(n>1?'s':'')+' below':'No photo yet: the visors show shiny glass'}</small></div>
    ${own?'<button class="icon-btn" id="as-rm" aria-label="Remove the photo">×</button>':'<span></span>'}
  </div></div>`;
  if(own){
    const oval=state.galaxy.faceShape==='oval';
    h+=fieldHTML('galaxy',{k:'faceShape',label:'Face cut-out shape',type:'select',rerender:true,options:[['circle','Circle'],['oval','Oval (fits faces better)']]});
    const fs=astroFaces(); if(astroSel>=n) astroSel=0;
    h+=`<div class="face-pick${oval?' oval':''}" id="face-pick"><img src="${own}" alt="" id="face-img" draggable="false">`+
      fs.slice(0,n).map((f,i)=>`<button type="button" class="face-ring${i===astroSel?' sel':''}" data-i="${i}" style="left:${f.x*100}%;top:${f.y*100}%;width:${f.r*200}%" aria-label="Face ${i+1}, drag to move"><b>${i+1}</b></button>`).join('')+`</div>
      <div class="face-row">${fs.slice(0,n).map((f,i)=>`<button type="button" class="helmet${i===astroSel?' sel':''}${oval?' oval':''}" data-i="${i}" aria-label="Edit face ${i+1}"><i style="background-image:url('${own}');${helmetCSS(f)}"></i><small>${i+1}</small></button>`).join('')}
        <label class="face-size"><span>Size of ${oval?'oval':'circle'} ${astroSel+1}</span><input type="range" id="face-r" min="2" max="45" step="0.5" value="${(fs[astroSel].r*100).toFixed(1)}"></label></div>
      <p class="hint">Drag each numbered ${oval?'oval':'circle'} onto a face, and use the slider to fit it snugly. The previews show the helmets.</p>`;
  }
  return h+`</div>`;
}
function wireAstro(p){
  const sel=p.querySelector('[data-sec="galaxy"][data-k="astroCount"]'); if(sel) sel.addEventListener('change',()=>renderPanel());
  wirePhotoSlot(p,'as',url=>{ state.galaxy.astroPhoto=url; astroFaces(); },()=>{ state.galaxy.astroPhoto=''; });
  const box=p.querySelector('#face-pick'); if(!box) return;
  const img=p.querySelector('#face-img'), fs=astroFaces();
  const sync=i=>{ const f=fs[i], ring=box.querySelector(`.face-ring[data-i="${i}"]`), hm=p.querySelector(`.helmet[data-i="${i}"] i`);
    if(ring){ ring.style.left=f.x*100+'%'; ring.style.top=f.y*100+'%'; ring.style.width=f.r*200+'%'; }
    if(hm) hm.setAttribute('style',`background-image:url('${state.galaxy.astroPhoto}');${helmetCSS(f)}`); };
  const ready=()=>{ astroAspect=img.naturalHeight/img.naturalWidth||1; fs.forEach((f,i)=>sync(i)); };
  if(img.complete&&img.naturalWidth) ready(); else img.onload=ready;
  const choose=i=>{ astroSel=i; p.querySelectorAll('.face-ring,.helmet').forEach(el=>el.classList.toggle('sel',+el.dataset.i===i));
    const r=p.querySelector('#face-r'); r.value=(fs[i].r*100).toFixed(1); r.previousElementSibling.textContent=`Size of circle ${i+1}`; };
  p.querySelectorAll('.helmet').forEach(b=>b.onclick=()=>choose(+b.dataset.i));
  let drag=null;
  box.addEventListener('pointerdown',e=>{ const ring=e.target.closest('.face-ring'); const rect=img.getBoundingClientRect();
    let i; if(ring) i=+ring.dataset.i; else { i=astroSel; }                       // tapping the photo moves the selected circle there
    choose(i); drag={i,rect}; box.setPointerCapture(e.pointerId); move(e); e.preventDefault(); });
  const move=e=>{ if(!drag) return; const f=fs[drag.i], rc=drag.rect;
    f.x=Math.min(1,Math.max(0,(e.clientX-rc.left)/rc.width)); f.y=Math.min(1,Math.max(0,(e.clientY-rc.top)/rc.height)); sync(drag.i); };
  box.addEventListener('pointermove',move);
  const end=()=>{ if(!drag) return; drag=null; scheduleSave(); refresh(); };
  box.addEventListener('pointerup',end); box.addEventListener('pointercancel',end);
  const r=p.querySelector('#face-r');
  r.oninput=()=>{ fs[astroSel].r=+r.value/100; sync(astroSel); scheduleSave(); };
  r.onchange=()=>refresh();
}

/* ---------- sketchbook photo spots ---------- */
function slotLabel(i){ const page=Math.floor(i/2)+1, spread=Math.ceil(page/2); return `Spread ${spread} · ${page%2?'left':'right'} page, ${i%2?'second':'first'} photo`; }
function slotHTML(key,label){
  const sb=state.sketchbook, src = key==='cover' ? sb.cover : sb.photos[key];
  const fallback = key==='cover' ? '' : photoAt(key), img = src || fallback, custom=!!src;
  const fp=(img&&state.focus&&state.focus[img])||'50% 50%';
  return `<div class="slot ${custom?'':'auto'}" data-slot="${key}">
    <button class="slot-pic" data-pick="${key}" aria-label="${custom?'Replace':'Add'} photo: ${label}">${img?`<img src="${img}" alt="" style="object-position:${fp}">`:'<span aria-hidden="true">+</span>'}</button>
    <input type="file" accept="image/*" hidden data-slot-file="${key}">
    <div class="slot-meta"><span>${label}</span><small>${custom?'Your photo':key==='cover'?'Optional · shows the title only if empty':'Using a Basics photo'}</small></div>
    ${img?`<button class="icon-btn slot-adj" data-adj="${esc(img)}" aria-label="Reposition photo: ${label}" title="Reposition">⤢</button>`:''}
    ${custom?`<button class="icon-btn" data-slot-rm="${key}" aria-label="Remove photo: ${label}">×</button>`:'<span></span>'}
  </div>`;
}
function sketchPhotosHTML(){
  const n=state.sketchbook.pages*2, own=Object.keys(state.sketchbook.photos).filter(k=>+k<n).length;
  let h=`<span class="flabel">Photos on the pages</span><p class="hint" style="margin:-2px 0 10px">${own} of ${n} spots have their own photo. Empty spots use your Basics photos. Tap a photo, or drop one on it, to replace it.</p><div class="slots">`;
  h+=slotHTML('cover','Cover');
  for(let i=0;i<n;i++) h+=slotHTML(i,slotLabel(i));
  h+=`</div><label class="add-btn bulk"><input type="file" id="sb-bulk" accept="image/*" multiple hidden>+ Upload several to fill the empty spots</label><div style="height:18px"></div>`;
  return h;
}
async function setSlot(key,file){
  if(!file||!file.type.startsWith('image/')) return;
  setStatus(true);
  try{ const url=await uploadPhoto(file); if(key==='cover') state.sketchbook.cover=url; else state.sketchbook.photos[key]=url; }
  catch(e){ toast(e.message||'That photo could not be uploaded.', true); }
  renderPanel(); refresh(true);
}
function wireSlots(p){
  p.querySelectorAll('[data-pick]').forEach(b=>b.onclick=()=>p.querySelector(`[data-slot-file="${b.dataset.pick}"]`).click());
  p.querySelectorAll('[data-slot-file]').forEach(inp=>inp.onchange=()=>{ const k=inp.dataset.slotFile; setSlot(k==='cover'?'cover':+k, inp.files[0]); });
  p.querySelectorAll('[data-slot-rm]').forEach(b=>b.onclick=()=>{ const k=b.dataset.slotRm; if(k==='cover') state.sketchbook.cover=''; else delete state.sketchbook.photos[k]; renderPanel(); refresh(true); });
  p.querySelectorAll('.slot').forEach(el=>{
    el.addEventListener('dragover',e=>{e.preventDefault();el.classList.add('over')});
    el.addEventListener('dragleave',()=>el.classList.remove('over'));
    el.addEventListener('drop',e=>{e.preventDefault();el.classList.remove('over');const k=el.dataset.slot;setSlot(k==='cover'?'cover':+k,e.dataTransfer.files[0]);});
  });
  const bulk=p.querySelector('#sb-bulk');
  if(bulk) bulk.onchange=async()=>{
    const files=[...bulk.files].filter(f=>f.type.startsWith('image/')), n=state.sketchbook.pages*2;
    const empty=[]; for(let i=0;i<n;i++) if(!state.sketchbook.photos[i]) empty.push(i);
    setStatus(true);
    for(let j=0;j<files.length&&j<empty.length;j++){
      bulk.parentElement.lastChild.textContent=` Uploading ${j+1} of ${Math.min(files.length,empty.length)}…`;
      try{ state.sketchbook.photos[empty[j]]=await uploadPhoto(files[j]); }catch(e){ toast(e.message, true); break; }
    }
    renderPanel(); refresh(true);
  };
}

function renderPanel(){
  if(active==='visits') return renderVisits();
  if(active==='replies') return renderReplies();
  const S=SCHEMA[active], p=$('#panel');
  let h = `<div class="p-head"><h2>${S.title}</h2>`;
  if(active!=='basics') h += `<button class="toggle" role="switch" aria-checked="${state.show[active]}" id="shown"><span class="sw"></span>${state.show[active]?'Shown':'Hidden'}</button>`;
  h += `</div><p class="p-desc">${S.desc}</p>`;

  if(active==='basics'){
    h += `<div class="field"><label for="f-name">Their name</label><input class="inp" id="f-name" value="${esc(state.name)}"><p class="hint">Type {name} in any text and it becomes their name.</p></div>`;
    h += `<div class="field"><label for="f-date">Opens on</label><div class="row2"><input class="inp" type="date" id="f-date" value="${esc(state.unlock.date)}"><select class="inp" id="f-tz" style="width:100%" aria-label="Time zone for midnight">${TZ.map(z=>`<option value="${z[0]}" ${z[0]===state.unlock.tz?'selected':''}>${z[1]}</option>`).join('')}</select></div><p class="hint" id="unlock-note">${esc(unlockNote())}</p>${state.unlock.date?'<button class="link-btn" id="clear-date" style="padding:4px 0">Remove date</button>':''}</div>`;
    h += `<span class="flabel">Photos</span>`;
    if(!state.photos.length) h += `<p class="empty-note">Placeholder images are showing. Add 10 or more photos of them for the best result.</p>`;
    h += `<div class="photos">${state.photos.map((src,i)=>`<div class="ph${(state.focus&&state.focus[src])?' adj':''}"><img src="${src}" alt="Photo ${i+1}" style="object-position:${(state.focus&&state.focus[src])||'50% 50%'}"><span class="n">${i+1}</span><button class="ph-adj" data-adj="${esc(src)}" type="button" aria-label="Reposition photo ${i+1}">⤢</button><button data-rm="${i}" aria-label="Remove photo ${i+1}">×</button></div>`).join('')}</div>`;
    h += `<label class="drop" id="drop"><input type="file" id="file" accept="image/*" multiple hidden><strong>Add photos</strong><br>or drop them here</label><p class="hint">Photos are reused in order across sections. Up to ${siteCfg.maxPhotos||100} photos and videos per gift (videos in the Glimpse tab).</p>`;
    h += songHTML();
    if(session) h += `<div class="danger-zone"><button class="link-btn danger" id="delete-gift">Delete this gift</button><p class="hint">Removes the gift, its link and every photo for good.${meta.status==='paid'?' The link will stop working. This does not refund the payment.':''}</p></div>`;
  } else {
    let half=[];
    (S.fields||[]).forEach(f=>{
      if(f.half){ half.push(fieldHTML(active,f)); if(half.length===2){ h+=`<div class="row2">${half.join('')}</div>`; half=[]; } }
      else h+=fieldHTML(active,f);
    });
    if(S.hint) h+=`<p class="hint" style="margin-top:-8px;margin-bottom:16px">${S.hint}</p>`;
    if(S.extra==='sketchPhotos') h+=sketchPhotosHTML();
    if(S.extra==='puzzlePhoto') h+=puzzlePhotoHTML();
    if(S.extra==='astro') h+=astroHTML();
    if(S.extra==='glimpsePics') h+=glimpsePicsHTML();
    if(S.list){
      const items=state[active].items;
      h += `<span class="flabel">${S.list.label}</span>`;
      const pics=state[active].pics||[];
      h += items.map((v,i)=>{
        let thumb='';
        if(S.list.offset!==null){ const u=pics[i]||photoAt(i+S.list.offset); const fp=(state.focus&&state.focus[u])||'50% 50%';
          thumb=`<div class="pick-wrap"><button type="button" class="pick-thumb${pics[i]?' set':''}" data-pick-i="${i}" title="Choose a photo" aria-label="Choose photo for ${i+1}"><img src="${esc(u)}" alt="" style="object-position:${fp}"><span class="pick-ed" aria-hidden="true">✎</span></button><button type="button" class="pick-adj" data-adj="${esc(u)}" title="Reposition" aria-label="Reposition photo ${i+1}">⤢</button></div>`; }
        return `<div class="list-row" ${S.list.offset===null?'style="grid-template-columns:1fr 30px"':''}>${thumb}<input class="inp" data-item="${i}" value="${esc(v)}" aria-label="${S.list.label} ${i+1}"><button class="icon-btn" data-del="${i}" aria-label="Remove ${i+1}">×</button></div>`;
      }).join('');
      if(!(S.list.max&&items.length>=S.list.max)) h += `<button class="add-btn" id="add-item">+ ${S.list.add}</button>`;
      if(S.list.hint) h+=`<p class="hint">${S.list.hint}</p>`;
      else if(S.list.offset!==null) h+=`<p class="hint">Tap a photo to choose which one shows here, or leave it to use the next photo from Basics.</p>`;
    }
  }
  p.innerHTML=h;
  wirePanel();
}

function wirePanel(){
  const p=$('#panel');
  if(active==='sketchbook') wireSlots(p);
  if(active==='puzzle') wirePuzzlePhoto(p);
  if(active==='galaxy') wireAstro(p);
  if(active==='glimpse') wireGlimpse(p);
  const t=$('#shown'); if(t) t.onclick=()=>{ state.show[active]=!state.show[active]; renderTabs(); renderPanel(); refresh(true); };
  p.querySelectorAll('[data-sec]').forEach(el=>el.oninput=()=>{
    state[el.dataset.sec][el.dataset.k] = el.type==='checkbox' ? el.checked : el.type==='number' ? Math.max(0,parseInt(el.value)||0) : (el.tagName==='SELECT' && /^\d+$/.test(el.value)) ? parseInt(el.value) : el.value;
    if('rerender' in el.dataset) renderPanel(); refresh();
  });
  p.querySelectorAll('[data-item]').forEach(el=>el.oninput=()=>{ state[active].items[+el.dataset.item]=el.value; refresh(); });
  p.querySelectorAll('[data-del]').forEach(el=>el.onclick=()=>{ const i=+el.dataset.del; state[active].items.splice(i,1); if(state[active].pics) state[active].pics.splice(i,1); renderPanel(); refresh(); });
  p.querySelectorAll('[data-pick-i]').forEach(b=>b.onclick=()=>{ const i=+b.dataset.pickI; state[active].pics=state[active].pics||[];
    openPhotoPicker(state[active].pics[i]||'', url=>{ state[active].pics[i]=url||''; renderPanel(); refresh(true); }); });
  const add=$('#add-item'); if(add) add.onclick=()=>{ state[active].items.push(''); renderPanel(); const ins=p.querySelectorAll('[data-item]'); ins[ins.length-1]?.focus(); };
  const nm=$('#f-name'); if(nm) nm.oninput=()=>{ state.name=nm.value; renderTabs(); renderTop(); refresh(); };
  wireSong(p);
  const del=$('#delete-gift'); if(del) del.onclick=async()=>{
    if(!confirm(`Delete this gift for ${state.name.trim()||'them'}? This can't be undone.`)) return;
    try{ await api(`gifts/${session.id}`,{method:'DELETE'}); forget(session.id); dirty=false; location.href='/create'; }catch(e){ toast(e.message,true); }
  };
  const fd=$('#f-date'), ftz=$('#f-tz');
  if(fd){ fd.onchange=()=>{ state.unlock.date=fd.value; renderPanel(); refresh(true); };
          ftz.onchange=()=>{ state.unlock.tz=ftz.value; $('#unlock-note').textContent=unlockNote(); refresh(true); }; }
  const cd=$('#clear-date'); if(cd) cd.onclick=()=>{ state.unlock.date=''; renderPanel(); refresh(true); };
  p.querySelectorAll('[data-rm]').forEach(el=>el.onclick=()=>{ const u=state.photos[+el.dataset.rm]; state.photos.splice(+el.dataset.rm,1); if(state.focus) delete state.focus[u]; renderPanel(); refresh(); });
  p.querySelectorAll('[data-adj]').forEach(el=>el.onclick=e=>{ e.preventDefault(); e.stopPropagation(); openFocus(el.dataset.adj); });
  const file=$('#file'), drop=$('#drop');
  if(file){
    file.onchange=()=>addFiles(file.files);
    ['dragenter','dragover'].forEach(ev=>drop.addEventListener(ev,e=>{e.preventDefault();drop.classList.add('over')}));
    ['dragleave','drop'].forEach(ev=>drop.addEventListener(ev,e=>{e.preventDefault();drop.classList.remove('over')}));
    drop.addEventListener('drop',e=>addFiles(e.dataTransfer.files));
  }
}

/* Photos are resized in the browser (max 1600px JPEG), then uploaded to storage. Only URLs are saved. */
function shrink(file){
  return new Promise((res,rej)=>{
    const url=URL.createObjectURL(file), img=new Image();
    img.onload=()=>{
      const max=1600, k=Math.min(1,max/Math.max(img.width,img.height));
      const c=document.createElement('canvas'); c.width=Math.round(img.width*k); c.height=Math.round(img.height*k);
      c.getContext('2d').drawImage(img,0,0,c.width,c.height); URL.revokeObjectURL(url);
      c.toBlob(b=>b?res(b):rej(new Error('Could not read that image.')),'image/jpeg',.84);
    };
    img.onerror=()=>{URL.revokeObjectURL(url);rej(new Error(`${file.name} isn't an image we can read. Try a JPEG or PNG.`))};
    img.src=url;
  });
}
async function uploadPhoto(file){
  const blob=await shrink(file);
  await ensureGift();
  const r=await api(`gifts/${session.id}/photos`,{method:'POST',body:blob,raw:true,headers:{'content-type':'image/jpeg'}});
  return r.url;
}
async function addFiles(list){
  const files=[...list].filter(f=>f.type.startsWith('image/'));
  if(!files.length) return;
  const label=$('#drop strong');
  for(let i=0;i<files.length;i++){
    if(label) label.textContent=`Uploading ${i+1} of ${files.length}…`;
    try{ state.photos.push(await uploadPhoto(files[i])); }catch(e){ toast(e.message||'Upload failed.', true); break; }
  }
  renderPanel(); refresh(true);
}

/* ---------- reposition a photo (focal point) — applies wherever that photo shows ---------- */
function parsePos(s){ const m=String(s||'').match(/(\d+)% (\d+)%/); return m?{x:+m[1],y:+m[2]}:{x:50,y:50}; }
function openFocus(url){
  let d=$('#focus-dlg');
  if(!d){ d=document.createElement('dialog'); d.id='focus-dlg'; d.className='picker-dlg focus-dlg'; document.body.appendChild(d); }
  const pos=parsePos((state.focus&&state.focus[url])||'50% 50%');
  d.innerHTML=`<div class="picker-hd"><strong>Reposition photo</strong><button type="button" class="icon-btn" id="fc-close" aria-label="Close">×</button></div>
    <div class="fc-body"><p class="hint" style="margin:0 0 10px">Drag to choose what stays in view — this photo is cropped to fit each frame. It applies on every page.</p>
    <div class="fc-frame" id="fc-frame"><img src="${esc(url)}" alt="" draggable="false"><span class="fc-dot"></span></div>
    <div class="fc-actions"><button type="button" class="ghost-btn" id="fc-reset">Center</button><button type="button" class="add-btn" id="fc-save" style="margin:0;flex:1">Done</button></div></div>`;
  const frame=d.querySelector('#fc-frame'), img=frame.querySelector('img'), dot=frame.querySelector('.fc-dot');
  function place(){ img.style.objectPosition=pos.x+'% '+pos.y+'%'; dot.style.left=pos.x+'%'; dot.style.top=pos.y+'%'; }
  function set(e){ const r=frame.getBoundingClientRect(); pos.x=Math.round(Math.max(0,Math.min(100,(e.clientX-r.left)/r.width*100))); pos.y=Math.round(Math.max(0,Math.min(100,(e.clientY-r.top)/r.height*100))); place(); }
  let drag=false;
  frame.addEventListener('pointerdown',e=>{drag=true;try{frame.setPointerCapture(e.pointerId)}catch(_){}set(e);});
  frame.addEventListener('pointermove',e=>{if(drag)set(e);});
  frame.addEventListener('pointerup',()=>drag=false);
  frame.addEventListener('pointercancel',()=>drag=false);
  place();
  d.querySelector('#fc-reset').onclick=()=>{pos.x=50;pos.y=50;place();};
  d.querySelector('#fc-close').onclick=()=>d.close();
  d.querySelector('#fc-save').onclick=()=>{ state.focus=state.focus||{}; if(pos.x===50&&pos.y===50) delete state.focus[url]; else state.focus[url]=pos.x+'% '+pos.y+'%'; renderPanel(); refresh(true); d.close(); };
  d.onclick=e=>{ if(e.target===d) d.close(); };
  d.showModal();
}

/* ---------- shared photo picker: choose one of the uploaded photos for a slot ---------- */
function openPhotoPicker(current, onChoose){
  if(!state.photos.length){ toast('Add photos in Basics first, then you can choose them here.', true); return; }
  let d=$('#photo-picker');
  if(!d){ d=document.createElement('dialog'); d.id='photo-picker'; d.className='picker-dlg'; document.body.appendChild(d); }
  d.innerHTML=`<div class="picker-hd"><strong>Choose a photo</strong><button type="button" class="icon-btn" id="pk-close" aria-label="Close">×</button></div>
    <div class="picker-grid">
      <button type="button" class="pk pk-auto${current?'':' on'}" data-pk=""><span>Auto</span><small>next in order</small></button>
      ${state.photos.map(u=>`<button type="button" class="pk${current===u?' on':''}" data-pk="${esc(u)}"><img src="${esc(u)}" alt=""></button>`).join('')}
    </div>`;
  d.querySelector('#pk-close').onclick=()=>d.close();
  d.querySelectorAll('[data-pk]').forEach(b=>b.onclick=()=>{ onChoose(b.dataset.pk); d.close(); });
  d.onclick=e=>{ if(e.target===d) d.close(); };   // click the backdrop to close
  d.showModal();
}

/* ---------- glimpse: pick which photos/videos play, and upload videos ---------- */
function glTile(m,on,idx,total){
  const fp=(state.focus&&state.focus[m.u])||'50% 50%';
  const media = m.v
    ? `<video src="${esc(m.u)}" muted playsinline preload="metadata"></video><span class="glp-v" aria-hidden="true">▶</span><button class="glp-rm" data-vrm="${esc(m.u)}" type="button" aria-label="Delete this video">×</button>`
    : `<img src="${esc(m.u)}" alt="" style="object-position:${fp}"><button class="glp-adj" data-adj="${esc(m.u)}" type="button" title="Reposition" aria-label="Reposition photo">⤢</button>`;
  const ord = on ? `<button type="button" class="glp-grab" title="Drag to move" aria-label="Position ${idx+1} of ${total}. Drag, or use the arrow keys, to move"><span aria-hidden="true">⠿</span><b>${idx+1}</b></button>` : '';
  return `<label class="glp${on?' on':''}"><input type="checkbox" data-gl="${esc(m.u)}" ${on?'checked':''}>${media}<span class="glp-tick" aria-hidden="true">✓</span>${ord}</label>`;
}
function glimpsePicsHTML(){
  const vids=state.videos||[];
  const all=[...state.photos.map(u=>({u,v:false})),...vids.map(u=>({u,v:true}))];
  const byUrl={}; all.forEach(m=>byUrl[m.u]=m);
  const explicit=state.glimpse.pics&&state.glimpse.pics.length;
  const selUrls=explicit ? state.glimpse.pics.filter(u=>byUrl[u]) : state.photos.slice(); // empty = all photos, in order
  const selSet=new Set(selUrls);
  const unsel=all.filter(m=>!selSet.has(m.u));
  const speed=state.glimpse.speed||'medium';
  let h=`<span class="flabel">What plays in the glimpse</span>`;
  if(!all.length) h+=`<p class="empty-note">Add photos in Basics first — they'll appear here to choose from. You can add videos below.</p>`;
  else{
    h+=`<div class="gl-bulk"><button type="button" class="ghost-btn" id="gl-all">Select all</button><button type="button" class="ghost-btn" id="gl-photos">Photos only</button></div>`;
    h+=`<p class="hint" style="margin:6px 0 10px">Tick what to include. Drag to set the order they play (on a phone, drag the ⠿ handle).${explicit?'':' All photos are on by default.'}</p>`;
    h+=`<div class="glpick">`+selUrls.map((u,idx)=>glTile(byUrl[u],true,idx,selUrls.length)).join('')+unsel.map(m=>glTile(m,false)).join('')+`</div>`;
  }
  h+=`<div class="field"><label for="gl-speed">Animation speed</label><select class="inp" id="gl-speed" style="width:100%"><option value="slow"${speed==='slow'?' selected':''}>Slow — 6s a photo</option><option value="medium"${speed==='medium'?' selected':''}>Medium — 4s a photo</option><option value="fast"${speed==='fast'?' selected':''}>Fast — 2.5s a photo</option></select></div>`;
  h+=`<label class="drop sm" id="vdrop"><input type="file" id="vfile" accept="video/mp4,video/webm,video/quicktime" multiple hidden><strong>Add videos</strong><br>or drop them here</label><p class="hint">Videos play in the glimpse only. Up to ${siteCfg.maxVideoMb||60} MB each, and ${siteCfg.maxPhotos||100} photos and videos in total.</p>`;
  return h;
}
function wireGlimpse(p){
  const allMedia=()=>[...state.photos,...(state.videos||[])];
  p.querySelectorAll('[data-gl]').forEach(cb=>cb.onchange=()=>{
    const checked=new Set([...p.querySelectorAll('[data-gl]')].filter(x=>x.checked).map(x=>x.dataset.gl));
    const base=(state.glimpse.pics&&state.glimpse.pics.length)?state.glimpse.pics:state.photos; // current order
    const prev=base.filter(u=>checked.has(u));                                  // keep existing order
    const added=allMedia().filter(u=>checked.has(u)&&!prev.includes(u));        // new ones at the end
    state.glimpse.pics=[...prev,...added];
    renderPanel(); refresh(true);
  });
  wireGlimpseDrag(p.querySelector('.glpick'));
  const ba=p.querySelector('#gl-all'); if(ba) ba.onclick=()=>{ state.glimpse.pics=allMedia(); renderPanel(); refresh(true); };
  const bp=p.querySelector('#gl-photos'); if(bp) bp.onclick=()=>{ state.glimpse.pics=state.photos.slice(); renderPanel(); refresh(true); };
  const sp=p.querySelector('#gl-speed'); if(sp) sp.onchange=()=>{ state.glimpse.speed=sp.value; refresh(true); };
  p.querySelectorAll('[data-vrm]').forEach(b=>b.onclick=e=>{
    e.preventDefault(); e.stopPropagation();
    const u=b.dataset.vrm;
    state.videos=(state.videos||[]).filter(x=>x!==u);
    state.glimpse.pics=(state.glimpse.pics||[]).filter(x=>x!==u);
    renderPanel(); refresh(true);
  });
  const vf=p.querySelector('#vfile'), vd=p.querySelector('#vdrop');
  if(vf){
    vf.onchange=()=>addVideos(vf.files);
    ['dragenter','dragover'].forEach(ev=>vd.addEventListener(ev,e=>{e.preventDefault();vd.classList.add('over')}));
    ['dragleave','drop'].forEach(ev=>vd.addEventListener(ev,e=>{e.preventDefault();vd.classList.remove('over')}));
    vd.addEventListener('drop',e=>addVideos(e.dataTransfer.files));
  }
}
/* drag a ticked photo or video to change when it plays. Mouse: drag it from anywhere. Touch: drag its ⠿ handle, so
   swiping on the photos still scrolls the page. Keyboard: arrow keys on the handle. */
function wireGlimpseDrag(grid){
  if(!grid) return;
  const tiles=()=>[...grid.querySelectorAll('.glp.on')];
  const renumber=()=>{ const all=tiles(); all.forEach((el,i)=>{ const g=el.querySelector('.glp-grab'); g.querySelector('b').textContent=i+1;
    g.setAttribute('aria-label',`Position ${i+1} of ${all.length}. Drag, or use the arrow keys, to move`); }); };
  const commit=()=>{ state.glimpse.pics=tiles().map(el=>el.querySelector('[data-gl]').dataset.gl); refresh(true); };
  const moveTo=(tile,to)=>{ const all=tiles(), from=all.indexOf(tile); if(to===from||to<0||to>=all.length) return false;
    all[to][to>from?'after':'before'](tile); renumber(); return true; };
  let d=null;
  const begin=()=>{
    const r=d.tile.getBoundingClientRect(); d.dx=d.x0-r.left; d.dy=d.y0-r.top;
    d.before=tiles();
    d.ghost=d.tile.cloneNode(true); d.ghost.classList.add('glp-ghost'); d.ghost.style.width=r.width+'px'; d.ghost.style.height=r.height+'px';
    document.body.appendChild(d.ghost); d.tile.classList.add('dragging'); d.on=true;
    try{ grid.setPointerCapture(d.id); }catch{}
    d.raf=requestAnimationFrame(tick);
  };
  const place=()=>{
    d.ghost.style.transform=`translate(${d.x-d.dx}px,${d.y-d.dy}px) scale(1.06)`;
    const over=document.elementFromPoint(d.x,d.y), t=over&&over.closest('.glp.on');
    if(t&&t!==d.tile&&grid.contains(t)) moveTo(d.tile,tiles().indexOf(t));
  };
  const tick=()=>{   // near the top or bottom edge: scroll, so photos can be dragged further than one screen
    if(!d||!d.on) return;
    const panel=$('#panel'), own=panel.scrollHeight>panel.clientHeight+1&&getComputedStyle(panel).overflowY!=='visible', r=panel.getBoundingClientRect();
    const top=own?Math.max(0,r.top):0, bottom=own?Math.min(innerHeight,r.bottom):innerHeight, edge=60;
    const v=d.y<top+edge?-9:d.y>bottom-edge?9:0;
    if(v){ (own?panel:window).scrollBy(0,v); place(); }
    d.raf=requestAnimationFrame(tick);
  };
  const end=keep=>{
    if(!d) return; const was=d; d=null; if(!was.on) return;
    cancelAnimationFrame(was.raf); was.ghost.remove(); was.tile.classList.remove('dragging');
    const swallow=e=>{ e.preventDefault(); e.stopPropagation(); };   // letting go must not tick or untick the photo
    addEventListener('click',swallow,true); setTimeout(()=>removeEventListener('click',swallow,true),50);
    const changed=was.before.some((el,i)=>tiles()[i]!==el);
    if(!changed) return;
    if(keep) commit(); else renderPanel();
  };
  grid.addEventListener('dragstart',e=>e.preventDefault());   // stop the browser's own image dragging
  grid.addEventListener('pointerdown',e=>{
    const tile=e.target.closest('.glp.on'), grab=e.target.closest('.glp-grab');
    if(d||!tile||e.button||(!grab&&(e.pointerType!=='mouse'||e.target.closest('button')))) return;
    d={tile,id:e.pointerId,x0:e.clientX,y0:e.clientY,x:e.clientX,y:e.clientY,on:false};
  });
  grid.addEventListener('pointermove',e=>{
    if(!d||e.pointerId!==d.id) return;
    if(!d.on&&e.pointerType==='mouse'&&!e.buttons){ d=null; return; }
    d.x=e.clientX; d.y=e.clientY;
    if(!d.on){ if(Math.hypot(d.x-d.x0,d.y-d.y0)<6) return; begin(); }
    e.preventDefault(); place();
  });
  grid.addEventListener('pointerup',e=>{ if(d&&e.pointerId===d.id) end(true); });
  grid.addEventListener('pointercancel',e=>{ if(d&&e.pointerId===d.id) end(false); });
  grid.addEventListener('keydown',e=>{
    const grab=e.target.closest('.glp-grab'), step={ArrowLeft:-1,ArrowUp:-1,ArrowRight:1,ArrowDown:1}[e.key]; if(!grab||!step) return;
    e.preventDefault(); const tile=grab.closest('.glp');
    if(moveTo(tile,tiles().indexOf(tile)+step)){ grab.focus(); commit(); }
  });
}
async function addVideos(list){
  const files=[...list].filter(f=>/^video\/(mp4|webm|quicktime)$/.test(f.type));
  if(!files.length){ toast('Use an MP4, WebM or MOV video.',true); return; }
  const vd=$('#vdrop strong'); const limit=(siteCfg.maxVideoMb||60);
  for(let i=0;i<files.length;i++){
    const f=files[i];
    if(f.size>limit*1048576){ toast(`${f.name} is over ${limit} MB.`,true); continue; }
    try{
      if(vd) vd.textContent=`Uploading ${i+1} of ${files.length}…`;
      await ensureGift();
      const up=await api(`gifts/${session.id}/video-upload`,{method:'POST',body:{type:f.type,size:f.size,name:f.name}});
      await putWithProgress(up.uploadUrl,f,up.headers,pct=>{ if(vd) vd.textContent=`Uploading ${i+1} of ${files.length} · ${pct}%`; });
      state.videos=[...(state.videos||[]),up.url];
      const order=[...state.photos,...state.videos];                       // keep the new video switched on in the glimpse
      const picked=(state.glimpse.pics&&state.glimpse.pics.length)?new Set(state.glimpse.pics):new Set(state.photos);
      picked.add(up.url); state.glimpse.pics=order.filter(u=>picked.has(u));
      renderPanel(); refresh(true);
    }catch(e){ let m=e.message||'That video could not be uploaded.'; if(/music\.sql|song|mime|type|size|large|quota/i.test(m)) m='Storage refused the video. The site owner needs to run supabase/video.sql (it raises the size limit and allows video files).'; toast(m,true); break; }
  }
  renderPanel(); await saveNow();
}

/* ---------- server: session, autosave ---------- */
let session=null;      // { id, key }
let meta={status:'draft', slug:null, url:null, email:'', phone:''};
let lastSaveError='';
let booted=false, saveTimer=null, saving=false, saveAgain=false, dirty=false;
let siteCfg={priceInr:299, payments:'off', brand:'Giftpage'};

/* ---------- private site: builder password ---------- */
const BKEY='giftpage:builder';
const builderKey=()=>{ try{ return localStorage.getItem(BKEY)||''; }catch{ return ''; } };
let loginWait=null;
function askPassword(msg){
  if(loginWait) return loginWait;
  loginWait=new Promise(resolve=>{
    const d=$('#dlg-login'), inp=$('#login-pass'), err=$('#login-err'), go=$('#login-go');
    err.textContent=msg||''; inp.value=''; d.showModal(); setTimeout(()=>inp.focus(),50);
    d.oncancel=e=>e.preventDefault();          // can't close it without the password
    $('#login-form').onsubmit=async e=>{
      e.preventDefault(); err.textContent=''; go.disabled=true; go.textContent='Checking…';
      try{
        const r=await fetch('/api/builder-login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({password:inp.value})});
        const j=await r.json().catch(()=>({}));
        if(!r.ok) throw new Error(j.error||"That password isn't right.");
        try{ if(j.token) localStorage.setItem(BKEY,j.token); }catch{}
        d.close(); loginWait=null; resolve();
      }catch(x){ err.textContent=x.message; inp.select(); }
      go.disabled=false; go.textContent='Unlock';
    };
  });
  return loginWait;
}
async function api(path,opts={}){
  try{ return await apiOnce(path,opts); }
  catch(e){
    if(e.status===401&&e.data&&e.data.needLogin){
      try{ localStorage.removeItem(BKEY); }catch{}
      await askPassword(builderKey()?'':'Your session ended. Enter the builder password again.');
      return apiOnce(path,opts);
    }
    throw e;
  }
}
async function apiOnce(path,{method='GET',body,headers={},raw=false}={}){
  const h={...headers}; if(session) h['x-edit-key']=session.key;
  const bk=builderKey(); if(bk) h['x-builder-key']=bk;
  let b=body; if(body!==undefined&&!raw){ h['content-type']='application/json'; b=JSON.stringify(body); }
  let r; try{ r=await fetch('/api/'+path,{method,headers:h,body:b}); }catch(e){ throw new Error("You seem to be offline. We'll keep trying."); }
  const data=await r.json().catch(()=>({}));
  if(!r.ok){ const e=new Error(data.error||`Request failed (${r.status})`); e.status=r.status; e.data=data; throw e; }
  return data;
}
async function ensureGift(){
  if(session) return session;
  if(ensureGift.p) return ensureGift.p;
  ensureGift.p=(async()=>{
    const r=await api('gifts',{method:'POST',body:{config:state}});
    session={id:r.id,key:r.key};
    history.replaceState(null,'',`/create?id=${r.id}&key=${encodeURIComponent(r.key)}`);
    remember(); return session;
  })();
  try{ return await ensureGift.p; } finally{ ensureGift.p=null; }
}
function setSave(text,warn){ const el=$('#save-status'); el.textContent=text; el.classList.toggle('warn',!!warn); }
function scheduleSave(){
  if(!booted) return;
  dirty=true; setSave('Unsaved changes');
  clearTimeout(saveTimer); saveTimer=setTimeout(saveNow,1200);
}
async function saveNow(){
  clearTimeout(saveTimer);
  if(saving){ saveAgain=true; return; }
  if(!dirty && session) return;
  saving=true; setSave('Saving…');
  try{
    await ensureGift();
    dirty=false;
    await api(`gifts/${session.id}`,{method:'PUT',body:{config:state}});
    setSave(meta.status==='paid'?'Saved · changes are live':'Saved'); remember(); lastSaveError='';
  }catch(e){
    if(e.message!==lastSaveError){ lastSaveError=e.message; toast(`Couldn't save: ${e.message}`,true); }
    dirty=true; setSave('Not saved yet, retrying…',true); saveTimer=setTimeout(saveNow,5000);
    if(e.status===403||e.status===404) { setSave(e.message,true); clearTimeout(saveTimer); }
  }finally{
    saving=false; if(saveAgain){ saveAgain=false; saveNow(); }
  }
}
addEventListener('beforeunload',e=>{ if(dirty||saving||songDraft||songBusy){ e.preventDefault(); e.returnValue=''; } });

/* ---------- "Your gifts" (kept on this device) ---------- */
const MINE='giftpage:gifts';
const mine=()=>{ try{ return JSON.parse(localStorage.getItem(MINE))||[]; }catch{ return []; } };
function remember(){
  if(!session) return;
  const list=mine().filter(g=>g.id!==session.id);
  list.unshift({id:session.id,key:session.key,name:state.name.trim()||'Untitled',status:meta.status,slug:meta.slug,updated:Date.now()});
  try{ localStorage.setItem(MINE,JSON.stringify(list.slice(0,30))); }catch{}
}
function forget(id){ try{ localStorage.setItem(MINE,JSON.stringify(mine().filter(g=>g.id!==id))); }catch{} }
function renderMine(){
  const list=mine(), box=$('#mine-list');
  box.innerHTML = list.length ? list.map(g=>`<div class="mine-row${session&&g.id===session.id?' current':''}">
      <a class="mine-item" href="/create?id=${g.id}&key=${encodeURIComponent(g.key)}"><span>${esc(g.name)}</span><small>${g.status==='paid'?'Live':'Draft'} · ${new Date(g.updated).toLocaleDateString()}</small></a>
      <button class="mine-del" data-mid="${g.id}" data-mkey="${encodeURIComponent(g.key)}" data-mname="${esc(g.name)}" aria-label="Delete ${esc(g.name)}" title="Delete this gift">×</button>
    </div>`).join('')
    : `<p class="hint" style="padding:8px 10px">Gifts you make on this device show up here.</p>`;
  box.querySelectorAll('.mine-del').forEach(b=>b.onclick=async()=>{
    const id=b.dataset.mid, key=decodeURIComponent(b.dataset.mkey), nm=b.dataset.mname||'this gift';
    if(!confirm(`Delete “${nm}”? This removes the gift, its link and every photo and video for good. This can't be undone.`)) return;
    try{
      const h={'x-edit-key':key}; const bk=builderKey(); if(bk) h['x-builder-key']=bk;
      const r=await fetch(`/api/gifts/${id}`,{method:'DELETE',headers:h});
      if(!r.ok && r.status!==404) throw new Error('Could not delete that gift.');
      forget(id);
      if(session&&session.id===id){ dirty=false; location.href='/create'; return; }
      renderMine(); toast('Gift deleted.');
    }catch(e){ toast(e.message||'Could not delete that gift.',true); }
  });
}

/* ---------- toasts ---------- */
function toast(msg,warn){
  const t=document.createElement('div'); t.className='toast'+(warn?' warn':''); t.setAttribute('role','status'); t.textContent=msg;
  $('#toasts').appendChild(t); setTimeout(()=>t.remove(),5200);
}

/* ---------- top bar ---------- */
/* ---------- Visits: when the published link was opened, and on what kind of device ---------- */
let visitsData=null;
const visitTime=t=>new Date(t).toLocaleString([], {day:'numeric',month:'short',hour:'numeric',minute:'2-digit'});
function ago(t){ const s=Math.round((Date.now()-t)/1000); if(s<60) return 'just now'; const m=Math.round(s/60); if(m<60) return `${m} min ago`;
  const h=Math.round(m/60); if(h<24) return `${h} hour${h===1?'':'s'} ago`; const d=Math.round(h/24); return `${d} day${d===1?'':'s'} ago`; }
const deviceIcon=d=>/iPhone|Android phone/.test(d)?'📱':/iPad|tablet/.test(d)?'📲':'💻';
async function renderVisits(){
  const p=$('#panel');
  const head=`<div class="p-head"><h2>Visits</h2><button class="ghost-btn" id="v-refresh" type="button">Refresh</button></div>
    <p class="p-desc">Each time your gift link is opened. It shows the kind of device and an approximate location from their IP address (city-level at best, never a street address or GPS), not who it was. Your own visits on this device aren't counted.</p>`;
  if(!visitsData){ p.innerHTML=head+`<p class="hint">Loading…</p>`; }
  try{ visitsData=await api(`gifts/${session.id}/visits`); }catch(e){ visitsData={visits:[],error:e.message}; }
  if(active!=='visits') return;
  const v=visitsData.visits||[], views=v.filter(x=>x.event==='view'), opens=v.filter(x=>x.event==='open');
  const devices=new Set(v.map(x=>`${x.device}|${x.os}|${x.browser}`)).size;
  const places=new Set(v.map(x=>x.location).filter(Boolean));
  let h=head;
  if(visitsData.error) h+=`<p class="empty-note">${esc(visitsData.error)}</p>`;
  h+=`<div class="v-stats">
      <div><b>${views.length}</b><span>link opened</span></div>
      <div><b>${opens.length}</b><span>gift opened</span></div>
      <div><b>${devices}</b><span>device${devices===1?'':'s'}</span></div>
      <div><b>${places.size||'–'}</b><span>place${places.size===1?'':'s'}</span></div>
    </div>`;
  if(places.size) h+=`<p class="hint" style="margin:-4px 0 14px">Opened from: ${esc([...places].slice(0,8).join(' · '))}${places.size>8?' …':''}</p>`;
  if(v.length){
    const first=v[v.length-1];
    h+=`<p class="hint" style="margin:-4px 0 14px">First opened ${esc(visitTime(first.at))} (${ago(first.at)}).</p>
      <button class="ghost-btn" id="v-csv" type="button" style="margin-bottom:14px">Download as CSV</button>
      <ol class="v-list">${v.map(x=>`<li class="v-item ${x.event}">
        <span class="v-ic" aria-hidden="true">${deviceIcon(x.device)}</span>
        <div><b>${x.event==='open'?'Opened the gift':'Opened the link'}</b>
          <span class="v-dev">${esc(x.device)}${x.os?' · '+esc(x.os):''}${x.browser?' · '+esc(x.browser):''}</span>${x.location?`<span class="v-loc">📍 ${esc(x.location)}</span>`:''}${x.page?`<span class="v-page">${x.pages&&x.page>=x.pages?'✓ reached the end':'reached '+x.page+(x.pages?'/'+x.pages:'')}</span>`:''}</div>
        <time title="${esc(new Date(x.at).toString())}">${esc(visitTime(x.at))}<small>${ago(x.at)}</small></time></li>`).join('')}</ol>`;
  } else if(!visitsData.error) h+=`<p class="empty-note">No visits yet. When someone opens your link, it shows up here.</p>`;
  h+=`<p class="hint" style="margin-top:14px">“Opened the link” means they saw the page (or the countdown). “Opened the gift” means they pressed Open your gift. “Reached” shows the furthest page they scrolled to. Repeat visits from the same device within 10 minutes count once. Link previews in WhatsApp and similar apps aren't counted.</p>`;
  p.innerHTML=h;
  $('#v-refresh').onclick=()=>renderVisits();
  const csv=$('#v-csv'); if(csv) csv.onclick=()=>{
    const q=s=>`"${String(s??'').replace(/"/g,'""')}"`;
    const rows=[['time','event','device','system','browser','approx location','country','reached page','of pages'],...v.map(x=>[new Date(x.at).toISOString(),x.event==='open'?'opened gift':'opened link',x.device,x.os,x.browser,x.location,x.country,x.page||'',x.pages||''])];
    const url=URL.createObjectURL(new Blob([rows.map(r=>r.map(q).join(',')).join('\n')],{type:'text/csv'}));
    const a=document.createElement('a'); a.href=url; a.download=`visits-${meta.slug||'gift'}.csv`; document.body.appendChild(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(url),2000);
  };
}

/* ---------- Replies: what the birthday person sent back from the Gifts section ---------- */
let repliesData=null;
async function renderReplies(){
  const p=$('#panel');
  const head=`<div class="p-head"><h2>Replies</h2><button class="ghost-btn" id="r-refresh" type="button">Refresh</button></div>
    <p class="p-desc">What ${esc(state.name.trim()||'they')} sent back from the Gifts section — the options they ticked and anything they wrote. Only you see these.</p>`;
  if(!repliesData){ p.innerHTML=head+`<p class="hint">Loading…</p>`; }
  try{ repliesData=await api(`gifts/${session.id}/responses`); }catch(e){ repliesData={responses:[],error:e.message}; }
  if(active!=='replies') return;
  const r=repliesData.responses||[];
  const tally={};
  r.forEach(x=>(x.choices||[]).forEach(c=>{tally[c]=(tally[c]||0)+1}));
  const top=Object.entries(tally).sort((a,b)=>b[1]-a[1]);
  let h=head;
  if(repliesData.error) h+=`<p class="empty-note">${esc(repliesData.error)}</p>`;
  if(r.length){
    h+=`<div class="v-stats two"><div><b>${r.length}</b><span>repl${r.length===1?'y':'ies'}</span></div><div><b>${r.filter(x=>x.note&&x.note.trim()).length}</b><span>with a note</span></div></div>`;
    if(top.length) h+=`<span class="flabel">Most wanted</span><div class="r-tally">${top.map(([c,n])=>`<span class="r-chip"><b>${n}</b> ${esc(c)}</span>`).join('')}</div>`;
    h+=`<button class="ghost-btn" id="r-csv" type="button" style="margin:4px 0 14px">Download as CSV</button>`;
    h+=`<ol class="r-list">${r.map(x=>`<li class="r-item">
      <time title="${esc(new Date(x.at).toString())}">${esc(visitTime(x.at))} · ${ago(x.at)}</time>
      ${(x.choices&&x.choices.length)?`<div class="r-picks">${x.choices.map(c=>`<span class="r-pick">${esc(c)}</span>`).join('')}</div>`:''}
      ${x.note&&x.note.trim()?`<p class="r-note">“${esc(x.note.trim())}”</p>`:(!x.choices||!x.choices.length)?`<p class="r-note r-empty">No details</p>`:''}
    </li>`).join('')}</ol>`;
  } else if(!repliesData.error) h+=`<p class="empty-note">No replies yet. When ${esc(state.name.trim()||'they')} ticks a few boxes and sends them back, they’ll show up here.</p>`;
  h+=`<p class="hint" style="margin-top:14px">Anyone who opens the link can reply, so keep it light. Replies are stored with your gift and removed when the gift is deleted.</p>`;
  p.innerHTML=h;
  $('#r-refresh').onclick=()=>renderReplies();
  const csv=$('#r-csv'); if(csv) csv.onclick=()=>{
    const q=s=>`"${String(s??'').replace(/"/g,'""')}"`;
    const rows=[['time','ticked','note'],...r.map(x=>[new Date(x.at).toISOString(),(x.choices||[]).join(' | '),x.note||''])];
    const url=URL.createObjectURL(new Blob([rows.map(w=>w.map(q).join(',')).join('\n')],{type:'text/csv'}));
    const a=document.createElement('a'); a.href=url; a.download=`replies-${meta.slug||'gift'}.csv`; document.body.appendChild(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(url),2000);
  };
}

function renderTop(){
  const price=`₹${siteCfg.priceInr}`;
  const pub=$('#publish'), live=$('#live');
  if(meta.status==='paid'){
    pub.textContent='Share link'; pub.dataset.mode='share';
    live.hidden=false; live.href=meta.url; live.textContent=meta.url.replace(/^https?:\/\//,'');
  } else {
    pub.textContent=siteCfg.payments==='free'?'Publish':`Publish · ${price}`; pub.dataset.mode='publish'; live.hidden=true;
  }
  document.title=`${state.name.trim()||'Gift'} · ${siteCfg.brand}`;
}

/* ---------- publish ---------- */
const goLabel=()=>siteCfg.payments==='free'?'Publish now':`Pay ₹${siteCfg.priceInr} and publish`;
const slugify=s=>String(s||'').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,40);
let slugTimer=null, slugOk=false;
function openPublish(){
  const d=$('#dlg-publish');
  const nm=state.name.trim(), n=state.photos.length;
  $('#pub-checks').innerHTML=[
    nm?`<li class="ok">For <strong>${esc(nm)}</strong></li>`:`<li class="bad">Add their name in Basics first.</li>`,
    n?`<li class="ok">${n} photo${n===1?'':'s'}</li>`:`<li class="bad">No photos yet, so they'll see placeholder art. Add photos in Basics.</li>`,
    `<li class="ok">${esc(unlockNote())}</li>`
  ].join('');
  const s=$('#pub-slug'); if(!s.value){ s.value=slugify(nm?`${nm}-birthday`:''); s.dataset.auto=s.value; }
  $('#pub-email').value ||= meta.email||''; $('#pub-phone').value ||= meta.phone||'';
  $('#pub-host').textContent=location.host+'/g/';
  $('#pub-price').textContent=`₹${siteCfg.priceInr}`;
  const free=siteCfg.payments==='free';
  $('#pub-email-opt').hidden=!free; $('#pub-cost').hidden=free;
  $('#pub-agree-refund').hidden=free;
  $('#pub-mode').textContent = free ? 'Publishing is free right now.' : siteCfg.payments==='test' ? 'Test mode: no real money is charged.' : siteCfg.payments==='off' ? "Payments aren't set up on this site yet." : 'Secure payment by Razorpay: UPI, cards, netbanking and wallets.';
  $('#pub-error').textContent=''; $('#pub-go').disabled=false; $('#pub-go').textContent=goLabel();
  d.showModal(); checkSlug();
}
function checkSlug(){
  clearTimeout(slugTimer); const el=$('#pub-slug-msg'); slugOk=false;
  const v=slugify($('#pub-slug').value);
  if(!v){ el.textContent='Pick a link name.'; el.className='slug-msg'; return; }
  el.textContent='Checking…'; el.className='slug-msg';
  slugTimer=setTimeout(async()=>{
    try{
      let r=await api(`slugs/${encodeURIComponent(v)}?gift=${session?session.id:''}`);
      // our own suggestion is taken: quietly try name-2, name-3 …
      if(!r.available && $('#pub-slug').dataset.auto===v){
        for(let n=2;n<8&&!r.available;n++){ r=await api(`slugs/${encodeURIComponent(v+'-'+n)}?gift=${session?session.id:''}`); }
        if(r.available){ $('#pub-slug').value=r.slug; $('#pub-slug').dataset.auto=r.slug; }
      }
      slugOk=r.available; el.textContent=r.available?`✓ ${location.host}/g/${r.slug} is available`:r.reason; el.className='slug-msg '+(r.available?'ok':'bad');
    }catch(e){ el.textContent=e.message; el.className='slug-msg bad'; }
  },350);
}
/* RAZORPAY: load the checkout window (switched off; see server/payments.js)
function loadRazorpay(){
  if(window.Razorpay) return Promise.resolve();
  return new Promise((res,rej)=>{ const sc=document.createElement('script'); sc.src='https://checkout.razorpay.com/v1/checkout.js'; sc.onload=res; sc.onerror=()=>rej(new Error("Couldn't load the payment window. Check your connection and try again.")); document.head.appendChild(sc); });
}
RAZORPAY */
function testCheckout(order){
  return new Promise(resolve=>{
    const d=$('#dlg-test'); $('#test-amt').textContent=`₹${(order.amount/100).toFixed(0)}`;
    $('#test-pay').onclick=()=>{ d.close(); resolve({orderId:order.orderId,paymentId:'pay_test_'+Date.now(),signature:'test'}); };
    $('#test-cancel').onclick=()=>{ d.close(); resolve(null); };
    d.showModal();
  });
}
/* RAZORPAY: open the checkout window
function razorpayCheckout(order){
  return new Promise((resolve,reject)=>{
    const rz=new window.Razorpay({
      key:order.keyId, amount:order.amount, currency:order.currency, order_id:order.orderId,
      name:order.name, description:order.description, prefill:order.prefill, theme:{color:'#8E1F33'},
      handler:r=>resolve({orderId:r.razorpay_order_id,paymentId:r.razorpay_payment_id,signature:r.razorpay_signature}),
      modal:{ondismiss:()=>resolve(null), confirm_close:true}
    });
    rz.on('payment.failed',r=>reject(new Error(r.error&&r.error.description?`Payment failed: ${r.error.description}`:'Payment failed. No money was taken.')));
    rz.open();
  });
}
RAZORPAY */
async function publish(){
  const go=$('#pub-go'), err=$('#pub-error'); err.textContent='';
  const slug=slugify($('#pub-slug').value), email=$('#pub-email').value.trim(), phone=$('#pub-phone').value.trim();
  if(!state.name.trim()){ err.textContent='Add their name in Basics before publishing.'; return; }
  if(!slugOk){ err.textContent='Choose an available link name.'; $('#pub-slug').focus(); return; }
  if((siteCfg.payments!=='free'||email) && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)){ err.textContent='Enter your email so we can send you the links.'; $('#pub-email').focus(); return; }
  if(!$('#pub-agree').checked){ err.textContent='Please accept the terms and refund policy.'; return; }
  go.disabled=true; go.textContent='Getting things ready…';
  try{
    dirty=true; await saveNow();
    const order=await api(`gifts/${session.id}/checkout`,{method:'POST',body:{slug,email,phone}});
    meta.email=email; meta.phone=phone;
    if(order.published){ meta.status='paid'; meta.slug=order.slug; meta.url=order.url; remember(); renderTop(); renderTabs(); $('#dlg-publish').close(); return showLive(order.url,true); }
    if(order.alreadyPaid){ $('#dlg-publish').close(); return showLive(order.url); }
    go.textContent='Waiting for payment…';
    let paid;
    if(order.mode==='test') paid=await testCheckout(order);
    else { /* RAZORPAY: await loadRazorpay(); paid=await razorpayCheckout(order); */ throw new Error('Payments are switched off on this site.'); }
    if(!paid){ err.textContent=`Payment cancelled. Your link name is held for 20 minutes.`; go.disabled=false; go.textContent=goLabel(); return; }
    go.textContent='Confirming payment…';
    const v=await api(`gifts/${session.id}/verify`,{method:'POST',body:paid});
    meta.status='paid'; meta.slug=v.slug; meta.url=v.url; remember(); renderTop(); renderTabs();
    $('#dlg-publish').close(); showLive(v.url,true);
  }catch(e){
    err.textContent=e.message; go.disabled=false; go.textContent=goLabel();
    if(e.data&&e.data.field==='slug'){ $('#pub-slug').focus(); checkSlug(); }
  }
}
function showLive(url,fresh){
  const d=$('#dlg-live');
  $('#live-title').textContent=fresh?"It's live! 🎉":'Share your gift';
  $('#live-url').value=url;
  $('#live-open').href=url;
  const msg=`I made something for you 🎁 ${url}`;
  $('#live-wa').href='https://wa.me/?text='+encodeURIComponent(msg);
  $('#live-note').textContent = meta.email ? `We've emailed this link and your private edit link to ${meta.email}. Keep this page bookmarked to make changes later.` : 'Keep this page bookmarked to make changes later.';
  d.showModal();
}

/* ---------- top-level actions ---------- */
$('#publish').onclick=()=>{ $('#publish').dataset.mode==='share' ? showLive(meta.url) : openPublish(); };
$('#pub-slug').oninput=()=>{ delete $('#pub-slug').dataset.auto; checkSlug(); };
$('#pub-go').onclick=publish;
document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>b.closest('dialog').close());
$('#live-copy').onclick=async()=>{ try{ await navigator.clipboard.writeText($('#live-url').value); $('#live-copy').textContent='Copied'; setTimeout(()=>$('#live-copy').textContent='Copy',1600); }catch{ $('#live-url').select(); } };
$('#live-resend').onclick=async()=>{ try{ await api(`gifts/${session.id}/email`,{method:'POST',body:{}}); toast('Sent. Check your inbox and spam folder.'); }catch(e){ toast(e.message,true); } };
$('#new-gift').onclick=async()=>{ if(dirty) await saveNow(); location.href='/create'; };
$('#mine-btn').onclick=e=>{ const m=$('#mine'); const open=m.hidden; m.hidden=!open; $('#mine-btn').setAttribute('aria-expanded',open); if(open) renderMine(); e.stopPropagation(); };
document.addEventListener('click',e=>{ if(!e.target.closest('#mine')&&!e.target.closest('#mine-btn')) $('#mine').hidden=true; });
$('#jump').onchange=e=>postGoto(e.target.value);
function setDevice(d){
  device=d; $('#stage').classList.toggle('phone',d==='phone');
  $('#dev-desktop').setAttribute('aria-pressed',d==='desktop'); $('#dev-phone').setAttribute('aria-pressed',d==='phone');
  fitPhone();
}
$('#dev-desktop').onclick=()=>setDevice('desktop');
$('#dev-phone').onclick=()=>setDevice('phone');

/* ---------- boot ---------- */
function mergeDefaults(cfg){
  const s=makeDefaults();
  for(const k in cfg){
    const v=cfg[k];
    if(v&&typeof v==='object'&&!Array.isArray(v)&&s[k]&&typeof s[k]==='object'&&!Array.isArray(s[k])) s[k]={...s[k],...v};
    else if(v!==undefined) s[k]=v;
  }
  if(cfg.show&&!('ending' in cfg.show)) s.show.ending=false;   // gifts made before the closing glimpse keep it off until it's switched on
  s.sketchbook.photos=s.sketchbook.photos||{};
  s.music={src:'',name:'',volume:0.85,...(s.music||{})};
  if(!Array.isArray(s.galaxy.astroFaces)||s.galaxy.astroFaces.length<2) s.galaxy.astroFaces=[{x:.35,y:.4,r:.12},{x:.65,y:.4,r:.12}];
  return s;
}
async function boot(){
  try{ siteCfg={...siteCfg,...await api('config')}; }catch{}
  if(siteCfg.private&&!builderKey()) await askPassword();
  const q=new URLSearchParams(location.search), id=q.get('id'), key=q.get('key');
  if(id&&key){
    session={id,key};
    try{
      const {gift}=await api(`gifts/${id}`);
      state=mergeDefaults(gift.config||{});
      meta={status:gift.status, slug:gift.slug, url:gift.url, email:gift.email||'', phone:gift.phone||''};
      setSave(meta.status==='paid'?'Saved · changes are live':'Saved'); remember();
    }catch(e){
      session=null; history.replaceState(null,'','/create');
      toast(e.status===404?"We couldn't open that gift. The edit link may be incomplete, or the gift was deleted.":e.message,true);
      setSave('Not saved yet');
    }
  } else setSave('Not saved yet');
  renderTabs(); renderPanel(); renderTop(); refresh(true);
  booted=true;
  if(meta.status==='paid'&&q.get('share')==='1') showLive(meta.url);
}
boot();
