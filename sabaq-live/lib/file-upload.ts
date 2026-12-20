export const UPLOAD_PART_BYTES=5*1024*1024;
export const fileTypes:Record<string,string>={pdf:'application/pdf',png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',webp:'image/webp',mp4:'video/mp4',webm:'video/webm'};
export function uploadMetadata(name:any,size:any,purpose:any=''){
 if(typeof name!=='string'||!name.trim()||name.length>200)throw new Error('Файл атауы қате');
 const video=purpose==='video',cover=purpose==='cover',limit=(video?40:cover?10:20)*1024*1024;
 if(!Number.isInteger(size)||size<1||size>limit)throw new Error(`Файл көлемі ${video?40:cover?10:20} МБ-тан аспауы керек`);
 const ext=name.split('.').pop()?.toLowerCase()||'';
 if(cover&&!['png','jpg','jpeg','webp'].includes(ext))throw new Error('Мұқаба үшін JPG, PNG немесе WebP суретін жүктеңіз');
 if(purpose==='presentation'&&ext!=='pdf')throw new Error('Слайдтар үшін тек PDF қабылданады');
 if(video&&!['mp4','webm'].includes(ext))throw new Error('MP4 немесе WebM видео жүктеңіз');
 if(!video&&['mp4','webm'].includes(ext))throw new Error('Видео жүктеу өрісін қолданыңыз');
 if(!fileTypes[ext])throw new Error('Қолдау көрсетілмейтін файл форматы');
 return {name,size,purpose,ext,contentType:fileTypes[ext],partCount:Math.ceil(size/UPLOAD_PART_BYTES)};
}
export function checkFileSignature(ext:string,bytes:Uint8Array){
 if(ext==='png'&&Array.from(bytes.slice(0,8)).join(',')!=='137,80,78,71,13,10,26,10')throw new Error('Жарамды PNG суретін жүктеңіз');
 if(['jpg','jpeg'].includes(ext)&&Array.from(bytes.slice(0,3)).join(',')!=='255,216,255')throw new Error('Жарамды JPG суретін жүктеңіз');
 if(ext==='webp'&&(new TextDecoder().decode(bytes.slice(0,4))!=='RIFF'||new TextDecoder().decode(bytes.slice(8,12))!=='WEBP'))throw new Error('Жарамды WebP суретін жүктеңіз');
 if(ext==='mp4'&&new TextDecoder().decode(bytes.slice(4,8))!=='ftyp')throw new Error('Жарамды MP4 қажет');
 if(ext==='webm'&&Array.from(bytes.slice(0,4)).join(',')!=='26,69,223,163')throw new Error('Жарамды WebM қажет');
 if(ext==='pdf'&&!new TextDecoder().decode(bytes.slice(0,1024)).includes('%PDF-'))throw new Error('Жарамды PDF файлын жүктеңіз');
}
// Bound memory even when the request has no Content-Length or lies about it.
export async function boundedUploadBody(req:Request,limit:number){
 const length=Number(req.headers.get('content-length')||0);if(length>limit)throw new Error('Жүктеу бөлігі тым үлкен. Бетті жаңартып, қайта жүктеңіз.');
 if(!req.body)throw new Error('Файл бөлігі бос');const reader=req.body.getReader(),chunks:Uint8Array[]=[];let size=0;
 try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>limit){await reader.cancel();throw new Error('Жүктеу бөлігі тым үлкен. Бетті жаңартып, қайта жүктеңіз.');}chunks.push(value);}}finally{reader.releaseLock();}
 const bytes=new Uint8Array(size);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.byteLength;}return bytes;
}
