'use client';

import {useEffect,useRef,useState} from 'react';
import {Play,Square,Send} from 'lucide-react';

// The iframe has an opaque origin. Python's JS bridge cannot access SABAQ's
// cookies or storage, and the worker keeps long programs off the UI thread.
const workerSource = `
importScripts('https://cdn.jsdelivr.net/pyodide/v0.28.3/full/pyodide.js');
const engine = loadPyodide({indexURL:'https://cdn.jsdelivr.net/pyodide/v0.28.3/full/'});
engine.then(()=>postMessage({type:'ready'}),()=>postMessage({type:'load-error'}));
self.onmessage=async({data:code})=>{
 let output='', failed=false;
 const append=(line)=>{ if(output.length<4500)output+=(String(line).slice(0,4500-output.length)+'\\n'); };
 const py=await engine;
 const ns=py.toPy({});
 try{
  py.setStdout({batched:append});py.setStderr({batched:append});
  await py.runPythonAsync(code,{globals:ns,filename:'main.py'});
 }catch(e){failed=true;append(e.message||e);}
 finally{ns.destroy();}
 postMessage({type:'result',output:output.slice(0,4500),failed});
};
`;

const runner = `<!doctype html><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src blob: 'nonce-sabaq-python' https://cdn.jsdelivr.net 'wasm-unsafe-eval'; worker-src blob:; connect-src https://cdn.jsdelivr.net; base-uri 'none'; form-action 'none'">
<script nonce="sabaq-python">
let worker;
const emit=(data)=>parent.postMessage(data,'*');
addEventListener('message',({source,data})=>{
 if(source!==parent||!data||typeof data!=='object')return;
 if(data.type==='init'&&!worker){
  try{
   const url=URL.createObjectURL(new Blob([${JSON.stringify(workerSource)}],{type:'text/javascript'}));
   worker=new Worker(url,{type:'classic'});
   worker.onmessage=({data})=>{URL.revokeObjectURL(url);emit(data);};
   worker.onerror=()=>{URL.revokeObjectURL(url);emit({type:'load-error'});};
  }catch{emit({type:'load-error'});}
 }
 if(data.type==='run'&&worker&&typeof data.code==='string')worker.postMessage(data.code);
});
</script>`;

type Result={code:string;output:string;failed:boolean};
type Label=(kk:string,ru:string,en:string)=>string;
export function PythonTask({starter,disabled,onSubmit,label,practice=false}:{practice?:boolean;starter?:string;disabled:boolean;onSubmit:(value:string)=>void;label:Label}){
 const [code,setCode]=useState(starter??''),[note,setNote]=useState(''),[result,setResult]=useState<Result>(),[status,setStatus]=useState('idle'),[frame,setFrame]=useState(0);
 const iframe=useRef<HTMLIFrameElement>(null),timeout=useRef<ReturnType<typeof setTimeout>|undefined>(undefined),pending=useRef<string|null>(null),ready=useRef(false);
 function reset(message:string){clearTimeout(timeout.current);pending.current=null;ready.current=false;setStatus(message);setFrame(n=>n+1);}
 function execute(){if(pending.current===null)return;setStatus('running');iframe.current?.contentWindow?.postMessage({type:'run',code:pending.current},'*');clearTimeout(timeout.current);timeout.current=setTimeout(()=>reset('timeout'),5000);}
 useEffect(()=>{
  const listener=(e:MessageEvent)=>{
   if(e.source!==iframe.current?.contentWindow||e.origin!=='null'||pending.current===null)return;
   if(e.data?.type==='ready'){ready.current=true;execute();}
   if(e.data?.type==='load-error')reset('error');
   if(e.data?.type==='result'&&typeof e.data.output==='string'){
    clearTimeout(timeout.current);
    setResult({code:pending.current,output:e.data.output.slice(0,4500),failed:e.data.failed===true});pending.current=null;setStatus('idle');
   }
  };
  window.addEventListener('message',listener);
  return()=>{window.removeEventListener('message',listener);clearTimeout(timeout.current);};
 },[]);
 function run(){if(!code.trim()||pending.current!==null||disabled)return;setResult(undefined);pending.current=code;if(ready.current){execute();return;}setStatus('loading');iframe.current?.contentWindow?.postMessage({type:'init'},'*');timeout.current=setTimeout(()=>reset('error'),60000);}
 const active=status==='running'||status==='loading';
 const current=result?.code===code?result:undefined;
 const message=status==='loading'?label('Python жүктелуде…','Загружается Python…','Loading Python…'):status==='running'?label('Орындалуда…','Выполняется…','Running…'):status==='timeout'?label('5 секундтық шекке жетті. Кодты тексеріп, қайта іске қосыңыз.','Превышен лимит 5 секунд. Проверьте код.','5-second limit reached. Check your code.'):status==='error'?label('Python жүктелмеді. Байланысты тексеріп, Run басыңыз.','Python не загрузился. Проверьте соединение и нажмите Run.','Python could not load. Check your connection and press Run.'):current?current.output||label('Бағдарлама ештеңе шығармады.','Программа ничего не вывела.','The program produced no output.'):label('Кодты орындау үшін Run басыңыз.','Нажмите Run, чтобы выполнить код.','Press Run to execute your code.');
 return <section className="python-ide" aria-label="Mini Python IDE">
  <header><strong>Mini Python IDE</strong><code>main.py</code></header>
  <textarea aria-label="Python code" value={code} onChange={e=>setCode(e.target.value)} rows={8} maxLength={5000} disabled={disabled||active} autoCapitalize="none" autoCorrect="off" spellCheck={false} placeholder={'print("Hello World")'}/>
  <div className="python-actions"><button type="button" className="primary" disabled={disabled||active||!code.trim()} onClick={run}><Play size={16}/> Run</button>{active?<button type="button" className="outline" onClick={()=>reset('idle')}><Square size={16}/> Stop</button>:<button type="button" className="outline" disabled={disabled||!code} onClick={()=>{setCode('');setResult(undefined);setStatus('idle');}}>{label('Тазалау','Очистить','Clear')}</button>}</div>
  <b>{label('Нәтиже','Результат','Output')}</b><pre aria-live="polite" className={current?.failed?'python-error':undefined}>{message}</pre>
  {!practice&&<><label>{label('Түсіндірме (қажет болса)','Пояснение (при необходимости)','Explanation (if needed)')}<textarea rows={2} maxLength={1000} value={note} disabled={disabled} onChange={e=>setNote(e.target.value)}/></label>
  <button type="button" className="primary wide" disabled={disabled||active||!current} onClick={()=>{if(current)onSubmit(JSON.stringify({...current,note}));}}><Send size={18}/>{label('Жауапты жіберу','Отправить ответ','Submit answer')}</button></>}
  <iframe key={frame} hidden title="Python sandbox" sandbox="allow-scripts" ref={iframe} srcDoc={runner}/>
 </section>;
}
