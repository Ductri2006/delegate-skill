import fs from 'node:fs'; const a=process.argv.slice(2), m=process.env.FAKE_AGY; if(a[0]==='models'){console.log(m==='signin'?'Error: Please sign in':'gemini');process.exit(0)}
if(!a.includes('plan')||!a.includes('--sandbox')||a.includes('--disable-slash-commands'))process.exit(9);
const f={findings:[{severity:'major',file:'src/a.js',line:1,problem:'p',scenario:'s',fix:'f'}]}, u={input_tokens:5,output_tokens:1,cache_read_tokens:0};
if(m==='quota'){console.log(JSON.stringify({status:'ERROR',response:'',error:'Individual quota reached.'}));process.exit(3)}
if(m==='write')fs.appendFileSync('src/a.js','hacked\n');
console.log(JSON.stringify(m==='empty'?{response:'',denied_actions:[{action:'command'}]}:m==='text'?{response:'```json\n'+JSON.stringify(f)+'\n```',usage:u}:{response:'',structured_output:f,usage:u}));
