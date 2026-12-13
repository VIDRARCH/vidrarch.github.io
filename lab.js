'use strict';
const labs = [
 ['security-automation','Windows controls','Check a firewall profile without changing the machine.','Private firewall',['Disabled','Enabled','Unavailable'],x=>[ ['Review','Clear','Unknown'][x],['Confirm effective policy and approved exceptions.','The private profile reports enabled.','Collect the effective state before deciding.'][x]]],
 ['detection-engineering','Sign-in detection','Compare three event sequences across a fixed five-minute boundary.','Failures at seconds',['10, 20, 299','298, 299, 300','20, 30'],x=>{
   const counts = {};
   for (const t of labs[1][4][x].split(',').map(Number)) {
     const bucket=Math.floor(t/300);
     counts[bucket]=(counts[bucket]||0)+1;
   }
   const peak=Math.max(...Object.values(counts));
   return [peak>=3?'Review':'Clear','Largest bucket contains '+peak+' failures. The rule triggers at three.'];
 }],
 ['identity-security','Identity lifecycle','Review an enabled privileged account with verified MFA coverage.','Days idle',['90','89','Unknown'],x=>x===2?['Unknown','Check sign-in retention.']:Number(labs[2][4][x])>=90?['Review','Confirm ongoing access with the owner.']:['Clear','Below the 90-day review threshold.']],
 ['network-defense','Flow reconciliation','Compare the client to app flow on TCP 443 with a proposed allowlist.','Flow evidence',['Observed only','Approved only','Both'],x=>[['Review','Unknown','Clear'][x],['Verify business need.','Check coverage and the capture interval.','The observed flow is approved.'][x]]],
 ['pki-engineering','Certificate renewal','Plan renewals using an illustrative 30-day window.','Days remaining',['30','31','0','-1'],x=>{
    const days=Number(labs[4][4][x]);
    return [days<=30?'Review':'Clear',days<0?'Expired. Verify replacement.':days<=30?'Arrange renewal and check deployment.':'Outside the renewal window.'];
 }],
 ['security-architecture','Architecture decisions','Check transport evidence for a documented cross-boundary flow.','Encryption',['Missing','Confirmed','Unverified'],x=>[['Review','Clear','Unknown'][x],['Document the transport control.','Evidence recorded. Validate independently.','Confirm how the boundary is protected.'][x]]]
];
const el=id=>document.getElementById(id);
const base='https://github.com/VIDRARCH/';
const project=el('project'), observation=el('observation');
function decide(){
 const lab=labs[project.selectedIndex];
 const [state,reason]=lab[5](observation.selectedIndex);
 const out=el('result');
 out.dataset.state=state;
 out.replaceChildren();
 const p=document.createElement('p'), strong=document.createElement('strong');
 strong.textContent=state;
 p.append(strong,' — '+reason);
 out.append(p);
}
function choose(i){
 project.selectedIndex=i;
 const [slug,name,,field,options]=labs[i];
 el('heading').textContent=name+' / '+field;
 observation.replaceChildren(...options.map(x=>new Option(x,x)));
 el('source').href=base+slug+'/blob/main/review.py';
 decide();
}
labs.forEach(([slug,name,summary],i)=>{
 project.add(new Option(name,slug));
 const card=document.createElement('article');
 card.innerHTML='<small>LAB 0'+(i+1)+'</small><h3>'+name+'</h3><p>'+summary+'</p><div class="row"><button>Try case</button><a href="'+base+slug+'">Repository ↗</a></div>';
 card.querySelector('button').onclick=()=>{choose(i);el('demo').scrollIntoView();observation.focus({preventScroll:true});};
 el('cards').append(card);
});
project.onchange=()=>choose(project.selectedIndex);
observation.onchange=decide;
choose(0);
