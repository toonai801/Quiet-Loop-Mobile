import {sounds,moods,categories,slideshowArt,mediaAssets,soundById} from "./catalog.js";
import {QuietAudio} from "./audio-engine.js";
const STORAGE_KEY="quietloop-web-device-v1";
const defaultData={favorites:[],recents:[],mixes:[],volumes:{},pans:{},beats:{},carriers:{},masterVolume:.76};
let persisted={};try{persisted=JSON.parse(localStorage.getItem(STORAGE_KEY)||"{}")||{};}catch{}
const data={...defaultData,...persisted,carriers:{...(persisted.carriers||{})}},engine=new QuietAudio();
const state={screen:"listen",active:[],mood:null,manualName:"A quiet place",board:"calm",category:"All sounds",search:"",savedTab:"mixes",timer:null,timerInterval:null,slideIndex:0,slideInterval:null,slideshowOpen:false,slideshowMode:"normal",saverIdleTimer:null,wakeLock:null,offlineBusy:false};
const $=(selector,root=document)=>root.querySelector(selector);
const $$=(selector,root=document)=>Array.from(root.querySelectorAll(selector));
const escapeHTML=(value)=>String(value).replace(/[&<>"']/g,(c)=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const fmtTime=(seconds)=>{const s=Math.max(0,Math.ceil(seconds)),m=Math.floor(s/60),r=s%60;return String(m).padStart(2,"0")+":"+String(r).padStart(2,"0");};
function saveData(){try{localStorage.setItem(STORAGE_KEY,JSON.stringify(data));}catch{toast("This browser could not save more local preferences.");}}
function toast(message){const item=document.createElement("div");item.className="toast";item.textContent=message;$("#toast-region").append(item);setTimeout(()=>item.remove(),3000);}
function setScreen(name){state.screen=name;$$(".screen").forEach((screen)=>screen.classList.toggle("active",screen.id==="screen-"+name));$$("[data-screen-link]").forEach((button)=>button.classList.toggle("active",button.dataset.screenLink===name));if(name==="mix")renderMix();if(name==="sounds")renderSoundboard();if(name==="saved")renderSaved();if(name==="settings")refreshOfflineStatus();}
function renderMix(){renderLayerRows();}
function layerCount(){state.active=Array.from(engine.layers.keys());return state.active.length;}
function imageFor(sound){return sound?.artwork||"assets/art/art_moonlit_lake.webp";}
function currentTitle(){if(state.mood)return state.mood.name;if(state.active.length===1)return soundById(state.active[0])?.name||"Your mix";if(state.active.length>1)return"Your mix";return"A quiet place";}
function currentDetail(){if(state.timer)return"Timer · "+fmtTime((state.timer.end-Date.now())/1000)+" left";if(engine.playing)return state.active.length+" layer"+(state.active.length===1?"":"s")+" playing";if(state.active.length)return state.active.length+" layer"+(state.active.length===1?"":"s")+" ready";return"Your mix is empty";}
function currentArt(){if(state.mood)return state.mood.artwork;return imageFor(soundById(state.active[0]));}
function renderPlayer(){const count=layerCount(),title=currentTitle(),detail=currentDetail();const playerState=$("#mini-player");playerState.classList.toggle("empty",count===0);$("#mini-title").textContent=title;$("#mini-detail").textContent=detail;$("#mini-art").src=currentArt();$("#mix-art").src=currentArt();$("#mix-art-title").textContent=title;$("#mix-art-caption").textContent=state.active.length?state.active.map((id)=>soundById(id)?.name).filter(Boolean).slice(0,3).join(" · "):"Add sounds to begin.";$("#mini-player").classList.toggle("is-playing",engine.playing);$("#mini-play").textContent=engine.playing?"Ⅱ":"▶";$("#stage-play").textContent=engine.playing?"Ⅱ":"▶";$("#playing-status").textContent=engine.playing?"PLAYING":count?"PAUSED":"READY";$("#nav-layer-count").textContent=count;$("#layer-heading-count").textContent=count;$("#mobile-layer-dot").classList.toggle("visible",count>0);$("#mix-subtitle").textContent=count?"Shape each layer while it plays.":"Layer sounds and shape each one.";$("#master-volume").value=engine.masterVolume;const masterNumber=$("#exact-master");if(masterNumber&&document.activeElement!==masterNumber)masterNumber.value=Math.round(engine.masterVolume*100);$("#master-value").textContent=Math.round(engine.masterVolume*100)+"%";renderLayerRows();if(state.screen==="sounds")renderSoundboard();if(state.screen==="saved")renderSaved();}
function renderLayerRows(){
  const holder=$("#layer-list"),active=Array.from(engine.layers.values());
  $("#empty-layers").hidden=active.length>0;
  holder.hidden=active.length===0;
  $("#mix-layer-summary").textContent=active.length?active.length+" sound"+(active.length===1?"":"s")+" in your mix":"No layers playing";
  holder.innerHTML="";
  for(const layer of active){
    const sound=layer.sound,row=document.createElement("div");
    row.className="layer-row";
    const beatControl=sound.type==="binaural"?'<section class="layer-beat-control" aria-label="Binaural frequency controls"><div class="channel-readout"><span>LEFT <b class="channel-left">'+formatHz(layer.toneBase)+'</b></span><span>RIGHT <b class="channel-right">'+formatHz(layer.toneBase+layer.beatHz)+'</b></span><span>DIFFERENCE <b class="channel-difference">'+formatHz(layer.beatHz)+'</b></span></div><label class="frequency-slider"><span>Left tone <b class="carrier-value">'+formatHz(layer.toneBase)+' Hz</b></span><input class="carrier-input" type="range" min="100" max="960" step="1" value="'+layer.toneBase+'" aria-label="Left channel carrier frequency in hertz"></label><label class="frequency-slider"><span>Binaural difference <b class="beat-value">'+formatHz(layer.beatHz)+' Hz</b></span><input class="beat-input" type="range" min="0.5" max="40" step="0.1" value="'+layer.beatHz+'" aria-label="Binaural difference in hertz"></label><div class="beat-presets" aria-label="Beat frequency shortcuts"><span>Band shortcuts</span><button type="button" data-beat-hz="2" aria-label="Set Delta shortcut, 2 hertz">Delta</button><button type="button" data-beat-hz="6" aria-label="Set Theta shortcut, 6 hertz">Theta</button><button type="button" data-beat-hz="10" aria-label="Set Alpha shortcut, 10 hertz">Alpha</button><button type="button" data-beat-hz="20" aria-label="Set Beta shortcut, 20 hertz">Beta</button><button type="button" data-beat-hz="35" aria-label="Set Gamma shortcut, 35 hertz">Gamma</button></div><small>Shortcuts select a beat rate; they do not guarantee a brain-state effect. Stereo headphones keep the tones separate.</small></section>':"";
    row.innerHTML='<img class="layer-thumb" src="'+escapeHTML(imageFor(sound))+'" alt=""><div class="layer-name"><b>'+escapeHTML(sound.name)+'</b><small>'+escapeHTML(sound.category)+'</small></div><label class="layer-gain"><input type="range" min="0" max="1" step=".01" value="'+layer.volume+'" aria-label="'+escapeHTML(sound.name)+' volume"><span>'+Math.round(layer.volume*100)+'%</span></label><button class="layer-remove" aria-label="Remove '+escapeHTML(sound.name)+'" title="Remove">×</button>'+beatControl;
    const range=$(".layer-gain input",row),value=$(".layer-gain span",row);
    range.addEventListener("input",()=>{engine.setVolume(sound.id,range.value);value.textContent=Math.round(range.value*100)+"%";data.volumes[sound.id]=Number(range.value);saveData();});
    exactControl(range,range.closest(".layer-row"),sound.name);
    const beatInput=$(".beat-input",row),carrierInput=$(".carrier-input",row);
    const updateChannelReadout=()=>{$(".channel-left",row).textContent=formatHz(layer.toneBase);$(".channel-right",row).textContent=formatHz(layer.toneBase+layer.beatHz);$(".channel-difference",row).textContent=formatHz(layer.beatHz);};
    if(beatInput){const beatValue=$(".beat-value",row);beatInput.addEventListener("input",()=>{const beat=engine.setBinauralBeat(sound.id,beatInput.value);beatValue.textContent=formatHz(beat)+" Hz";data.beats[sound.id]=beat;updateChannelReadout();saveData();});}
    if(carrierInput){const carrierValue=$(".carrier-value",row);carrierInput.addEventListener("input",()=>{const carrier=engine.setBinauralCarrier(sound.id,carrierInput.value);carrierValue.textContent=formatHz(carrier)+" Hz";data.carriers[sound.id]=carrier;updateChannelReadout();saveData();});}
    $$("[data-beat-hz]",row).forEach((button)=>button.addEventListener("click",()=>{const beat=engine.setBinauralBeat(sound.id,button.dataset.beatHz);beatInput.value=beat;$(".beat-value",row).textContent=formatHz(beat)+" Hz";data.beats[sound.id]=beat;updateChannelReadout();saveData();}));
    $(".layer-remove",row).addEventListener("click",()=>removeSound(sound.id));
    if(["pair","pulse","pan","layer","sequence","drift"].includes(sound.mode)){
      const controls=document.createElement("section");
      controls.className="layer-beat-control";
      const keys=[];
      if(["pair","layer"].includes(sound.mode)) keys.push("carrier","difference");
      if(sound.mode!=="pair") keys.push("speed","depth");
      for(const key of keys){
        if(key==="depth" && ["sequence","drift"].includes(sound.mode)) continue;
        const label=document.createElement("label"), slider=document.createElement("input");
        const caption=document.createElement("span");
        label.className="frequency-slider";
        slider.type="range";
        slider.min={speed:.25,depth:0,carrier:40,difference:.5}[key];
        slider.max={speed:2,depth:1,carrier:1000,difference:50}[key];
        slider.step=key==="carrier"?"1":".01";
        slider.value=layer[key];
        const describe=()=>caption.textContent=key==="carrier"?"Left carrier · "+layer.carrier+" Hz":key==="difference"?"Beat difference · "+layer.difference+" Hz":key==="speed"?"Pattern speed · "+layer.speed+"×":"Pattern depth · "+Math.round(layer.depth*100)+"%";
        slider.oninput=()=>{
          layer[key]=Number(slider.value);
          layer.source.port.postMessage({speed:layer.speed,depth:layer.depth,base:layer.carrier,rate:layer.difference});
          describe();
        };
        describe(); label.append(caption,slider); controls.append(label);
      }
      row.append(controls);
    }
    holder.append(row);
  }
}
function formatHz(value){return Number(value).toFixed(1).replace(/\.0$/ ,"");}
function frequencySettings(id,overrides={}){return{practice:overrides.practice,carrier:overrides.carrier,difference:overrides.difference,speed:overrides.speed,depth:overrides.depth,toneBase:overrides.toneBase??data.carriers[id]??174,beatHz:overrides.beatHz??data.beats[id]??2};}
function renderMoods(){const holder=$("#mood-grid");holder.innerHTML="";const icons={sleep:"☾",focus:"◉",relax:"⌁",meditate:"✳",reset:"◌",nature:"✧"};for(const mood of moods){const button=document.createElement("button");button.className="mood-card";button.style.backgroundImage="url('"+mood.artwork+"')";button.setAttribute("aria-label",mood.name+": "+mood.tagline);button.innerHTML='<span class="mood-icon">'+icons[mood.id]+'</span><span class="mood-card-content"><strong>'+escapeHTML(mood.name)+'</strong><small>'+escapeHTML(mood.tagline)+'</small></span>';button.addEventListener("click",()=>openScene(mood));holder.append(button);}}
function openScene(mood){
  const ingredients=mood.layers.map(([id])=>soundById(id)?.name).filter(Boolean);
  openModal(mood.name,'<p>'+escapeHTML(mood.tagline)+'</p><p>'+ingredients.map(escapeHTML).join(' · ')+'</p>',[
    {label:"Back",className:"quiet-button",action:closeModal},
    {label:"Open in mixer",className:"quiet-button",action:()=>{closeModal();startMood(mood,false)}},
    {label:"Play scene",className:"primary-button",action:()=>{closeModal();startMood(mood,true)}}
  ]);
}
async function startMood(mood,play=true){try{if(state.timer)clearTimer(false);await engine.stopAll(.12);state.active=[];state.mood=mood;state.manualName=mood.name;for(const [id,volume] of mood.layers){const sound=soundById(id);if(sound)await engine.add(sound,data.volumes[id]??volume,data.pans[id]??0,frequencySettings(id));rememberRecent(id);}if(play)await engine.play();setScreen("mix");renderPlayer();toast(mood.name+(play?" is playing":" is ready"));}catch(error){toast(error.message||"Playback could not start in this browser.");}}
async function toggleSound(id){const sound=soundById(id);if(!sound)return;try{if(engine.layers.has(id)){await removeSound(id);return;}state.mood=null;state.manualName="Your mix";await engine.add(sound,data.volumes[id]??.32,data.pans[id]??0,frequencySettings(id));if(state.screen!=="sounds"||state.board!=="patterns")await engine.play();rememberRecent(id);renderPlayer();renderSoundboard();if(state.screen==="mix")renderLayerRows();}catch(error){toast(error.message||"This sound could not start.");}}
async function removeSound(id){await engine.remove(id,.2);if(!engine.layers.size)state.mood=null;renderPlayer();}
function rememberRecent(id){data.recents=[id,...data.recents.filter((item)=>item!==id)].slice(0,16);saveData();}
function toggleFavorite(id){data.favorites=data.favorites.includes(id)?data.favorites.filter((item)=>item!==id):[id,...data.favorites];saveData();renderSoundboard();if(state.screen==="saved")renderSaved();toast(data.favorites.includes(id)?"Added to favorites":"Removed from favorites");}
function renderSoundboard(){renderSessions();const categoriesNode=$("#category-bar");categoriesNode.innerHTML="";const boardSounds=sounds.filter(s => s.type!=="chant" && (s.type==="pattern" || s.type==="binaural") === (state.board==="patterns"));for(const category of ["All sounds",...new Set(boardSounds.map(s=>s.category))]){const button=document.createElement("button");button.className="category-chip"+(state.category===category?" active":"");button.textContent=category;button.setAttribute("role","tab");button.setAttribute("aria-selected",state.category===category?"true":"false");button.addEventListener("click",()=>{state.category=category;renderSoundboard();});categoriesNode.append(button);}const query=state.search.trim().toLowerCase(),filtered=boardSounds.filter((sound)=>(state.category==="All sounds"||sound.category===state.category)&&(!query||(sound.name+" "+sound.category).toLowerCase().includes(query)));$("#soundboard-count").textContent=filtered.length+" sound"+(filtered.length===1?"":"s");$("#soundboard-hint").textContent=state.category==="Frequencies"?"Set the left tone and 0.5–40 Hz binaural difference in Your mix. Headphones recommended.":"Tap to add · tap again to remove";const holder=$("#sound-grid");holder.innerHTML="";if(!filtered.length){holder.innerHTML='<div class="no-results">No sounds found. Try another search.</div>';return;}for(const sound of filtered){const isActive=engine.layers.has(sound.id),favorite=data.favorites.includes(sound.id),button=document.createElement("button");button.className="sound-card"+(isActive?" active":"");button.setAttribute("aria-label",(isActive?"Remove ":"Add ")+sound.name);button.innerHTML='<img src="'+escapeHTML(imageFor(sound))+'" alt=""><span class="sound-plus">'+(isActive?"✓":"+")+'</span><span class="sound-heart'+(favorite?" favorite":"")+'" role="button" tabindex="0" aria-label="'+(favorite?"Remove from":"Add to")+' favorites">♥</span><span class="sound-card-name"><b>'+escapeHTML(sound.name)+'</b><small>'+escapeHTML(sound.category)+'</small></span>';button.addEventListener("click",(event)=>{if(event.target.classList.contains("sound-heart"))return;toggleSound(sound.id);});const heart=$(".sound-heart",button);heart.addEventListener("click",(event)=>{event.stopPropagation();toggleFavorite(sound.id);});heart.addEventListener("keydown",(event)=>{if(event.key==="Enter"||event.key===" "){event.preventDefault();event.stopPropagation();toggleFavorite(sound.id);}});holder.append(button);}}
function saveMix(){const layers=Array.from(engine.layers.values()).map((layer)=>({id:layer.sound.id,volume:layer.volume,pan:layer.pan,practice:layer.practice,...(layer.sound.type==="pattern"?{speed:layer.speed,depth:layer.depth,carrier:layer.carrier,difference:layer.difference}:{}),...(layer.sound.type==="binaural"?{beatHz:layer.beatHz,toneBase:layer.toneBase}:{})}));if(!layers.length){toast("Add at least one sound before saving a mix.");return;}openModal("Save this mix",'<p class="modal-copy">Your mix is saved in this browser on this device.</p><label class="field-label" for="mix-name">Mix name</label><input id="mix-name" type="text" maxlength="48" value="'+escapeHTML(state.mood?.name||"My quiet mix")+'">',[{label:"Cancel",className:"quiet-button"},{label:"Save mix",className:"primary-button",action:()=>{const name=$("#mix-name").value.trim()||"My quiet mix";data.mixes=[{id:crypto.randomUUID(),name,layers,master:engine.masterVolume,created:Date.now()},...data.mixes].slice(0,40);saveData();closeModal();toast("Mix saved on this device.");renderSaved();}}]);setTimeout(()=>$("#mix-name")?.focus(),40);}
function loadSavedMix(mix,play=true){engine.stopAll(.12).then(async()=>{state.active=[];state.mood=null;state.manualName=mix.name;if(Number.isFinite(mix.master)){engine.setMaster(mix.master);data.masterVolume=mix.master;saveData()}for(const layer of mix.layers){const sound=soundById(layer.id);if(sound){await engine.add(sound,layer.volume,layer.pan,frequencySettings(sound.id,layer));}}if(play)await engine.play();setScreen("mix");renderPlayer();toast((play?"Playing ":"Opened ")+mix.name);});}
function renderSavedRow(sound,subtext,actions){return'<article class="saved-row"><img src="'+escapeHTML(imageFor(sound))+'" alt=""><div class="saved-row-copy"><b>'+escapeHTML(sound.name)+'</b><small>'+escapeHTML(subtext)+'</small></div><div class="saved-actions">'+actions+'</div></article>';}
function renderSaved(){$("#saved-mix-count").textContent=data.mixes.length;$("#saved-fav-count").textContent=data.favorites.length;$$(".saved-tab").forEach((tab)=>tab.classList.toggle("active",tab.dataset.savedTab===state.savedTab));const host=$("#saved-content");let items=[];if(state.savedTab==="mixes"){items=data.mixes.map((mix)=>'<article class="saved-row"><img src="'+escapeHTML(imageFor(soundById(mix.layers[0]?.id)))+'" alt=""><div class="saved-row-copy"><b>'+escapeHTML(mix.name)+'</b><small>'+mix.layers.length+' layer'+(mix.layers.length===1?"":"s")+' · saved on this device</small></div><div class="saved-actions"><button data-open-mix="'+mix.id+'">Open</button><button title="Play mix" aria-label="Play '+escapeHTML(mix.name)+'" data-play-mix="'+mix.id+'">▶</button><button title="Remove mix" aria-label="Remove '+escapeHTML(mix.name)+'" data-delete-mix="'+mix.id+'">×</button></div></article>');}else if(state.savedTab==="favorites"){items=data.favorites.map((id)=>soundById(id)).filter(Boolean).map((sound)=>renderSavedRow(sound,"Favorite sound",'<button title="Play sound" aria-label="Play '+escapeHTML(sound.name)+'" data-play-sound="'+sound.id+'">▶</button><button title="Remove favorite" aria-label="Remove favorite" data-unfavorite="'+sound.id+'">♥</button>'));}else{items=data.recents.map((id)=>soundById(id)).filter(Boolean).map((sound)=>renderSavedRow(sound,"Recently played",'<button title="Play sound" aria-label="Play '+escapeHTML(sound.name)+'" data-play-sound="'+sound.id+'">▶</button><button title="Favorite sound" aria-label="Favorite sound" data-favorite="'+sound.id+'">♡</button>'));}if(!items.length){const copy=state.savedTab==="mixes"?["No mixes saved yet","Build a mix you love, then save it here."]:state.savedTab==="favorites"?["No favorites yet","Tap the heart on any sound to keep it close."]:["No recent sounds yet","Sounds you play will appear here."];host.innerHTML='<div class="saved-empty"><span>◌</span><strong>'+copy[0]+'</strong><p>'+copy[1]+'</p></div>';return;}host.innerHTML=items.join("");$$("[data-open-mix]",host).forEach(b=>b.onclick=()=>loadSavedMix(data.mixes.find(m=>m.id===b.dataset.openMix),false));$$("[data-play-mix]",host).forEach((button)=>button.addEventListener("click",()=>{const mix=data.mixes.find((item)=>item.id===button.dataset.playMix);if(mix)loadSavedMix(mix);}));$$("[data-delete-mix]",host).forEach((button)=>button.addEventListener("click",()=>{data.mixes=data.mixes.filter((item)=>item.id!==button.dataset.deleteMix);saveData();renderSaved();toast("Mix removed.");}));$$("[data-play-sound]",host).forEach((button)=>button.addEventListener("click",()=>toggleSound(button.dataset.playSound)));$$("[data-unfavorite]",host).forEach((button)=>button.addEventListener("click",()=>toggleFavorite(button.dataset.unfavorite)));$$("[data-favorite]",host).forEach((button)=>button.addEventListener("click",()=>toggleFavorite(button.dataset.favorite)));}
function openModal(title,body,actions=[]){closeModal();const root=$("#overlay-root"),backdrop=document.createElement("div");backdrop.className="modal-backdrop";backdrop.innerHTML='<section class="modal-card" role="dialog" aria-modal="true" aria-label="'+escapeHTML(title)+'"><div class="modal-head"><h2>'+escapeHTML(title)+'</h2><button class="modal-close" aria-label="Close">×</button></div><div class="modal-body">'+body+'</div><div class="modal-actions"></div></section>';$(".modal-close",backdrop).addEventListener("click",closeModal);backdrop.addEventListener("click",(event)=>{if(event.target===backdrop)closeModal();});const actionsHost=$(".modal-actions",backdrop);for(const action of actions){const button=document.createElement("button");button.className=action.className||"quiet-button";button.textContent=action.label;button.addEventListener("click",()=>action.action?.());actionsHost.append(button);}root.append(backdrop);}
function closeModal(){$("#overlay-root .modal-backdrop")?.remove();}
function showTimer(){const choices=[10,15,20,30,45,60],current=state.timer?.minutes,body='<p class="modal-copy">Playback will fade out when time is up.</p><div class="timer-options">'+choices.map((n)=>'<button class="timer-option'+(n===current?" active":"")+'" data-minutes="'+n+'">'+n+' min</button>').join("")+'</div><label class="timer-fade"><span>Fade out over</span><select id="fade-length"><option value="1">1 minute</option><option value="2">2 minutes</option><option value="3" selected>3 minutes</option><option value="5">5 minutes</option><option value="10">10 minutes</option></select></label>';openModal("Sleep timer",body,[{label:"Cancel timer",className:"quiet-button",action:()=>{clearTimer();closeModal();}},{label:"Set timer",className:"primary-button",action:()=>{const selected=$(".timer-option.active");if(!selected){toast("Choose a timer length.");return;}setTimer(Number(selected.dataset.minutes),Number($("#fade-length").value));closeModal();}}]);$$("[data-minutes]").forEach((button)=>button.addEventListener("click",()=>{$$(".timer-option").forEach((item)=>item.classList.toggle("active",item===button));}));}
function setTimer(minutes,fadeMinutes){if(state.timer?.fadeStarted)engine.cancelMasterFade();state.timer={minutes,fadeSeconds:fadeMinutes*60,end:Date.now()+minutes*60000,fadeStarted:false};if(state.timerInterval)clearInterval(state.timerInterval);state.timerInterval=setInterval(timerTick,1000);timerTick();toast("Timer set for "+minutes+" minutes.");}
function clearTimer(showToast=true){if(state.timer?.fadeStarted)engine.cancelMasterFade();state.timer=null;if(state.timerInterval)clearInterval(state.timerInterval);state.timerInterval=null;renderPlayer();if(showToast)toast("Sleep timer canceled.");}
function timerTick(){if(!state.timer)return;const timer=state.timer,remaining=(timer.end-Date.now())/1000;if(remaining<=0){state.timer=null;if(state.timerInterval)clearInterval(state.timerInterval);state.timerInterval=null;engine.stopAll(0).then(()=>{state.mood=null;renderPlayer();toast("Timer finished. Good night.");});return;}if(remaining<=timer.fadeSeconds){timer.fadeStarted=true;engine.fadeMasterOut(remaining);}$("#mini-detail").textContent=currentDetail();}
function requestSaverWakeLock(){if(state.slideshowMode!=="screensaver"||!navigator.wakeLock||document.hidden)return;navigator.wakeLock.request("screen").then((lock)=>{if(!state.slideshowOpen||state.slideshowMode!=="screensaver"){lock.release();return;}state.wakeLock=lock;lock.addEventListener("release",()=>{if(state.wakeLock===lock)state.wakeLock=null;});}).catch(()=>{});}
function revealSaverControls(){if(state.slideshowMode!=="screensaver")return;const view=$(".slideshow");if(!view)return;view.classList.remove("saver-idle");if(state.saverIdleTimer)clearTimeout(state.saverIdleTimer);state.saverIdleTimer=setTimeout(()=>view.classList.add("saver-idle"),2800);}
async function openSlideshow({screensaver=false}={}){if(state.slideshowOpen)return;state.slideshowOpen=true;state.slideshowMode=screensaver?"screensaver":"normal";state.slideIndex=0;const slide=slideshowArt[0],root=$("#overlay-root"),view=document.createElement("div");view.className="slideshow"+(screensaver?" slideshow-saver":"");view.tabIndex=0;view.innerHTML='<img class="slide-image" src="'+escapeHTML(slide.src)+'" alt=""><div class="slide-shade"></div><div class="slide-playing"><i></i><span id="slide-audio-status">'+(engine.playing?"SOUND IS PLAYING":"YOUR SOUND MIX")+'</span></div><div class="slide-caption"><small>QUIETLOOP · A MOMENT FOR YOU</small><strong id="slide-name">'+escapeHTML(slide.name)+'</strong><span class="slide-counter" id="slide-counter">01 / 50</span></div><div class="slide-controls"><button id="slide-prev" aria-label="Previous image">‹</button><button id="slide-pause" aria-label="Pause slideshow">Ⅱ</button><button id="slide-next" aria-label="Next image">›</button></div><button class="slide-exit" id="slide-exit" aria-label="Exit slideshow" title="Exit slideshow · audio keeps playing">×</button>';root.append(view);$("#slide-exit").addEventListener("click",closeSlideshow);$("#slide-next").addEventListener("click",()=>showSlide(state.slideIndex+1));$("#slide-prev").addEventListener("click",()=>showSlide(state.slideIndex-1));$("#slide-pause").addEventListener("click",toggleSlidePause);view.addEventListener("pointermove",revealSaverControls);view.addEventListener("pointerdown",revealSaverControls);view.addEventListener("keydown",(event)=>{if(event.key==="Escape")closeSlideshow();if(event.key==="ArrowRight")showSlide(state.slideIndex+1);if(event.key==="ArrowLeft")showSlide(state.slideIndex-1);revealSaverControls();});if(screensaver)requestSaverWakeLock();try{await document.documentElement.requestFullscreen?.();}catch{}state.slideInterval=setInterval(()=>showSlide(state.slideIndex+1),9000);if(screensaver)revealSaverControls();}
function showSlide(index){state.slideIndex=(index+slideshowArt.length)%slideshowArt.length;const item=slideshowArt[state.slideIndex],image=$(".slide-image"),caption=$("#slide-name");if(!image||!caption)return;image.src=item.src;image.alt=item.name;image.style.animation="none";requestAnimationFrame(()=>{image.style.animation="";});caption.textContent=item.name;$("#slide-counter").textContent=String(state.slideIndex+1).padStart(2,"0")+" / 50";}
function toggleSlidePause(){const button=$("#slide-pause");if(state.slideInterval){clearInterval(state.slideInterval);state.slideInterval=null;button.textContent="▶";button.setAttribute("aria-label","Resume slideshow");}else{state.slideInterval=setInterval(()=>showSlide(state.slideIndex+1),9000);button.textContent="Ⅱ";button.setAttribute("aria-label","Pause slideshow");}}
async function closeSlideshow(){if(state.slideInterval)clearInterval(state.slideInterval);if(state.saverIdleTimer)clearTimeout(state.saverIdleTimer);state.slideInterval=null;state.saverIdleTimer=null;state.slideshowOpen=false;state.slideshowMode="normal";$(".slideshow")?.remove();const lock=state.wakeLock;state.wakeLock=null;if(lock)try{await lock.release();}catch{}if(document.fullscreenElement){try{await document.exitFullscreen();}catch{}}}
async function refreshOfflineStatus(){const status=$("#offline-status");if(!("caches"in window)){status.textContent="Offline storage is not available in this browser.";return;}try{const cache=await caches.open("quietloop-media-v3"),urls=mediaAssets.map((path)=>new URL(path,location.href).href),cached=await Promise.all(urls.map((url)=>cache.match(url))),count=cached.filter(Boolean).length;if(count===urls.length)status.textContent="All "+count+" sound and artwork files are cached for offline use.";else if(count)status.textContent=count+" of "+urls.length+" media files are cached. Cache the rest for full offline listening.";else status.textContent="The app shell is ready. Cache the sound library and 50 images for offline listening.";$("#offline-progress-label").textContent=count+" / "+urls.length+" cached";}catch{status.textContent="Offline storage could not be checked in this browser.";}}
async function cacheOfflineMedia(){if(state.offlineBusy)return;state.offlineBusy=true;const button=$("#cache-offline"),label=$("#offline-progress-label"),bar=$("#offline-progress-bar");button.disabled=true;button.textContent="Caching media…";try{try{await navigator.storage?.persist?.();}catch{}const cache=await caches.open("quietloop-media-v3");let done=0,failed=0;const urls=mediaAssets.map((path)=>new URL(path,location.href).href),initial=await Promise.all(urls.map((url)=>cache.match(url)));done=initial.filter(Boolean).length;const update=()=>{label.textContent=done+" / "+urls.length+" cached"+(failed?" · "+failed+" unavailable":"");bar.style.width=Math.round(done/urls.length*100)+"%";};update();for(const url of urls){if(await cache.match(url))continue;try{const response=await fetch(url,{cache:"reload"});if(!response.ok)throw new Error("HTTP "+response.status);await cache.put(url,response);}catch{failed++;}done++;update();}await refreshOfflineStatus();toast(failed?"Offline cache finished with "+failed+" unavailable files.":"Sound library cached for offline listening.");}catch(error){toast("Offline cache stopped: "+(error.message||"storage unavailable"));}finally{state.offlineBusy=false;button.disabled=false;button.textContent="Cache media for offline";await refreshOfflineStatus();}}
function bindEvents(){
  for(const button of $$("[data-board]")) button.addEventListener("click",()=>{
    state.board=button.dataset.board;
    state.category="All sounds";
    state.search=$("#sound-search").value="";
    for(const tab of $$("[data-board]")){
      tab.classList.toggle("active",tab===button);
      tab.setAttribute("aria-pressed",String(tab===button));
    }
    renderSoundboard();
  });
$$("[data-screen-link]").forEach((button)=>button.addEventListener("click",()=>setScreen(button.dataset.screenLink)));$("#screen-saver-trigger").addEventListener("click",()=>openSlideshow({screensaver:true}));$("#screen-saver-trigger").addEventListener("keydown",(event)=>{if(event.key==="Enter"||event.key===" "){event.preventDefault();openSlideshow({screensaver:true});}});$("#save-mix").addEventListener("click",saveMix);$("#add-sound").addEventListener("click",()=>setScreen("sounds"));$("#clear-mix").addEventListener("click",async()=>{await engine.stopAll(.25);state.mood=null;state.manualName="A quiet place";renderPlayer();toast("Mix cleared.");});$("#master-volume").addEventListener("input",(event)=>{engine.setMaster(event.target.value);data.masterVolume=Number(event.target.value);saveData();$("#master-value").textContent=Math.round(data.masterVolume*100)+"%";});const playback=async()=>{if(engine.layers.size===0){setScreen("listen");toast("Choose a mood or add a sound first.");return;}try{await engine.togglePlayback();renderPlayer();}catch(error){toast(error.message);}};$("#stage-play").addEventListener("click",playback);$("#mini-play").addEventListener("click",playback);$("#mini-mix").addEventListener("click",()=>setScreen("mix"));$("#mini-timer").addEventListener("click",showTimer);$("#stage-timer").addEventListener("click",showTimer);$("#settings-timer").addEventListener("click",showTimer);$("#slideshow-open").addEventListener("click",openSlideshow);$("#mini-slideshow").addEventListener("click",openSlideshow);$("#settings-slideshow").addEventListener("click",openSlideshow);$("#cache-offline").addEventListener("click",cacheOfflineMedia);$("#sound-search").addEventListener("input",(event)=>{state.search=event.target.value;renderSoundboard();});$$(".saved-tab").forEach((tab)=>tab.addEventListener("click",()=>{state.savedTab=tab.dataset.savedTab;renderSaved();}));$("#open-credits").addEventListener("click",async()=>{try{const text=await(await fetch("./CREDITS.md")).text();openModal("Sound credits",'<div class="credits-copy"><pre style="white-space:pre-wrap;font:inherit">'+escapeHTML(text)+'</pre></div>',[{label:"Done",className:"primary-button",action:closeModal}]);}catch{toast("Credits are unavailable offline until the app shell is refreshed.");}});document.addEventListener("keydown",(event)=>{if(event.key==="Escape"&&state.slideshowOpen)closeSlideshow();});document.addEventListener("visibilitychange",()=>{if(!document.hidden){timerTick();requestSaverWakeLock();}});window.addEventListener("pagehide",()=>{if(state.timer)timerTick();});}
async function installServiceWorker(){if(!("serviceWorker"in navigator)||location.protocol==="file:")return;try{await navigator.serviceWorker.register("./sw.js",{scope:"./"});}catch{toast("Offline support could not be started in this browser.");}}
import {anchors,initialPractice} from "./practice.js";

function action(label,callback){
  const button=document.createElement("button");
  button.type="button";button.textContent=label;
  button.onclick=async()=>{button.disabled=true;try{await callback()}catch(error){toast(error.message)}finally{button.disabled=false}};
  return button;
}
function exactControl(slider,host,label){
  const controls=document.createElement("div"),number=document.createElement("input");
  controls.className="percent-edit";number.type="number";number.inputMode="numeric";
  number.min=0;number.max=100;number.step=1;number.value=Math.round(slider.value*100);
  number.setAttribute("aria-label",label+" percentage");
  if(label==="Master")number.id="exact-master";
  function set(value){
    if(value===""||!Number.isFinite(Number(value))){number.value=Math.round(slider.value*100);return}
    number.value=Math.max(0,Math.min(100,Math.round(value)));
    slider.value=Number(number.value)/100;slider.dispatchEvent(new Event("input"));
  }
  number.onchange=()=>set(number.value);
  number.onkeydown=e=>{if(e.key==="Enter")number.blur()};
  slider.addEventListener("input",()=>number.value=Math.round(slider.value*100));
  controls.append(action("−",()=>set(+number.value-1)),number,"%",action("+",()=>set(+number.value+1)));
  host.append(controls);
}
function setupStudio(){
  data.practice??=initialPractice();data.beatPresets??=[];
  const routes={Saved:"saved",Mix:"mix",Scenes:"scenes","Words & Chanting":"chant"};
  for(const button of document.querySelectorAll("#screen-listen [data-to]")){
    button.onclick=()=>{
      const room=button.dataset.to;
      if(routes[room])setScreen(routes[room]);
      else{setScreen("sounds");document.querySelector('[data-board="'+(room==="Beats Lab"?"patterns":"calm")+'"]').click()}
    };
  }
  exactControl($("#master-volume"),$(".stage-volume"),"Master");
  renderPractice();
  $("#screen-listen").inert=false;
}
function renderPractice(){
  const practice=data.practice,host=$("#chant-editor");host.replaceChildren();
  practice.phrases.forEach((phrase,index)=>{
    const row=document.createElement("div"),input=document.createElement("input");
    row.className="practice-row";input.value=phrase;input.setAttribute("aria-label","Phrase "+(index+1));
    input.oninput=()=>{practice.phrases[index]=input.value;saveData()};
    row.append(input,action("Reset",()=>{input.value=anchors[index];input.oninput()}));host.append(row);
  });
  const settings=document.createElement("div");settings.className="studio-actions";
  for(const [key,name,min,max,step] of [["pace","Speaking pace",.5,2,.05],["repeats","Repetitions",1,20,1],["pause","Response pause (seconds)",0,120,1]]){
    const label=document.createElement("label"),input=document.createElement("input");
    label.textContent=name;input.type="number";Object.assign(input,{min,max,step,value:practice[key]});
    input.onchange=()=>{if(input.value!==""&&input.checkValidity())practice[key]=Number(input.value);input.value=practice[key];saveData()};
    label.append(input);settings.append(label);
  }
  async function prepare(play){
    const id="words_practice";const draft=structuredClone(practice);
    if(!draft.phrases.some(t=>t.trim()))throw Error("Enter a phrase first.");
    const old=engine.layers.get(id);const volume=old?.volume??data.volumes[id]??.65;
    if(old)await engine.remove(id,0);
    await engine.add(soundById(id),volume,0,{practice:draft});
    if(play)await engine.play();
    setScreen("mix");renderPlayer();
  }
  settings.append(action("Add practice to mix",()=>prepare(false)),action("Play practice",()=>prepare(true)));host.append(settings);
}
function renderSessions(){
  const host=$("#beat-sessions");host.hidden=state.board!=="patterns";
  $("#sounds-title").textContent=host.hidden?"Sound Machine":"Beats Lab";
  if(host.hidden)return;
  host.replaceChildren();
  const starters=[
    ["Low tide","55 Hz carrier, 6 Hz beat and slow stereo movement",[["pattern_55_6",.3],["pattern_pan",.12]]],
    ["Gamma current","Moving harmonics over a soft pulse",[["pattern_layer",.28],["pattern_pulse_2",.08]]],
    ["Night descent","A drifting interval with a steady low tone",[["pattern_drift",.3],["pattern_174",.09]]],
    ["Seven-tone passage","Changing pitches over a slow stereo tide",[["pattern_sequence",.25],["pattern_pan",.12]]]
  ];
  async function apply(layers){
    for(const [id,layer] of [...engine.layers])if(layer.sound.type==="pattern")await engine.remove(id,0);
    for(const part of layers)await engine.add(soundById(part.id),part.volume,part.pan??0,part);
    state.mood=null;renderPlayer();
  }
  function preset(name,detail,layers){
    const button=action(name,async()=>{await apply(layers);setScreen("mix")});
    const art=document.createElement("img");art.src=imageFor(soundById(layers[0]?.id));art.alt="";art.width=76;art.height=46;button.prepend(art);const caption=document.createElement("small");caption.textContent=detail;button.append(caption);host.append(button);
  }
  for(const [name,detail,parts] of starters)preset(name,detail,parts.map(([id,volume])=>({id,volume})));
  for(const p of data.beatPresets)preset(p.name,"Personal preset",p.layers);
  host.append(action("Start a blank beat preset",()=>apply([])));
  const name=document.createElement("input");name.placeholder="Personal preset name";name.setAttribute("aria-label",name.placeholder);
  host.append(name,action("Save personal preset",()=>{
    const layers=[...engine.layers.values()].filter(l=>l.sound.type==="pattern").map(l=>({id:l.sound.id,volume:l.volume,pan:l.pan,speed:l.speed,depth:l.depth,carrier:l.carrier,difference:l.difference}));
    if(!name.value.trim()||!layers.length)throw Error("Choose beat layers and enter a preset name.");
    data.beatPresets.push({name:name.value.trim(),layers});saveData();renderSessions();
  }));
}

function init(){setupStudio();engine.setMaster(data.masterVolume);renderMoods();renderSoundboard();renderPlayer();bindEvents();installServiceWorker();refreshOfflineStatus();}
init();
function openLinkedBoard(){
  if(location.hash === "#beats"){
    setScreen("sounds");
    document.querySelector('[data-board="patterns"]').click();
  }
}

window.addEventListener("hashchange",openLinkedBoard);
openLinkedBoard();
