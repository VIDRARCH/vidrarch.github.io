const test=require('node:assert/strict');
const logic=require('node:fs').readFileSync('data-lens.html','utf8').split('<script>')[1].split('const pristine=')[0];
const {steps,analyze,compose,validPlan}=new Function(logic+';return {steps,analyze,compose,validPlan}')();
(async()=>{
 const inputs=['YWJj','🌊','a%20b','X Y','{"a":1}','{"a":1}','example@example.test','https://example.test/','café',' c ','x\nx','b\na','abc','616263','1700000000','abc','abc','abc'];
 const expected=['abc','8J+Mig==','a b','X%20Y','{\n  "a": 1\n}','{"a":1}','[EMAIL-1]','hxxps://example[.]test/','café','c','x','a\nb','616263','abc','2023-11-14T22:13:20.000Z'];
 test.equal(steps.size,inputs.length);
 for(const [i,name] of [...steps.keys()].entries()){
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
