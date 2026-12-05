export const anchors=["I am.","I feel.","I do.","I love.","I speak.","I see.","I understand."];
export const initialPractice=()=>({phrases:[...anchors],pause:6,repeats:1,pace:0.85,voice:"charles"});
let worker,serial=0;
const pending=new Map();
function synthesize(text,pace,voice){
  if(!worker){
    worker=new Worker("./voice-worker.js",{type:"module"});
    worker.onmessage=({data})=>{
      const entry=pending.get(data.id);
      if(!entry)return;
      pending.delete(data.id);
      data.error?entry.reject(Error(data.error)):entry.resolve(data.bytes);
    };
    worker.onerror=()=>{for(const request of pending.values())request.reject(Error("Offline voice unavailable"));pending.clear();worker.terminate();worker=null};
  }
  return new Promise((resolve,reject)=>{const id=++serial;pending.set(id,{resolve,reject});worker.postMessage({id,text,pace,voice})});
}
export async function preparePractice(ctx,practice){
  const clips=[];
  for(const phrase of practice.phrases.filter(t=>t.trim())){
    clips.push(await ctx.decodeAudioData(await synthesize(phrase,practice.pace,practice.voice)));
  }
  if(!clips.length)throw Error("Enter a phrase first.");
  return clips;
}
// Schedule one spoken phrase at a time so a long response pause costs no extra audio memory.
export class PracticePlayer{
  constructor(ctx,destination,practice,clips){Object.assign(this,{ctx,destination,practice,clips});this.index=0;this.nextAt=0;this.remaining=0}
  play(){
    if(this.running)return;
    this.running=true;
    const next=()=>{
      if(!this.running)return;
      const n=this.clips.length*this.practice.repeats;
      if(this.index>=n){this.running=false;this.source=null;this.index=0;this.remaining=0;return}
      const clip=this.clips[Math.floor(this.index/this.practice.repeats)];
      const source=this.ctx.createBufferSource();
      source.buffer=clip;source.playbackRate.value=this.practice.pace??1;source.connect(this.destination);
      const at=this.ctx.currentTime+this.remaining;
      this.nextAt=at;this.remaining=0;this.source=source;
      source.onended=()=>{source.disconnect();if(!this.running)return;this.index++;this.remaining=this.practice.pause;next()};
      source.start(at);
    };next();
  }
  pause(){
    if(!this.running)return;
    this.running=false;this.remaining=Math.max(0,this.nextAt-this.ctx.currentTime);
    if(this.source){this.source.onended=null;this.source.stop();this.source.disconnect();this.source=null}
  }
}
