import speech from "./voice/speech.js";
const read = async path => (await fetch(new URL(path,import.meta.url))).json();
const ready = Promise.all([read("./voice/config.json"), read("./voice/english.json")]).then(([config,voice])=>{
  speech.loadConfig(config); speech.loadVoice(voice);
});
self.onmessage=async ({data})=>{
  try{
    await ready;
    const bytes=new Uint8Array(speech.speak(data.text,{rawdata:"array",speed:Math.round(155*data.pace),amplitude:90,pitch:48}));
    if(bytes.length<44) throw Error("Could not render phrase");
    self.postMessage({id:data.id,bytes:bytes.buffer},[bytes.buffer]);
  }catch(error){self.postMessage({id:data.id,error:String(error)})}
};
