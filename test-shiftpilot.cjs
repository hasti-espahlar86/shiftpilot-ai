const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const html=fs.readFileSync(__dirname+'/shiftpilot-demo.html','utf8');
const engine=html.match(/<script id="shift-engine">([\s\S]*?)<\/script>/)[1];
const E=vm.runInNewContext(engine+'\nShiftPilot');
const rules={rest:11,consecutive:3,effort:100};
const ppl=(n,days,max=4)=>Array.from({length:n},(_,i)=>({id:i+1,name:'P'+i,role:i<4?'lead':'staff',max,available:Array(days).fill(true),shifts:[0,1,2]}));
const demand=(days,counts=[2,2,1],leads=[1,1,0])=>Array.from({length:days},()=>counts.map((count,i)=>({count,lead:leads[i]})));
let test=0;function check(name,fn){fn();console.log('PASS',name);test++}
check('35 slots, full coverage, no hard violation',()=>{const p=ppl(12,7);p.forEach((v,i)=>v.available[(i+2)%7]=false);const r=E.optimize(p,demand(7),rules);assert.equal(r.metrics.filled,35);assert.equal(r.metrics.issues.length,0);assert(r.metrics.fairness>=80)});
check('infeasible capacity leaves open slots, not illegal assignments',()=>{const r=E.optimize(ppl(1,3,1),demand(3),rules);assert.equal(r.metrics.filled,1);assert.equal(r.metrics.missing,14);assert.equal(r.metrics.issues.length,0)});
check('skills are hard constraints',()=>{const p=ppl(4,3);p.forEach(v=>v.role='staff');const r=E.optimize(p,demand(3,[1,0,0],[1,0,0]),rules);assert.equal(r.metrics.filled,0);assert.equal(r.metrics.issues.length,0)});
check('unavailable staff not assigned',()=>{const p=ppl(2,3);p.forEach(v=>v.available=[false,false,false]);const r=E.optimize(p,demand(3),rules);assert.equal(r.metrics.filled,0)});
check('night to morning and same-day assignments rejected',()=>{let slots=E.slotsFor(demand(3,[1,1,1],[0,0,0])),a=slots.map(()=>null),p=ppl(1,3,3)[0];a[2]=p.id;assert(E.causes(p,slots[3],3,slots,a,rules).includes('استراحت ناکافی یا هم‌پوشانی'));assert(E.causes(p,slots[1],1,slots,a,rules).includes('بیش از یک شیفت در روز'))});
check('consecutive work limit',()=>{const r=E.optimize(ppl(1,3,3),demand(3,[1,0,0],[0,0,0]),{...rules,consecutive:2});assert.equal(r.metrics.filled,2);assert.equal(r.metrics.issues.length,0)});
check('shift restrictions and replacement candidates',()=>{const p=ppl(2,3);p[0].shifts=[0];p[1].shifts=[1,2];let slots=E.slotsFor(demand(3,[1,1,0],[0,0,0])),a=slots.map(()=>null);assert.equal(E.candidates(0,slots,a,p,rules).length,1);assert.equal(E.candidates(0,slots,a,p,rules)[0].id,1);assert.equal(E.candidates(1,slots,a,p,rules)[0].id,2);assert.equal(E.candidates(0,slots,a,p,rules,1).length,0)});
check('empty demand and empty roster handled',()=>{let r=E.optimize([],demand(3,[0,0,0],[0,0,0]),rules);assert.equal(r.metrics.cover,100);assert.equal(r.metrics.missing,0);r=E.optimize([],demand(3),rules);assert.equal(r.metrics.missing,15)});
check('large horizon, 336 slots, bounded time and legal assignments',()=>{const p=ppl(40,14,11);p.forEach((v,i)=>v.role=i<10?'lead':'staff');const start=Date.now();const r=E.optimize(p,demand(14,[8,8,8],[2,2,1]),{...rules,consecutive:5,effort:120});assert.equal(r.metrics.filled,336);assert.equal(r.metrics.issues.length,0);assert(Date.now()-start<10000);console.log('  stress: '+r.metrics.filled+'/336 covered in '+r.ms+'ms ('+r.tries+' search rounds)')});
console.log(test+' tests passed.');
