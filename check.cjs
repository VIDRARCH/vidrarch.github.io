const test=require('node:assert/strict');
const logic=require('node:fs').readFileSync('lens/workspace/index.html','utf8').split('<script>')[1].split('const pristine=')[0];
const {steps,analyze,compose,validPlan,readRows,project,detect,summarize}=new Function(logic+';return {steps,analyze,compose,validPlan,readRows,project,detect,summarize}')();
(async()=>{
 const inputs=['YWJj','🌊','a%20b','X Y','{"a":1}','{"a":1}','example@example.test','https://example.test/','café',' c ','x\nx','b\na','abc','616263','1700000000','abc','abc','abc'];
 const expected=['abc','8J+Mig==','a b','X%20Y','{\n  "a": 1\n}','{"a":1}','[EMAIL-1]','hxxps://example[.]test/','café','c','x','a\nb','616263','abc','2023-11-14T22:13:20.000Z'];
 test.equal(steps.size,166);
 for(const [i,name] of [...steps.keys()].slice(0,18).entries()){
   const out=await compose(inputs[i],[name]);
   test.equal(out,expected[i]??require('node:crypto').createHash(name.replace('-','')).update('abc').digest('hex'));
 }
 const [redacted,counts]=await analyze('Mask','sam@example.test sam@example.test');
 test.equal(redacted,'[EMAIL-1] [EMAIL-1]');test.equal(counts['Unique values'],1);
 test.deepEqual((await analyze('Compare','{"a":1,"b":false}','{"a":2,"c":null}'))[1],{Added:1,Changed:1,Removed:1});
 test.equal((await analyze('Timeline','{"time":"bad"}'))[1]['Unknown time'],1);
 test.equal(validPlan(['remote']),false);
 await testReject(compose('xyz',['Decode Base64']));
 await testReject(compose('a'.repeat(262145),['Trim each line']));
 console.log('All transformation and task checks passed');
 async function testReject(p){await test.rejects(p)}
})().catch(e=>{console.error(e);process.exitCode=1});
const objects=readRows('user,time,result\r\n"a,b",1700000000,success\r\n"a,b",1700000000,success\r\nlee,invalid,failed');
test.deepEqual(summarize(project(objects.records,detect(objects.keys))),{actors:2,duplicates:1,unknown:1,failures:1});
test.throws(()=>readRows('x,x\n1,2'));
test.throws(()=>readRows('x,y\n1'));
test.throws(()=>readRows('{"x":2}\n{bad}'));
const checks=[['a,b\n1,2','"a": "1"'],['x\ty\n3\t4','"y": "4"'],['{"x":1}\n{"x":2}','"x": 2'],['[1,2]','1\n2'],['{"status":{"errorCode":0}}','status.errorCode'],['{"time":"2026-01-01T00:00:00Z"}','2026-01-01T00:00:00.000Z'],['116444736000000000','1970-01-01T00:00:00.000Z'],['2023-11-14T22:13:20Z','1700000000'],['?abc=one+two','one two'],['a\na','2'],['a\n\nb','a\nb'],['a@b.test','a@b.test'],['999.3.2.1 192.0.2.1','192.0.2.1'],['a'.repeat(64),'a'.repeat(64)],['"hello"','hello'],['test','"test"']];
[...steps.values()].slice(18,34).forEach((fn,i)=>test.ok(fn(checks[i][0]).includes(checks[i][1]),String(i)));
test.equal(steps.get('Decimal to Hexadecimal')('255'),'ff');
test.equal(steps.get('Celsius to Fahrenheit')('0'),'32');
test.equal(steps.get('URL slug')('Café au lait'),'cafe-au-lait');
test.equal(steps.get('Median')('1 8 6 4'),'5');
test.equal(steps.get('Decimal bytes to UTF-8')('72 105'),'Hi');
test.throws(()=>steps.get('Binary to Decimal')('201'));

const autoPreview=new Function(logic+';return automatic')();
for(const [source,expected] of [
 ['SGVsbG8=','Hello'],['48656c6c6f','Hello'],['%7B%22v%22%3A1%7D','"v": 1'],
 ['eyJhIjoxfQ==','"a": 1'],['1700000000','2023-11-14'],[' A\nB\nA','A\nB'],
 ['a,b\n1,2','"b": "2"'],['a\tb\n1\t2','"a": "1"'],['{"a":1}\n{"a":2}','"a": 2'],
 ['eyJhbGciOiJub25lIn0.eyJhIjoxfQ.','"claims"'],['hello there','2 words']
]){
 const found=autoPreview(source);
 test.ok(found.output.includes(expected),source);
 test.ok(found.actions.every(name=>steps.has(name)));
}
test.equal(autoPreview('A'.repeat(32769)).output,'');
test.equal(autoPreview('-----BEGIN '+'PRIVATE KEY-----').output,'');
test.equal(autoPreview(btoa('-----BEGIN '+'PRIVATE KEY-----')).output,'');
test.equal(autoPreview('https://example.test/?x=1&x=2').related.length,1);
test.equal(autoPreview('{"bad":').title,'Check JSON syntax');
