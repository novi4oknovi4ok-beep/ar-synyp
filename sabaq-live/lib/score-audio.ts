let audio:AudioContext|null=null;
const listeners=new Set<()=>void>();
function notify(){for(const listener of listeners)listener();}
export function scoreSoundReady(){return audio?.state==='running';}
export function subscribeScoreSound(listener:()=>void){listeners.add(listener);return()=>{listeners.delete(listener);};}
export async function enableScoreSound(){
 try{
  const Audio=window.AudioContext||(window as any).webkitAudioContext;if(!Audio)return false;
  if(!audio||audio.state==='closed'){audio=new Audio();audio.onstatechange=notify;}
  // Prime the output within the trusted tap, including iOS Web Audio.
  const source=audio.createBufferSource();source.buffer=audio.createBuffer(1,1,22050);source.connect(audio.destination);source.start();
  await audio.resume();notify();return scoreSoundReady();
 }catch{notify();return false;}
}
export function playScoreSound(positive:boolean){
 if(!audio||audio.state!=='running')return false;
 const context=audio,now=context.currentTime,notes=positive?[523.25,783.99,1046.5]:[440];
 notes.forEach((frequency,i)=>{const oscillator=context.createOscillator(),gain=context.createGain(),at=now+i*.085;oscillator.type='sine';oscillator.frequency.value=frequency;gain.gain.setValueAtTime(0,at);gain.gain.linearRampToValueAtTime(.08,at+.012);gain.gain.exponentialRampToValueAtTime(.0001,at+.25);oscillator.connect(gain);gain.connect(context.destination);oscillator.onended=()=>{oscillator.disconnect();gain.disconnect();};oscillator.start(at);oscillator.stop(at+.28);});
 return true;
}
