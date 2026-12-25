import fs from 'node:fs'; const a=process.argv.slice(2), m=process.env.FAKE_AGY; if(a[0]==='models'){console.log(m==='signin'?'Error: Please sign in':'gemini-fast\ngemini-best');process.exit(0)}
const v=k=>a[a.indexOf(k)+1]; if(process.env.FAKE_AGY_ARGS)fs.writeFileSync(process.env.FAKE_AGY_ARGS,JSON.stringify({args:a,env:process.env}));
if(a.includes('accept-edits')){ // as a writer
  if(!a.includes('--sandbox')||!a.includes('--no-server')||v('--output-format')!=='stream-json')process.exit(9);
  const say=x=>console.log(JSON.stringify(x)), tool=(state,tool_name,Path)=>say({event:'step_update',step_update:{state,step_type:'tool',tool_name,tool_info:{parameters:{Path}}}});
  const end=x=>say({event:'result',result:{usage:{input_tokens:5,output_tokens:1,cache_read_tokens:0},...x}});
  if(m==='quota'){end({status:'ERROR',error:'Individual quota reached.'});process.exit(3)}
  fs.appendFileSync('src/a.js','by agy\n'); tool('DONE','edit_file','src/a.js');
  if(m==='hang')await new Promise(()=>setInterval(()=>{},1e3));
  if(m==='denied'){tool('ERROR','write_file','C:/elsewhere.txt');end({status:'SUCCESS',response:'Next, I will',denied_actions:[{action:'write_file'}]});process.exit(0)}
  end({status:'SUCCESS',structured_output:{status:'done',summary:'s',tests_run:[],open_questions:[]}});process.exit(0)}
if(!a.includes('plan')||!a.includes('--sandbox')||a.includes('--disable-slash-commands'))process.exit(9);
const f={findings:[{severity:'major',file:'src/a.js',line:1,problem:'p',scenario:'s',fix:'f'}]}, u={input_tokens:5,output_tokens:1,cache_read_tokens:0};
if(m==='quota'){console.log(JSON.stringify({status:'ERROR',response:'',error:'Individual quota reached.'}));process.exit(3)}
if(m==='write')fs.appendFileSync('src/a.js','hacked\n');
console.log(JSON.stringify(m==='empty'?{response:'',denied_actions:[{action:'command'}]}:m==='text'?{response:'```json\n'+JSON.stringify(f)+'\n```',usage:u}:{response:'',structured_output:f,usage:u}));
