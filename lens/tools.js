'use strict';
// Data Lens. All processing takes place in this document.
const limit=262144;
const coder=new TextEncoder();
function requireValue(condition,message){if(!condition)throw new Error(message)}
function sizeOf(text){return coder.encode(text).byteLength}
function checked(text){
 requireValue(sizeOf(text)<=limit,'This input exceeds the 256 KiB limit.');
 return text;
}
function parse(text){
 try{return JSON.parse(text)}catch{throw Error('Check the JSON syntax, quotation marks and commas.')}
}
function show(data){
 const s=JSON.stringify(data,null,2);
 requireValue(s.length<=1048576,'Result too large. Split the sample into smaller pieces.');
 return s;
}
const asHex=buf=>Array.from(buf,v=>v.toString(16).padStart(2,'0')).join('');
async function fingerprint(text,alg='SHA-256'){
 requireValue(globalThis.crypto?.subtle,'Hashing requires a secure browser context. Use the HTTPS site or a supported local browser.');
 return asHex(new Uint8Array(await crypto.subtle.digest(alg,coder.encode(text))));
}
function encode64(text){
 let binary='';
 for(const byte of coder.encode(text))binary+=String.fromCharCode(byte);
 return btoa(binary);
}
function decode64(text){
 const x=text.replace(/\s/g,'').replaceAll('-','+').replaceAll('_','/');
 requireValue(/^[a-zA-Z0-9+/]*={0,2}$/.test(x),'Invalid Base64 alphabet.');
 try{return new TextDecoder('utf-8',{fatal:true}).decode(Uint8Array.from(atob(x),ch=>ch.charCodeAt(0)))}
 catch{throw Error('Expected Base64 containing UTF-8 text. Binary output is unsupported.')}
}
function scrub(s){
 const aliases=new Map(),hits=new Map();
 function replace(category,value){
  if(!aliases.has(category))aliases.set(category,new Map());
  const bucket=aliases.get(category);
  if(!bucket.has(value))bucket.set(value,bucket.size+1);
  hits.set(category,(hits.get(category)||0)+1);
  return '['+category+'-'+bucket.get(value)+']';
 }
 const rules=[
  [/^(?:authorization|cookie|set-cookie|proxy-authorization):[^\n]*/gim,'HEADER'],
  [/\bBearer[ \t]+\S+/gi,'TOKEN'],
  [/\beyJ[\w-]+\.[\w-]+\.[\w-]*/g,'JWT'],
  [/\b[\w.+%-]{1,100}@[\w.-]{1,200}\.[a-z]{2,32}\b/gi,'EMAIL'],
  [/\b(?:\d{1,3}\.){3}\d{1,3}\b/g,'IP'],
  [/\b[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}\b/gi,'ID']
 ];
 let result=s.replace(/("(?:password|passwd|secret|token|access_token|refresh_token|client_secret|api_?key|authorization|username|hostname|host|userPrincipalName)"\s*:\s*)("(?:[^"\\]|\\.)*")/gi,(_,key,value)=>key+JSON.stringify(replace('FIELD',value)));
 for(const [pattern,name] of rules)result=result.replace(pattern,value=>replace(name,value));
 const total=[...hits.values()].reduce((a,b)=>a+b,0);
 return {result,total,distinct:[...aliases.values()].reduce((a,b)=>a+b.size,0),summary:[...hits].map(([k,n])=>k+' × '+n).join(' · ')};
}
const steps=new Map([
 ['Decode Base64',decode64],['Encode Base64',encode64],
 ['Decode URL component',decodeURIComponent],['Encode URL component',encodeURIComponent],
 ['Format JSON',s=>show(parse(s))],['Minify JSON',s=>JSON.stringify(parse(s))],
 ['Mask common identifiers',s=>scrub(s).result],
 ['Make URLs inactive',s=>s.replace(/https?:\/\/[^\s"'<>]+/gi,v=>v.replace(/^http/i,'hxxp').replaceAll('.','[.]'))],
 ['Normalize Unicode',s=>s.normalize('NFC')],['Trim each line',s=>s.split('\n').map(x=>x.trim()).join('\n')],
 ['Remove duplicate lines',s=>[...new Set(s.split('\n'))].join('\n')],
 ['Sort lines',s=>s.split('\n').sort().join('\n')],
 ['UTF-8 to hex',s=>asHex(coder.encode(s))],
 ['Hex to UTF-8',s=>{
  const x=s.replace(/\s/g,'');
  requireValue(/^(?:[a-f0-9]{2})+$/i.test(x),'Enter complete pairs of hex digits.');
  return new TextDecoder('utf-8',{fatal:true}).decode(Uint8Array.from(x.match(/../g),v=>parseInt(v,16)));
 }],
 ['Unix time to UTC',s=>{
  const t=s.trim();requireValue(/^\d{10}(\d{3})?$/.test(t),'Use 10-digit seconds or 13-digit milliseconds.');
  return new Date(Number(t)*(t.length===10?1000:1)).toISOString();
 }],
 ['SHA-256',s=>fingerprint(s)],['SHA-384',s=>fingerprint(s,'SHA-384')],['SHA-512',s=>fingerprint(s,'SHA-512')]
]);
function validPlan(v){
 return Array.isArray(v)&&v.length<=12&&v.every(x=>steps.has(x));
}
async function compose(s,plan){
 requireValue(validPlan(plan)&&plan.length,'Add a step to begin.');
 let cursor=checked(s);
 for(const [i,n] of plan.entries()){
  try{cursor=checked(await steps.get(n)(cursor))}
  catch(e){throw Error('Step '+(i+1)+' · '+n+' — '+e.message)}
 }
 return cursor;
}
function compare(a,b){
 const diffs=[],totals={Added:0,Changed:0,Removed:0};
 function visit(x,y,p,d){
  if(Object.is(x,y))return;
  requireValue(d<48&&diffs.length<1500&&p.length<2048,'Use a smaller comparison with fewer nested values.');
  if(x!==null&&y!==null&&typeof x==='object'&&typeof y==='object'&&Array.isArray(x)===Array.isArray(y)){
   for(const key of new Set([...Object.keys(x),...Object.keys(y)])){
    visit(Object.hasOwn(x,key)?x[key]:undefined,Object.hasOwn(y,key)?y[key]:undefined,p+'/'+key.replaceAll('~','~0').replaceAll('/','~1'),d+1);
   }
  }else{
   const type=x===undefined?'Added':y===undefined?'Removed':'Changed';
   totals[type]++;
   diffs.push(type+'   '+(p||'(root)')+'\n'+(x===undefined?'':'− '+JSON.stringify(x)+'\n')+(y===undefined?'':'+ '+JSON.stringify(y)+'\n'));
  }
 }
 visit(parse(a),parse(b),'',0);
 return [diffs.join('\n')||'No structural differences found.',totals,'Arrays are compared by position. Paths use JSON Pointer escaping.'];
}
function events(text){
 const data=text.trim().startsWith('[')?parse(text):text.split('\n').filter(l=>l.trim()).map(parse);
 requireValue(Array.isArray(data)&&data.length>0&&data.length<=3000,'Use 1–3,000 JSON events.');
 const rows=data.map((r,i)=>{
  requireValue(r&&typeof r==='object'&&!Array.isArray(r),'Each event must be an object.');
  const stamp=String(r.timestamp??r._time??r.TimeGenerated??r.createdDateTime??r.time??'');
  const instant=/^\d{10}(\d{3})?$/.test(stamp)?Number(stamp)*(stamp.length===10?1000:1):/^\d{4}-\d\d-\d\dT.*(?:Z|[+-]\d\d:\d\d)$/i.test(stamp)?Date.parse(stamp):NaN;
  const time=Number.isFinite(instant)?new Date(instant).toISOString():null;
  return {time,row:i+1,actor:r.actor??r.user??r.userPrincipalName??r.UserPrincipalName??'—',event:r.event??r.operationName??r.ActionType??r.EventID??'—',outcome:r.result??r.status?.errorCode??r.outcome??'—'};
 });
 rows.sort((a,b)=>(a.time||'~').localeCompare(b.time||'~'));
 const missing=rows.filter(x=>!x.time).length;
 const output=rows.map(r=>[r.time??'TIME UNKNOWN','row '+r.row,...[r.actor,r.event,r.outcome].map(x=>JSON.stringify(x))].join('   ·   ')).join('\n');
 return [output,{'Events':rows.length,'Timed':rows.length-missing,'Unknown time':missing},'Times shown in UTC. Unknown times appear last. Row numbers refer to source records.'];
}
function guess(s){
 const t=s.trim();
 try{const x=JSON.parse(t);if(x&&typeof x==='object')return 'JSON'}catch{}
 if(/^\d{10}(\d{3})?$/.test(t))return 'Possible epoch';
 if(/^([a-fA-F\d]{2}){4,}$/.test(t))return 'Possible hex';
 if(t.length>=12&&/^[\w+/=-]+$/.test(t))try{decode64(t);return 'Possible Base64'}catch{}
 return 'Text';
}
async function analyze(task,s,other,plan){
 checked(s);requireValue(s.length,'Paste a sample or choose Use example.');
 if(task==='Diff'){
  checked(other);const a=s.split('\n'),b=other.split('\n'),out=[];let same=0;
  for(let i=0;i<Math.max(a.length,b.length);i++){
   if(a[i]===b[i]){same++;continue}
   out.push('Line '+(i+1)+(a[i]===undefined?'':'\n− '+a[i])+(b[i]===undefined?'':'\n+ '+b[i]))
  }
  return [out.join('\n\n')||'Identical text',{Changed:out.length,Unchanged:same},'Compared by line number. Minus shows original text and plus shows revised text.']
 }
 if(task==='Compare')return compare(s,checked(other));
 if(task==='Timeline')return events(s);
 if(task==='Mask'){
  const x=scrub(s);
  return [x.result,{'Matches':x.total,'Unique values':x.distinct,'Characters':x.result.length},(x.summary||'No supported patterns found')+' · Check names, secrets, IPv6 and free text manually.'];
 }
 if(task==='Transform'){
  const x=await compose(s,plan);
  return [x,{'Steps run':plan.length,'Input bytes':sizeOf(s),'Output bytes':sizeOf(x)},'Each step consumes UTF-8 text. Only step names are saved in a plan.'];
 }
 const matches=scrub(s).total;
 const type=guess(s);
 const output=['Format estimate   '+type,'','SHA-256 of editor text',await fingerprint(s),'','Potential masking matches   '+matches,'','Suggested next step',matches?'Review Mask before sharing.':({'Possible Base64':'Try Decode Base64 in Transform.','Possible hex':'Try Hex to UTF-8 in Transform.','Possible epoch':'Try Unix time to UTC in Transform.',JSON:'Use Compare for a second version, or Transform to format JSON.'}[type]||'Choose Transform to clean or convert the text.')].join('\n');
 return [output,{'UTF-8 bytes':sizeOf(s),'Lines':s.split('\n').length,'Mask matches':matches},'Format estimates are hints. A hash alone does not establish authenticity.'];
}
// Analyst review: normalize exports without fetching remote schemas.
const reviewLimit=2*1024*1024;
function csvObjects(raw,sep=','){
 const rows=[];let line=[],field='',inside=false,closed=false,cells=0;
 function push(){
  requireValue(++cells<=180000&&line.length<256,'Table exceeds the field limit.');
  line.push(field);field='';closed=false;
 }
 function end(){
  if(field.length||closed||line.length){
   push();rows.push(line);line=[];
   requireValue(rows.length<=10001,'Use up to 10,000 records.');
  }
 }
 for(let i=0;i<raw.length;i++){
  const c=raw[i];
  if(inside){
   if(c==='"'){
    if(raw[i+1]==='"'){field+='"';i++}
    else{inside=false;closed=true}
   }else field+=c;
  }else if(c===sep)push();
  else if(c==='\r'||c==='\n'){
   end();if(c==='\r'&&raw[i+1]==='\n')i++;
  }else if(c==='"'&&!field&&!closed)inside=true;
  else{requireValue(!closed&&c!=='"','Malformed quote near record '+(rows.length+1));field+=c}
 }
 requireValue(!inside,'Unclosed CSV quote.');end();
 const keys=(rows.shift()||[]).map(k=>k.trim());
 requireValue(keys.length&&keys.every(k=>k&&k.length<=180)&&new Set(keys).size===keys.length,'Use unique, nonempty headers up to 180 characters.');
 return rows.map((r,i)=>{
  requireValue(r.length===keys.length,'Column count differs at record '+(i+1)+'.');
  return Object.fromEntries(r.map((v,j)=>[keys[j],v]));
 });
}
function readRows(s){
 requireValue(sizeOf(s)<=reviewLimit,'Use an export up to 2 MiB.');
 const raw=s.trimStart();
 requireValue(raw.length,'Paste records, select an example or open a file.');
 let rows;
 if(raw[0]==='['||raw[0]==='{'){
  try{
   const doc=JSON.parse(raw);
   rows=Array.isArray(doc)?doc:[doc.value,doc.results,doc.records].find(Array.isArray)||[doc];
  }catch{
   rows=[];
   for(const [i,l] of raw.split(/\r?\n/).entries()){
    if(!l.trim())continue;
    try{rows.push(JSON.parse(l))}catch{throw Error('Invalid JSON or JSON Lines at line '+(i+1)+'.')}
   }
  }
 }else rows=csvObjects(s.replace(/^\uFEFF/,''),raw.split(/\r?\n/,1)[0].includes('\t')?'\t':',');
 requireValue(rows.length&&rows.length<=10000,'Expected 1–10,000 records.');
 let cells=0;
 const keys=new Set();let totalWidth=0;
 const records=rows.map((row,i)=>{
  requireValue(row&&typeof row==='object'&&!Array.isArray(row),'Expected an object at record '+(i+1));
  const r=row.result&&typeof row.result==='object'&&!Array.isArray(row.result)?row.result:row;
  const copy=Object.assign(Object.create(null),r);
  for(const [key,value] of Object.entries(r)){
   if(value&&typeof value==='object'){
    if(!Array.isArray(value))for(const [k,v] of Object.entries(value)){
     if(!Object.hasOwn(copy,key+'.'+k))copy[key+'.'+k]=v;
    }
    delete copy[key];
   }
  }
  for(const k of Object.keys(copy)){
   requireValue(++cells<=180000&&k.length<=180,'Reduce the row count or column width.');
   if(copy[k]!==null&&typeof copy[k]==='object'){delete copy[k];continue}
   totalWidth+=k.length;requireValue(totalWidth<=4000000,"Reduce header lengths or row count.");keys.add(k);
  }
  requireValue(keys.size<=256,'Use at most 256 distinct fields.');
  return copy;
 });
 requireValue(keys.size,'No scalar fields detected.');
 return {records,keys:[...keys]};
}
const fields={
 time:['time','timestamp','date','ts','createdAt'],actor:['actor','user','creator','author','name'],
 source:['source','location','city'],event:['event','action','activity','type'],result:['result','status','outcome'],trace:['trace','reference','id']
};
function detect(keys){
 const lower=new Map(keys.map(k=>[k.toLowerCase(),k]));
 return Object.fromEntries(Object.entries(fields).map(([k,list])=>[k,list.map(name=>lower.get(name.toLowerCase())).find(Boolean)||'']));
}
function moment(input){
 const v=String(input??'').trim();
 if(/^\d{10}(?:\.\d+)?$/.test(v))return new Date(+v*1000).toISOString();
 if(/^\d{13}$/.test(v))return new Date(+v).toISOString();
 const m=v.match(/^(\d{4})-(\d\d)-(\d\d)[T ](\d\d):(\d\d):(\d\d)(?:\.\d{1,9})?(Z|[+-]\d\d:?\d\d)$/i);
 if(!m||+m[2]<1||+m[2]>12||+m[3]<1||+m[3]>new Date(Date.UTC(+m[1],+m[2],0)).getUTCDate()||+m[4]>23||+m[5]>59||+m[6]>59)return null;
 const stamp=Date.parse(v.replace(' ','T'));
 return Number.isFinite(stamp)?new Date(stamp).toISOString():null;
}
function disposition(k,v){
 if(!v)return 'Unknown';
 if(/^(success|succeeded|successful)$/i.test(v))return 'Success';
 if(/^(failure|fail|failed|denied|blocked)$/i.test(v))return 'Failure';
 return 'Other';
}
function project(records,mapping){
 const seen=new Set();
 return records.map((r,i)=>{
  const v=Object.fromEntries(Object.entries(mapping).map(([k,col])=>[k,col?String(r[col]??'').trim():'']));
  const identity=JSON.stringify(Object.keys(r).sort().map(k=>[k,r[k]]));
  const duplicate=seen.has(identity);seen.add(identity);
  const utc=moment(v.time);
  return {...v,index:i+1,utc,duplicate,outcome:disposition(mapping.result,v.result)};
 }).sort((a,b)=>a.utc===b.utc?a.index-b.index:!a.utc?1:!b.utc?-1:a.utc<b.utc?-1:1);
}
function summarize(rows){
 const seen=new Set();let failures=0,unknown=0,duplicates=0;
 for(const r of rows){
  if(r.actor)seen.add(r.actor);
  if(r.outcome==='Failure')failures++;
  if(!r.utc)unknown++;
  if(r.duplicate)duplicates++;
 }
 return {failures,unknown,duplicates,actors:seen.size};
}
function counts(rows,key){
 const m=new Map();
 for(const row of rows)if(row[key])m.set(row[key],(m.get(row[key])||0)+1);
 return [...m].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]));
}
function eventJson(s){return JSON.stringify(readRows(s).records)}
function tableJson(s,delimiter){return show(csvObjects(s,delimiter))}
function fromFiletime(s){
 requireValue(/^\d{1,18}$/.test(s.trim()),'Use a Windows FILETIME value.');
 return new Date(Number(BigInt(s.trim())/10000n-11644473600000n)).toISOString();
}
function addTools(){
 const extra=[
 ['CSV to JSON',s=>tableJson(s,',')],['TSV to JSON',s=>tableJson(s,'\t')],
 ['JSON Lines to array',s=>show(s.split(/\r?\n/).filter(x=>x.trim()).map(parse))],
 ['Array to JSON Lines',s=>{const a=parse(s);requireValue(Array.isArray(a),'Expected an array.');return a.map(x=>JSON.stringify(x)).join('\n')}],
 ['Flatten event fields',eventJson],
 ['Normalize event timeline',s=>{const table=readRows(s);return show(project(table.records,detect(table.keys)))}],
 ['FILETIME to UTC',fromFiletime],
 ['UTC to Unix seconds',s=>{const t=moment(s);requireValue(t,'Include an offset or Z.');return String(Date.parse(t)/1000)}],
 ['URL parameters to JSON',s=>show([...new URLSearchParams(s.includes('?')?s.slice(s.indexOf('?')+1).split('#')[0]:s)])],
 ['Count exact lines',s=>show(counts(s.split(/\r?\n/).map(x=>({x})),'x'))],
 ['Remove blank lines',s=>s.split(/\r?\n/).filter(x=>x.trim()).join('\n')],
 ['Extract email addresses',s=>[...new Set(s.match(/\b[\w.+%-]{1,100}@[\w.-]{1,200}\.[a-z]{2,32}\b/gi)||[])].join('\n')],
 ['Extract IPv4 addresses',s=>[...new Set((s.match(/\b(?:\d{1,3}\.){3}\d{1,3}\b/g)||[]).filter(ip=>ip.split('.').every(x=>Number(x)<=255)))].join('\n')],
 ['Extract SHA-256 values',s=>[...new Set(s.toLowerCase().match(/\b[\da-f]{64}\b/g)||[])].join('\n')],
 ['Decode JSON string',s=>{const a=parse(s);requireValue(typeof a==='string','Expected a quoted JSON string.');return a}],
 ['Encode JSON string',s=>JSON.stringify(s)]
 ];
 for(const [name,op] of extra)steps.set(name,op);
}
addTools();
// Independent text adapters. Each entry includes a runnable public example.
const catalog=new Map();
function add(group,name,example,fn){
 requireValue(!steps.has(name),'Duplicate operation '+name);
 catalog.set(name,{group,example});
 steps.set(name,fn);
}
const phrase='Blue Sky 42',list='pear\napple\npear\nfig';
const words=s=>s.replace(/(\p{Ll})(\p{Lu})/gu,'$1 $2').match(/[\p{L}\p{N}][\p{L}\p{M}\p{N}]*/gu)||[];
const cap=x=>x.charAt(0).toUpperCase()+x.slice(1).toLowerCase();
const lines=s=>s.split(/\r?\n/);
const numbers=s=>{const a=s.trim().split(/[\s,]+/).map(Number);requireValue(s.trim()&&a.every(Number.isFinite),'Use numbers separated by commas or spaces.');return a};
function batch(group,example,ops){for(const [key,fn] of Object.entries(ops))add(group,key,example,fn)}
batch('Text',phrase,{
 'Uppercase':s=>s.toUpperCase(),'Lowercase':s=>s.toLowerCase(),'Title case':s=>words(s).map(cap).join(' '),
 'Sentence case':s=>cap(s.trim()),'Swap case':s=>Array.from(s,x=>x===x.toUpperCase()?x.toLowerCase():x.toUpperCase()).join(''),
 'camelCase':s=>words(s).map((x,i)=>i?cap(x):x.toLowerCase()).join(''),
 'PascalCase':s=>words(s).map(cap).join(''),'snake_case':s=>words(s).join('_').toLowerCase(),
 'kebab-case':s=>words(s).join('-').toLowerCase(),'CONSTANT_CASE':s=>words(s).join('_').toUpperCase(),
 'dot.case':s=>words(s).join('.').toLowerCase(),'URL slug':s=>words(s.normalize('NFKD').replace(/\p{M}/gu,'')).join('-').toLowerCase(),
 'Reverse code points':s=>[...s].reverse().join(''),'Reverse word order':s=>words(s).reverse().join(' '),
 'Remove whitespace':s=>s.replace(/\s/g,''),'Collapse whitespace':s=>s.trim().replace(/\s+/g,' '),
 'Remove punctuation':s=>s.replace(/\p{P}/gu,''),'Keep digits':s=>s.replace(/\D/g,''),'Keep letters':s=>s.replace(/[^\p{L}\p{M}]/gu,''),
 'Remove diacritics':s=>s.normalize('NFD').replace(/\p{M}/gu,''),'Expand tabs':s=>s.replaceAll('\t','    '),
 'Straighten quotes':s=>s.replace(/[“”]/g,'"').replace(/[‘’]/g,"'"),
 'Word count':s=>String(words(s).length),'Word frequencies':s=>show(counts(words(s.toLowerCase()).map(x=>({x})),'x')),
 'Character frequencies':s=>show(counts(Array.from(s,x=>({x})),'x')),
 'Text statistics':s=>show({words:words(s).length,codePoints:[...s].length,bytes:sizeOf(s),lines:lines(s).length}),
 'Words to lines':s=>words(s).join('\n'),'Remove invisible marks':s=>s.replace(/[\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g,''),
 'Escape regular expression':s=>s.replace(/[.*+?^$()|[\]\\{}]/g,'\\$&')
});
batch('Lines',list,{
 'Reverse lines':s=>lines(s).reverse().join('\n'),'Sort descending':s=>lines(s).sort().reverse().join('\n'),
 'Natural sort':s=>lines(s).sort(new Intl.Collator('en',{numeric:true}).compare).join('\n'),
 'Sort by length':s=>lines(s).sort((a,b)=>a.length-b.length).join('\n'),
 'Number lines':s=>lines(s).map((x,i)=>(i+1)+'. '+x).join('\n'),
 'Remove line numbers':s=>lines(s).map(x=>x.replace(/^\s*\d+[.)]\s+/, '')).join('\n'),
 'Line count':s=>String(lines(s).length),'Join with commas':s=>lines(s).join(', '),'Join with spaces':s=>lines(s).join(' '),
 'Only repeated lines':s=>counts(lines(s).map(x=>({x})),'x').filter(x=>x[1]>1).map(x=>x[0]).join('\n'),
 'Ignore case and deduplicate':s=>[...new Map(lines(s).map(x=>[x.toLowerCase(),x])).values()].join('\n'),
 'Lines to JSON array':s=>show(lines(s)),'Markdown bullets':s=>lines(s).map(x=>'- '+x).join('\n'),
 'Markdown checklist':s=>lines(s).map(x=>'- [ ] '+x).join('\n'),'Quote lines':s=>lines(s).map(x=>'> '+x).join('\n'),
 'Normalize LF':s=>s.replace(/\r\n?/g,'\n'),'Convert to CRLF':s=>s.replace(/\r\n?|\n/g,'\r\n'),
 'Indent two spaces':s=>lines(s).map(x=>'  '+x).join('\n'),'Remove indentation':s=>lines(s).map(x=>x.trimStart()).join('\n')
});
batch('Encoding','Café & tea ☕',{
 'Encode Base64URL':s=>encode64(s).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,''),
 'UTF-8 to binary':s=>Array.from(coder.encode(s),v=>v.toString(2).padStart(8,'0')).join(' '),
 'UTF-8 to decimal bytes':s=>Array.from(coder.encode(s)).join(' '),
 'Unicode code points':s=>Array.from(s,c=>'U+'+c.codePointAt(0).toString(16).toUpperCase().padStart(4,'0')).join(' '),
 'Escape HTML':s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;'),
 'HTML numeric entities':s=>Array.from(s,c=>'&#'+c.codePointAt(0)+';').join(''),
 'Unicode NFD':s=>s.normalize('NFD'),'Unicode NFKC':s=>s.normalize('NFKC'),'Unicode NFKD':s=>s.normalize('NFKD'),
 'Encode full URI':encodeURI,'Form value encoding':s=>encodeURIComponent(s).replaceAll('%20','+'),
 'ROT13':s=>s.replace(/[A-Za-z]/g,c=>String.fromCharCode(c.charCodeAt(0)+(c.toLowerCase()<'n'?13:-13)))
});
add('Encoding','Decode HTML entities','&lt;tea&gt; &#9749;',s=>s.replace(/&(amp|lt|gt|apos|quot|#\d+|#x[\da-fA-F]+);/g,(_,v)=>v[0]==='#'?String.fromCodePoint(Number(v.slice(1).replace(/^x/,'0x'))):({amp:'&',lt:'<',gt:'>',apos:"'",quot:'"'})[v]));
add('Encoding','Code points to text','U+0041 U+1F30A',s=>s.trim().split(/\s+/).map(x=>String.fromCodePoint(Number('0x'+x.replace(/^U\+/i,'')))).join(''));
for(const base of [2,10])add('Encoding',(base===2?'Binary':'Decimal')+' bytes to UTF-8',base===2?'01000001':'65 66',s=>new TextDecoder('utf-8',{fatal:true}).decode(Uint8Array.from(s.trim().split(/\s+/),x=>{
 requireValue((base===2?/^[01]{8}$/:/^\d{1,3}$/).test(x)&&parseInt(x,base)<=255,'Invalid byte.');return parseInt(x,base)
})));
const sampleObject='{"name":"Ocean","pages":23}';
batch('Data',sampleObject,{
 'JSON keys':s=>show(Object.keys(parse(s))),'JSON values':s=>show(Object.values(parse(s))),
 'JSON entries':s=>show(Object.entries(parse(s))),
 'Sort JSON keys':s=>JSON.stringify(parse(s),(_,x)=>x&&typeof x==='object'&&!Array.isArray(x)?Object.fromEntries(Object.keys(x).sort().map(k=>[k,x[k]])):x,2),
 'JSON to query string':s=>new URLSearchParams(parse(s)).toString(),
 'JSON to YAML 1.2 (flow)':s=>'---\n'+show(parse(s))+'\n...\n',
 'Validate JSON':s=>{const a=parse(s);return 'Valid JSON · '+(Array.isArray(a)?'array':a===null?'null':typeof a)}
});
function delimited(s,d){
 const a=parse(s);requireValue(Array.isArray(a)&&a.length&&a.every(x=>x&&typeof x==='object'&&!Array.isArray(x)),'Use an array of objects.');
 const keys=[...new Set(a.flatMap(Object.keys))];requireValue(keys.length*a.length<=100000,'Too many cells.');
 const line=row=>row.map(x=>'"'+(typeof x==='object'&&x!==null?JSON.stringify(x):String(x??'')).replaceAll('"','""')+'"').join(d);
 return [line(keys),...a.map(r=>line(keys.map(k=>Object.hasOwn(r,k)?r[k]:'')))].join('\n')
}
for(const [name,d] of [['CSV',','],['TSV','\t']])add('Data','JSON array to '+name,'['+sampleObject+']',s=>delimited(s,d));
add('Data','JSON array to lines','["a","b"]',s=>parse(s).map(x=>typeof x==='string'?x:JSON.stringify(x)).join('\n'));
add('Data','Query to object','color=red&color=blue',s=>{const obj=Object.create(null);for(const [k,v] of new URLSearchParams(s))(obj[k]??=[]).push(v);return show(obj)});
add('Data','URL breakdown','https://example.org/books?id=3#intro',s=>{const {protocol,hostname,port,pathname,search,hash}=new URL(s);return show({protocol,hostname,port,pathname,search,hash})});
add('Data','XML structure to JSON','<book year="2026"><title>Ocean</title></book>',s=>{
 requireValue(!/<!DOCTYPE|<!ENTITY|<\?xml-stylesheet/i.test(s),'External declarations are unsupported.');
 const doc=new DOMParser().parseFromString(s,'application/xml');requireValue(!doc.querySelector('parsererror'),'Invalid XML.');
 function node(e){return e.nodeType===1?{tag:e.nodeName,attributes:Object.fromEntries(Array.from(e.attributes,a=>[a.name,a.value])),children:Array.from(e.childNodes,node)}:e.nodeValue}
 return show(node(doc.documentElement))
});
const bases={Binary:2,Octal:8,Decimal:10,Hexadecimal:16};
for(const [a,base] of Object.entries(bases))for(const [b,out] of Object.entries(bases))if(a!==b)add('Numbers',a+' to '+b,(42).toString(base),s=>{
 const x=s.trim();requireValue(x.length<=4096&&/^[a-f0-9]+$/i.test(x)&&[...x].every(c=>parseInt(c,16)<base),'Use unsigned digits in base '+base+'.');
 return BigInt(({2:'0b',8:'0o',10:'',16:'0x'})[base]+x).toString(out)
});
for(const [name,fn] of Object.entries({
 Sum:a=>a.reduce((x,y)=>x+y,0),Mean:a=>a.reduce((x,y)=>x+y,0)/a.length,Median:a=>{a.sort((x,y)=>x-y);return (a[Math.floor(a.length/2)]+a[Math.floor((a.length-1)/2)])/2},
 Minimum:a=>a.reduce((x,y)=>Math.min(x,y)),Maximum:a=>a.reduce((x,y)=>Math.max(x,y)),
 'Sort numbers':a=>a.sort((x,y)=>x-y).join('\n')
}))add('Numbers',name,'3, 9, 4, 12',s=>String(fn(numbers(s))));
for(const [a,b,ratio,shift=0] of [
 ['Celsius','Fahrenheit',1.8,32],['km','miles',1/1.609344],['metres','feet',1/.3048],['cm','inches',1/2.54],
 ['kg','pounds',1/.45359237],['litres','US gallons',1/3.785411784],['degrees','radians',Math.PI/180],
 ['bytes','KiB',1/1024],['bytes','MiB',1/1048576],['MiB','MB',1.048576],['GiB','GB',1.073741824],
 ['bits','bytes',1/8],['hours','seconds',3600],['days','hours',24],['seconds','milliseconds',1000],
 ['minutes','seconds',60],['km/h','mph',1/1.609344]
])for(const rev of [false,true])add('Units',rev?b+' to '+a:a+' to '+b,'42',s=>numbers(s).map(n=>{
 const y=rev?(n-shift)/ratio:n*ratio+shift;requireValue(Number.isFinite(y),'Value out of range.');return Number(y.toPrecision(12))
}).join('\n'));
add('Generate','UUID v4','1',s=>{requireValue(/^(?:[1-9]\d?|100)$/.test(s.trim()),'Enter how many UUIDs to generate (1–100).');return Array.from({length:+s},()=>crypto.randomUUID()).join('\n')});
add('Time','UTC to Unix milliseconds','2026-01-01T00:00:00Z',s=>{const x=moment(s);requireValue(x,'Include a time zone.');return String(Date.parse(x))});
add('Time','UTC to RFC 1123','2026-01-01T00:00:00Z',s=>{const x=moment(s);requireValue(x,'Include a time zone.');return new Date(x).toUTCString()});
const oldExamples=['SGVsbG8=','Hello','hello%20world','hello world',sampleObject,sampleObject,'hello@example.test','https://example.org','café','  tea  ',list,list,'Hello','4869','1700000000','abc','abc','abc','name,qty\npear,2','name\tqty\npear\t2',sampleObject,'[1,2]',sampleObject,'[{"time":"2026-01-01T00:00:00Z"}]','116444736000000000','2026-01-01T00:00:00Z','?page=1',list,'a\n\nb','hello@example.test','192.0.2.1','a'.repeat(64),'"hello"','hello'];
const names=[...steps.keys()];
oldExamples.forEach((example,i)=>catalog.set(names[i],{example,group:['Encoding','Encoding','Encoding','Encoding','Data','Data','Privacy','Privacy','Text','Lines','Lines','Lines','Encoding','Encoding','Time','Hash','Hash','Hash','Data','Data','Data','Data','Data','Data','Time','Time','Data','Lines','Lines','Extract','Extract','Extract','Encoding','Encoding'][i]}));
let pending,chain=false;
const starters=[
 ['Clean and sort a list',['Trim each line','Remove blank lines','Remove duplicate lines','Natural sort'],'  Plum\nApple\nPlum\n\n Pear '],
 ['Read encoded JSON',['Decode Base64','Format JSON'],examples.Transform[2]],
 ['Table to JSON Lines',['CSV to JSON','Array to JSON Lines'],'fruit,qty\nPlum,2\nPear,3'],
 ['Tidy a web address',['URL parameters to JSON','Format JSON'],'https://example.org/?fruit=pear&count=2'],
 ['Make a page slug',['Remove diacritics','URL slug'],'Café by the Sea'],
 ['Prepare a sample',['Mask common identifiers','Make URLs inactive'],'Email sam@example.test at https://example.org/']
];
starters.forEach(([name],i)=>by('starters').add(new Option(name,String(i))));
by('starters').onchange=()=>{
 const selected=by('starters').value;if(!selected)return;
 const [,actions,example]=starters[+selected];by('starters').value='';
 if(!by('source').value||by('source').dataset.sample==='yes'){by('source').value=example;by('source').dataset.sample='yes'}
 preset([...actions],false);setChain(true)
};
function setChain(on){
 chain=on;
 by('replaceMode').setAttribute('aria-pressed',String(!on));
 by('chainMode').setAttribute('aria-pressed',String(on));
 by('libraryList').classList.toggle('chain',on);
}
by('replaceMode').onclick=()=>setChain(false);
by('chainMode').onclick=()=>setChain(true);
function schedule(){
 reset();
 if(task==='Transform'&&plan.length&&by('source').value&&by('live').checked){
  if(sizeOf(by('source').value)>65536){message('Large input. Select Run workflow to update the result.');return}
  pending=setTimeout(()=>run(),230)
 }
}
by('live').onchange=schedule;
by('emptyPlan').onclick=()=>{plan=[];renderPlan();schedule();setChain(false)};
function appendAction(name){
 if(!steps.has(name))return;
 if(plan.length>=12)return message('Maximum 12 steps. Remove a step before adding another.',true);
 plan.push(name);setChain(true);renderPlan();schedule()
}
by('sequence').ondrop=e=>{
 const name=e.dataTransfer.getData('application/x-lens-operation');
 if(!steps.has(name))return;
 e.preventDefault();e.stopPropagation();appendAction(name)
};
function pickOperation(name){
 if(chain)appendAction(name);
 else{plan=[name];renderPlan();run()}
}
function displayItems(items){
 const box=by('libraryList');box.replaceChildren();box.scrollTop=0;
 const filtered=!!(by('search').value||by('group').value);
 by('library').classList.toggle('filtered',filtered);
 const groups=new Map();
 const common=['Format JSON','Decode Base64','Encode Base64','Remove duplicate lines','CSV to JSON','Decode URL component','SHA-256','Unix time to UTC'];
 if(!filtered)groups.set('Popular',common);
 for(const n of items){
  if(!filtered&&common.includes(n))continue;
  const g=catalog.get(n).group;
  if(!groups.has(g))groups.set(g,[]);
  groups.get(g).push(n)
 }
 for(const [g,list] of groups){
  el(box,'small',g.toUpperCase());
  for(const n of list){
   const b=button(box,n,()=>pickOperation(n));b.draggable=true;
   b.title='Example input · '+catalog.get(n).example.slice(0,75);
   b.ondragstart=e=>e.dataTransfer.setData('application/x-lens-operation',n)
  }
 }
 if(!items.length)el(box,'p','No matches. Try fewer words or another category.');
}

const get=id=>document.getElementById(id),route=document.body.dataset.route;
const presets={units:names.filter(n=>catalog.get(n).group==='Units'),writing:['Trim each line','Remove duplicate lines','Collapse whitespace','Remove blank lines','Natural sort','Number lines','Title case','Lowercase','Uppercase'],base64:['Decode Base64','Encode Base64'],'json-formatter':['Format JSON','Minify JSON','Sort JSON keys','JSON keys'],'csv-to-json':['CSV to JSON','JSON array to CSV','TSV to JSON','JSON array to TSV'],'uuid-generator':['UUID v4'],'hash-generator':['SHA-256','SHA-384','SHA-512'],'timestamp-converter':['Unix time to UTC','UTC to Unix seconds']};
if(route==='home'){
 const targets=new Map(Object.entries(presets).map(([k,v])=>[v[0],k]));
 let active='All';
 const groups=['Files','Text','Data','Text','Data','Numbers','Numbers','Data','Files','Text','Text','Numbers'];
 for(const b of document.querySelectorAll('.filters button'))b.onclick=()=>{
  active=b.textContent;get('lookup').value='';
  for(const btn of document.querySelectorAll('.filters button'))btn.setAttribute('aria-pressed',String(btn===b));filter()
 };
 function filter(){
  const q=get('lookup').value.trim().toLowerCase(),matches=get('matches');matches.replaceChildren();
  let found=0;
  for(const [i,a] of document.querySelectorAll('.cards a').entries()){
   a.hidden=(!q&&active!=='All'&&active!==groups[i])||!(a.textContent+' '+a.dataset.tags).toLowerCase().includes(q);
   if(!a.hidden)found++;
  }
  for(const name of names.slice().sort()){
   if(!q||matches.childElementCount>=6)break;
   if(!name.toLowerCase().includes(q))continue;
   const a=document.createElement('a');a.textContent=name;a.href='workspace/#op='+encodeURIComponent(name);matches.append(a)
  }
  get('more').hidden=!matches.childElementCount;

  get('empty').textContent=found||matches.childElementCount?'':'No match. Try a shorter word or clear your search.'
 }
 get('lookup').oninput=()=>{active='All';for(const b of document.querySelectorAll('.filters button'))b.setAttribute('aria-pressed',String(b.textContent==='All'));filter()};filter()
}else{
 let version=0,timer;
 const input=get('input'),mode=get('mode'),file=get('file'),canvas=get('canvas'),other=get('other');
 const notice=t=>get('notice').textContent=t;
 let operation=presets[route]?.[0];
 if(route==='tool'){
  try{operation=decodeURIComponent(location.hash.slice(1))}catch{}
  if(!steps.has(operation)){location.replace('/lens/')}
  else{
   document.querySelector('h1').textContent=operation;document.title=operation+' · VIDRARCH Lens';
   get('description').textContent='Try the sample below, then replace it with your own '+({Numbers:'numbers',Units:'values, separated by spaces',Lines:'list, one item per line',Time:'date or time'}[catalog.get(operation).group]||'text')+'.';
   get('run').textContent=operation;
  }
 }
 function hint(){
  if(!mode||!operation)return;
  if(route==='csv-to-json')get('run').textContent=operation;
  if(route==='json-formatter')get('run').textContent=operation;
  input.placeholder='Example: '+catalog.get(operation).example;
  if(route==='base64'||route==='hash-generator')get('run').textContent=operation.startsWith('SHA')?'Calculate '+operation:operation;
  if(route==='timestamp-converter')get('run').textContent=operation.startsWith('UTC')?'Show timestamp':'Show date';
  get('prompt').textContent=({'Decode Base64':'Encoded text','Encode Base64':'Plain text','Format JSON':'Your JSON','Minify JSON':'Your JSON','CSV to JSON':'Rows with column names first','Unix time to UTC':'Timestamp in seconds or milliseconds','UTC to Unix seconds':'Date and time with a time zone'})[operation]||(route==='units'?'Value or list of values':'Your text')
 }
 function invalidate(){
  imageBlob=null;meter();if(get('preview'))get('preview').replaceChildren();version++;get('out').hidden=true;notice('');get('run').disabled=false;
  if(canvas)canvas.width=canvas.height=0;else get('result').textContent='';
 }
 function clear(){
  invalidate();if(input)input.value=route==='uuid-generator'?'1':'';
  meter();if(other)other.value='';if(file)file.value='';if(get('expected'))get('expected').value=''
 }
 if(presets[route]?.length>1){
  get('modeLabel').hidden=false;
  for(const name of presets[route])mode.add(new Option(({'Unix time to UTC':'Number → date','UTC to Unix seconds':'Date → number','Minify JSON':'Remove extra spaces'})[name]||name,name));
  mode.onchange=()=>{operation=mode.value;invalidate();hint()}
 }
 let imageBlob=null;
 function meter(){
  if(!get('meter'))return;
  const s=input.value;if(s.length>limit){get('meter').textContent='Please use a smaller sample.';return}const n=words(s).length;
  get('meter').textContent=n+' words · '+[...s].length+' characters · '+(s?lines(s).length:0)+' lines · '+Math.ceil(n/200)+' min read'
 }
 meter();
 function compareLines(a,b){
  checked(a);checked(b);
  const left=lines(a),right=lines(b),m=left.length,n=right.length;
  const norm=s=>get('spaces').checked?s.trim().replace(/\s+/g,' '):s;
  const x=left.map(norm),y=right.map(norm);
  const precise=m*n<=2000000;
  const stride=n+1,dp=precise?new Uint32Array((m+1)*stride):null;
  if(precise)for(let i=m-1;i>=0;i--)for(let j=n-1;j>=0;j--){
   const k=i*stride+j;dp[k]=x[i]===y[j]?1+dp[k+stride+1]:Math.max(dp[k+1],dp[k+stride])
  }
  const changes=[];let i=0,j=0,removed=0,added=0;
  const minus=()=>{removed++;changes.push('− '+(i+1)+'  '+left[i++])};
  const plus=()=>{added++;changes.push('+ '+(j+1)+'  '+right[j++])};
  while(i<m||j<n){
   if(i===m)plus();else if(j===n)minus();
   else if(x[i]===y[j]){i++;j++}
   else if(!precise){minus();plus()}
   else if(dp[(i+1)*stride+j]>=dp[i*stride+j+1])minus();else plus()
  }
  notice(added+' added · '+removed+' removed'+(precise?'':' · Large input compared by line number'));
  return changes.join('\n')||'No differences'
 }
 function cleanLink(s){
  const raw=checked(s.trim());
  const u=new URL(raw);
  requireValue(/^https?:\/\//i.test(raw)&&!u.username&&!u.password&&!/\s/.test(raw),'Paste one complete web address without spaces or login details.');
  const cut=raw.indexOf('#'),base=cut<0?raw:raw.slice(0,cut),hash=cut<0?'':raw.slice(cut);
  const q=base.indexOf('?');let count=0;
  const keep=q<0?[]:base.slice(q+1).split('&').filter(p=>{
   const key=new URLSearchParams(p).keys().next().value||'';
   if(/^(?:utm_.*|fbclid|gclid|msclkid|dclid|mc_cid|mc_eid|ttclid|igshid)$/i.test(key)){count++;return false}return true
  });
  notice(count?count+' tracking tags removed. Review the link before sharing.':'No recognized tracking tags found.');
  return count?base.slice(0,q)+(keep.length?'?'+keep.join('&'):'')+hash:raw
 }
 function preview(data){
  requireValue(Array.isArray(data)&&data.length&&data.every(r=>r&&typeof r==='object'&&!Array.isArray(r)),'Use a header and at least one row, or a JSON array of objects.');
  const keys=[...new Set(data.flatMap(Object.keys))];
  const table=document.createElement('table');get('preview').replaceChildren(table);
  const cols=keys.slice(0,8);
  function row(values,tag){
   const tr=document.createElement('tr');table.append(tr);
   values.forEach(v=>{const cell=document.createElement(tag);cell.textContent=String(v??'').slice(0,150);tr.append(cell)})
  }
  row(cols,'th');data.slice(0,5).forEach(r=>row(cols.map(k=>Object.hasOwn(r,k)?r[k]:''),'td'));
  notice(data.length+' rows · '+keys.length+' columns · Preview shows up to 5 rows × 8 columns. Full text below.')
 }
 if(get('reuse'))get('reuse').onclick=()=>{input.value=get('result').textContent;invalidate();input.focus()};
 if(get('now'))get('now').onclick=()=>{input.value=operation.startsWith('UTC')?new Date().toISOString():String(Date.now());run()};
 if(get('swap'))get('swap').onclick=()=>{
  const val=get('result').textContent,group=presets[route];
  mode.value=group[group.indexOf(operation)^1];mode.onchange();
  if(val){input.value=val;run()}else input.focus()
 };
 for(const [id,target] of [['import',input],['import2',other]])if(get(id))get(id).onchange=async e=>{
  const f=e.target.files[0];e.target.value='';if(!f)return;
  if(target.value&&!confirm('Replace this text with the file?'))return;
  invalidate();const ticket=version;
  try{
   requireValue(f.size<=limit,'Choose a text file up to 256 KiB.');
   const data=new TextDecoder('utf-8',{fatal:true}).decode(await f.arrayBuffer());
   if(ticket!==version)return;
   requireValue(!data.includes('\0'),'Choose a UTF-8 text file.');
   target.value=data;meter();notice('Text loaded. Review it before running.')
  }catch(err){if(ticket===version)notice(err.message)}
 };
 if(canvas){
  get('compression').oninput=()=>{invalidate();get('percent').textContent=get('compression').value+'%'};
  get('format').onchange=()=>{get('qualityLine').hidden=get('format').value==='png'}
 }
 document.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key==='Enter'){e.preventDefault();run()}});
 hint();
 document.querySelectorAll('input,textarea,select').forEach(x=>x.oninput??=invalidate);
 get('clear').onclick=clear;
 function arm(){clearTimeout(timer);timer=setTimeout(clear,900000)}
 for(const event of ['input','pointerdown','keydown','wheel'])window.addEventListener(event,arm,{passive:true});
 arm();window.addEventListener('pagehide',clear);
 async function run(){
  invalidate();const id=version;get('run').disabled=true;
  try{
   let result='';
   if(file){
    const f=file.files[0];requireValue(f,'Choose a file first.');
    if(canvas){
     requireValue(f.size<=12582912&&['image/png','image/jpeg','image/webp'].includes(f.type),'Choose a JPG, PNG or WebP up to 12 MiB.');
     const pic=await createImageBitmap(f);
     try{
      if(version!==id)return;
      requireValue(pic.width*pic.height<=30000000,'Choose a smaller photo, up to 30 megapixels.');
      const k=Math.min(1,+get('edge').value/Math.max(pic.width,pic.height));
      canvas.width=Math.max(1,Math.round(pic.width*k));canvas.height=Math.max(1,Math.round(pic.height*k));
      const ctx=canvas.getContext('2d');if(get('format').value==='jpeg'){ctx.fillStyle='white';ctx.fillRect(0,0,canvas.width,canvas.height)}
      ctx.imageSmoothingQuality='high';ctx.drawImage(pic,0,0,canvas.width,canvas.height);
      const type='image/'+get('format').value;
      const blob=await new Promise(resolve=>canvas.toBlob(resolve,type,+get('compression').value/100));
      if(id!==version)return;
      requireValue(blob?.type===type,'Try another image format.');
      imageBlob=blob;
      const kb=n=>(n/1024).toFixed(1)+' KiB';
      notice(pic.width+' × '+pic.height+' → '+canvas.width+' × '+canvas.height+' pixels · '+kb(f.size)+' → '+kb(blob.size)+' · '+Math.abs(Math.round(100*(1-blob.size/f.size)))+'% '+(blob.size>f.size?'larger':'smaller'));
     }finally{pic.close()}
    }else{
     requireValue(f.size<=67108864,'Choose a file up to 64 MiB.');
     const expected=get('expected').value.trim().toLowerCase(),alg=get('algorithm').value;
     result=asHex(new Uint8Array(await crypto.subtle.digest(alg,await f.arrayBuffer())));
     if(version!==id)return;
     notice(!expected?'Compare this code with the publisher’s checksum.':expected.length!==result.length||!/^[a-f0-9]+$/.test(expected)?'Enter '+result.length+' hexadecimal characters for '+alg+'.':expected===result?'Match. The codes are identical.':'Mismatch. Check the source, file and hash type.')
    }
   }else{
    requireValue(input.value.length,'Enter a value first or use the example.');
    if(other){requireValue(other.value.length,'Paste the revised text too.');result=compareLines(input.value,other.value)}
    else if(route==='clean-link')result=cleanLink(input.value);
    else{
     if(route==='json-formatter')try{JSON.parse(checked(input.value))}catch(err){
      const pos=err.message.match(/position (\d+)/);
      if(pos){const prefix=input.value.slice(0,+pos[1]).split('\n');input.focus();input.setSelectionRange(+pos[1],+pos[1]+1);throw Error('Check JSON at line '+prefix.length+', column '+(prefix.at(-1).length+1)+'. Look for a missing quote or extra comma.')}
      throw Error('Check the JSON for missing quotes, commas or closing brackets.')
     }
     result=await compose(input.value,[operation]);
     if(id!==version)return;
     if(route==='csv-to-json')preview(JSON.parse(operation.endsWith('JSON')?result:input.value));
     if(route==='timestamp-converter'){
      const t=operation.startsWith('UTC')?new Date(+result*1000):new Date(result);
      notice('Local time · '+t.toLocaleString()+' · '+Intl.DateTimeFormat().resolvedOptions().timeZone)
     }
     if(route==='json-formatter')notice('Valid JSON · '+sizeOf(input.value)+' → '+sizeOf(result)+' bytes')
    }
   }
   if(version!==id)return;
   if(!canvas){get('result').textContent=result;
    if(other&&result.length<50000){
     get('result').replaceChildren();
     for(const line of result.split('\n')){
      const node=document.createElement('span');node.textContent=line+'\n';node.className=line.startsWith('+')?'plus':line.startsWith('−')?'minus':'';get('result').append(node)
     }
    }
    get('copy').disabled=!result;if(!result)notice('The result is empty. Try a different input.')}
   get('out').hidden=false;get('notice').scrollIntoView({block:'nearest'});
  }catch(e){if(version===id)notice(e.message.replace(/^Step 1 · .*? — /,''))}
  finally{if(version===id)get('run').disabled=false}
 }
 get('run').onclick=run;
 if(get('demo'))get('demo').onclick=()=>{
  if((input.value||other?.value)&&!confirm('Replace your text with an example?'))return;
  input.value=other?'Bring apples\nMeet at 3':'';
  if(other)other.value='Bring apples\nMeet at 4';else input.value=route==='clean-link'?'https://example.org/books?id=7&utm_source=newsletter#reviews':route==='writing'?'  morning  \nafternoon\nafternoon':catalog.get(operation).example;
  run()
 };
 if(get('copy'))get('copy').onclick=async()=>{
  try{await navigator.clipboard.writeText(get('result').textContent);notice('Result copied to your clipboard.')}catch{notice('Select the result text and copy it manually.')}
 };
 if(canvas)get('download').onclick=()=>{
  if(!imageBlob)return;
  const link=document.createElement('a');link.href=URL.createObjectURL(imageBlob);link.download='lens.'+get('format').value;link.click();setTimeout(()=>URL.revokeObjectURL(link.href),10000)
 };
 if(route==='tool'&&steps.has(operation))get('demo').click()
}
