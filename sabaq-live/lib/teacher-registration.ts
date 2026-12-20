export function teacherRegistration(b:{username?:unknown;name?:unknown;password?:unknown}){
 const username=typeof b.username==='string'?b.username.trim().toLowerCase():'',name=typeof b.name==='string'?b.name.trim():'';
 if(!/^[a-z0-9_]{3,32}$/.test(username))throw new Error('Логин: 3–32 латын әрпі, сан немесе _');
 if(name.length<2||name.length>100)throw new Error('Аты-жөніңізді жазыңыз (2–100 таңба)');
 if(typeof b.password!=='string'||b.password.length<10||b.password.length>128)throw new Error('Құпиясөз 10–128 таңба болуы керек');
 return {username,name,password:b.password};
}
