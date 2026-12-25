import fs from 'node:fs'; import path from 'node:path'; import {spawn} from 'node:child_process';
const a=process.argv.slice(2), v=k=>a[a.indexOf(k)+1], wd=v('-C'), mode=fs.readFileSync(process.env.FAKE_MODE_FILE,'utf8').trim();
const input=fs.readFileSync(0,'utf8'); fs.writeFileSync(process.env.FAKE_MODE_FILE+'.input',input); fs.writeFileSync(process.env.FAKE_MODE_FILE+'.args',JSON.stringify(a)); fs.writeFileSync(process.env.FAKE_MODE_FILE+'.env',JSON.stringify(process.env));
const w=(f,t)=>{fs.mkdirSync(path.dirname(path.join(wd,f)),{recursive:true});fs.writeFileSync(path.join(wd,f),t)};
if(mode==='hang'){const c=spawn(process.execPath,['-e','setInterval(()=>{},1e3)'],{stdio:'inherit'});fs.writeFileSync(process.env.FAKE_MODE_FILE+'.pid',String(c.pid));setInterval(()=>{},1e3);}
else{ const rev=v('--output-schema').endsWith('review.json');
 if(!rev){ if(mode==='good')w('src/số điện.js','export const ok=1;\n'); if(mode==='env')w('src/.env.local','A=1\n'); if(mode==='outside')w('README.md','x\n'); if(mode==='mig')w('db/migration/V1__a.sql','drop\n'); if(mode==='secret')w('src/k.js','const k="ghp_'+'a'.repeat(36)+'"\n'); }
 const f=(s,file)=>({severity:s,file,line:1,problem:'p',scenario:'s',fix:'f'});
 if(mode==='crash')process.exit(7);
 if(mode==='limit'){console.log(JSON.stringify({type:'turn.failed',error:{message:'You hit your usage limit.'}}));process.exit(1);}
 fs.writeFileSync(v('-o'),mode==='badjson'?'nope':JSON.stringify(rev?{findings:[f('minor','a'),f('major','src/số điện.js'),f('minor','b'),f('blocker','c'),f('minor','d'),f('minor','e'),f('minor','g')]}:{status:'done',summary:'s',tests_run:[],open_questions:[]}));
 console.log(JSON.stringify({type:'turn.completed',usage:{input_tokens:10,cached_input_tokens:0,output_tokens:2}})); }
