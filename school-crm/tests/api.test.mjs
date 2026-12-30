import assert from 'node:assert/strict';
import {database} from './sqlite-d1.mjs';
import app from '../worker/index.js';
const db=database(),env={DB:db},origin='https://example.test';
const admin={id:'user1',email:'owner@example.test'},staff={id:'user2',email:'staff@example.test'},parentA={id:'user3',email:'a@example.test'},parentB={id:'user4',email:'b@example.test'},unknown={id:'unknown',email:'no@example.test'};
let count=0;
async function req(path,user=null,body,customOrigin=origin){
 const headers={};
 if(user){headers['oai-authenticated-user-id']=user.id;headers['oai-authenticated-user-email']=user.email;}
 if(body!==undefined){headers['content-type']='application/json';headers.origin=customOrigin}
 const res=await app.fetch(new Request(origin+path,{method:body===undefined?'GET':'POST',headers,...(body===undefined?{}:{body:JSON.stringify(body)})}),env);
 return {status:res.status,data:await res.json()};
}
async function check(label,promise,status,inspect=()=>{}){
 const r=await promise;assert.equal(r.status,status,label+': '+JSON.stringify(r.data));inspect(r.data);console.log('PASS '+label);count++;return r.data
}
await check('unauthenticated data blocked',req('/api/dashboard'),401);
await check('private owner initializes admin',req('/api/dashboard',admin),200,x=>assert.equal(x.user.role,'admin'));
await check('unknown user is denied',req('/api/dashboard',unknown),403);
await check('cross-origin mutation denied',req('/api/families',admin,{name:'bad'},'https://attacker.test'),403);
await check('fictional seed loads',req('/api/seed',admin,{}),200);
await check('seed is idempotent',req('/api/seed',admin,{}),200);
await check('administrator can see separate demo families',req('/api/dashboard',admin),200,x=>{assert.equal(x.families.length,3);assert.equal(x.students.length,4)});
await check('sample parent preview scoped to one family and omits private notes',req('/api/dashboard?preview=demo-f1',admin),200,x=>{assert.equal(x.students.length,2);assert.ok(x.students.every(s=>s.family_id==='demo-f1'));assert.equal(x.invites.length,0);assert.ok(x.requests.every(q=>!('internal_note' in q)))});
const f=await check('staff-facing create real family record',req('/api/families',admin,{name:'Test family'}),201);
await check('admin cannot preview a non-demo family',req('/api/dashboard?preview='+f.id,admin),403);
await check('invite parent A',req('/api/invite',admin,{email:parentA.email,role:'parent',family_id:'demo-f1'}),200);
await check('invite parent B',req('/api/invite',admin,{email:parentB.email,role:'parent',family_id:'demo-f2'}),200);
await check('invite staff',req('/api/invite',admin,{email:staff.email,role:'staff'}),200);
await check('parent A signs in and reads only linked family',req('/api/dashboard',parentA),200,x=>{assert.equal(x.user.role,'parent');assert.deepEqual(x.families.map(f=>f.id),['demo-f1']);assert.ok(x.students.every(s=>s.family_id==='demo-f1'));assert.ok(x.requests.every(r=>!('internal_note' in r)))});
await check('parent B has different students and requests',req('/api/dashboard',parentB),200,x=>{assert.deepEqual(x.families.map(f=>f.id),['demo-f2']);assert.equal(x.students.length,1);assert.equal(x.requests.length,0)});
await check('parent cannot preview another family',req('/api/dashboard?preview=demo-f2',parentA),403);
await check('invited staff signs in',req('/api/dashboard',staff),200,x=>assert.equal(x.user.role,'staff'));
await check('staff cannot create account invites',req('/api/invite',staff,{email:'new@example.test',role:'staff'}),403);
await check('staff cannot access admin audit log',req('/api/audit',staff),403);
await check('parent cannot write marks',req('/api/marks',parentA,{student_id:'demo-s1',subject:'Maths',assessment:'Final',scored:95,total:100,date:'2026-12-28'}),403);
await check('staff publishes marks',req('/api/marks',staff,{student_id:'demo-s1',subject:'Maths',assessment:'Final',scored:95,total:100,date:'2026-12-28'}),200);
await check('parent A sees updated marks',req('/api/dashboard',parentA),200,x=>assert.ok(x.marks.some(m=>m.assessment==='Final'&&m.scored===95)));
await check('parent B cannot see A marks',req('/api/dashboard',parentB),200,x=>assert.ok(!x.marks.some(m=>m.student_id==='demo-s1')));
await check('reject impossible score',req('/api/marks',staff,{student_id:'demo-s1',subject:'Maths',assessment:'Final',scored:105,total:100,date:'2026-12-28'}),400);
await check('reject malformed date',req('/api/attendance',staff,{student_id:'demo-s1',status:'Absent',date:'2026-02-30'}),400);
await check('staff publishes attendance',req('/api/attendance',staff,{student_id:'demo-s1',status:'Absent',date:'2026-12-28'}),200);
await check('staff corrects attendance without duplicate',req('/api/attendance',staff,{student_id:'demo-s1',status:'Present',date:'2026-12-28'}),200);
await check('parent sees corrected attendance',req('/api/dashboard',parentA),200,x=>{const a=x.attendance.filter(a=>a.student_id==='demo-s1'&&a.date==='2026-12-28');assert.equal(a.length,1);assert.equal(a[0].status,'Present')});
await check('parent cannot submit request for another family child',req('/api/requests',parentA,{student_id:'demo-s3',topic:'Transport',message:'Attempt'}),403);
const created=await check('parent submits request for own child',req('/api/requests',parentA,{student_id:'demo-s1',topic:'Transport',message:'Bus stop confirmation'}),201);
await check('staff responds with parent reply and private note',req('/api/requests/update',staff,{id:created.id,status:'Resolved',staff_reply:'Confirmed',internal_note:'Private staff discussion'}),200);
await check('parent sees resolved public response without private note',req('/api/dashboard',parentA),200,x=>{const q=x.requests.find(r=>r.id===created.id);assert.equal(q.status,'Resolved');assert.equal(q.staff_reply,'Confirmed');assert.equal(q.internal_note,undefined)});
await check('other parent cannot see the new request',req('/api/dashboard',parentB),200,x=>assert.ok(!x.requests.some(q=>q.id===created.id)));
await check('parent cannot modify request status',req('/api/requests/update',parentA,{id:created.id,status:'Open'}),403);
await check('admin audit records write operations',req('/api/audit',admin),200,x=>assert.ok(x.events.some(e=>e.action==='publish_marks')));
console.log(count+' API cases passed');
