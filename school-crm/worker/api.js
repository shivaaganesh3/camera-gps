const now=()=>new Date().toISOString();
const uuid=()=>crypto.randomUUID();
const err=(status,message)=>{const e=new Error(message);e.status=status;throw e};
const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{"content-type":"application/json; charset=utf-8","cache-control":"no-store","x-content-type-options":"nosniff"}});
const all=async(db,sql,...args)=>(await db.prepare(sql).bind(...args).all()).results||[];
const one=async(db,sql,...args)=>db.prepare(sql).bind(...args).first();
const stmt=(db,sql,...args)=>db.prepare(sql).bind(...args);
const run=async(db,sql,...args)=>stmt(db,sql,...args).run();
const audit=(db,u,action,entity)=>stmt(db,"INSERT INTO audit_log VALUES(?,?,?,?,?)",uuid(),u.id,action,entity,now());
const email=s=>typeof s==="string"&&s.length<=254&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s)?s.toLowerCase():err(400,"Enter a valid email");
const field=(s,label,max=100)=>typeof s==="string"&&s.trim()&&s.trim().length<=max?s.trim():err(400,label+" is required (max "+max+" characters)");
const date=s=>{if(typeof s!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(s)||!Number.isFinite(Date.parse(s+"T00:00:00Z"))||new Date(s+"T00:00:00Z").toISOString().slice(0,10)!==s)err(400,"Enter a valid date");return s};
const role=(u,...allowed)=>{if(!allowed.includes(u.role))err(403,"You do not have permission for this action")};
const checkOrigin=(r)=>{if(r.headers.get("origin")!==new URL(r.url).origin)err(403,"Request origin denied")};
const body=async r=>{if(!r.headers.get("content-type")?.startsWith("application/json"))err(415,"JSON required");const t=await r.text();if(t.length>16000)err(413,"Request too large");try{return JSON.parse(t)}catch{err(400,"Invalid JSON")}};
async function identity(req,db){
  const id=req.headers.get("oai-authenticated-user-id");const raw=req.headers.get("oai-authenticated-user-email");
  if(!id||!raw)err(401,"Sign in to the school CRM");
  if(id.length>200)err(401,"Invalid identity");
  const em=email(raw);
  let u=await one(db,"SELECT id,email,role,family_id FROM users WHERE id=?",id);
  if(u)return u;
  // First initialization is allowed only if Site access is owner-private.
  // Never share the hosted Site until the owner has signed in and become admin.
  await run(db,"INSERT OR IGNORE INTO users SELECT ?,?,'admin',NULL,? WHERE NOT EXISTS(SELECT 1 FROM users)",id,em,now());
  u=await one(db,"SELECT id,email,role,family_id FROM users WHERE id=?",id);
  if(u)return u;
  const invite=await one(db,"SELECT email,role,family_id FROM invites WHERE email=? AND accepted_at IS NULL",em);
  if(!invite)err(403,"Ask your school administrator to invite your signed-in account");
  // Claim the invitation once. A transactional batch keeps claim and binding together.
  await db.batch([
    stmt(db,"INSERT OR IGNORE INTO users SELECT ?,email,role,family_id,? FROM invites WHERE email=? AND accepted_at IS NULL",id,now(),em),
    stmt(db,"UPDATE invites SET accepted_at=? WHERE email=? AND accepted_at IS NULL AND EXISTS(SELECT 1 FROM users WHERE id=? AND email=?)",now(),em,id)
  ]);
  u=await one(db,"SELECT id,email,role,family_id FROM users WHERE id=?",id);
  if(!u)err(403,"Invitation is unavailable");
  return u;
}
async function getSchool(db,u,preview){
  const parent=u.role==="parent"||!!preview;
  const f=preview||u.family_id;
  if(parent&&!f)err(403,"No family assigned");
  if(preview){role(u,"admin");if(!await one(db,"SELECT id FROM families WHERE id=? AND demo=1",preview))err(403,"Only fictional demo families can be previewed")}
  let families,students,attendance,marks,requests;
  if(parent){
    families=await all(db,"SELECT id,name,demo FROM families WHERE id=?",f);
    students=await all(db,"SELECT id,family_id,name,grade FROM students WHERE family_id=? ORDER BY name",f);
    attendance=await all(db,"SELECT a.student_id,a.date,a.status FROM attendance a JOIN students s ON s.id=a.student_id WHERE s.family_id=? ORDER BY a.date DESC LIMIT 500",f);
    marks=await all(db,"SELECT m.id,m.student_id,m.subject,m.assessment,m.scored,m.total,m.date FROM marks m JOIN students s ON s.id=m.student_id WHERE s.family_id=? ORDER BY m.date DESC LIMIT 500",f);
    requests=await all(db,"SELECT id,family_id,student_id,topic,message,status,staff_reply,created_at,updated_at FROM requests WHERE family_id=? ORDER BY created_at DESC LIMIT 100",f);
  }else{
    families=await all(db,"SELECT id,name,demo FROM families ORDER BY name LIMIT 500");
    students=await all(db,"SELECT id,family_id,name,grade FROM students ORDER BY name LIMIT 1000");
    attendance=await all(db,"SELECT student_id,date,status FROM attendance ORDER BY date DESC LIMIT 5000");
    marks=await all(db,"SELECT id,student_id,subject,assessment,scored,total,date FROM marks ORDER BY date DESC LIMIT 5000");
    requests=await all(db,"SELECT * FROM requests ORDER BY created_at DESC LIMIT 500");
  }
  const invites=u.role==="admin"&&!preview?await all(db,"SELECT email,role,family_id,created_at,accepted_at FROM invites ORDER BY created_at DESC LIMIT 100"):[];
  return {user:{role:preview?"parent":u.role,email:preview?"Demo parent":u.email,id:preview?"demo":u.id},preview:!!preview,families,students,attendance,marks,requests,invites};
}
async function seed(db,u){
 role(u,"admin");const d=now(),today=d.slice(0,10),yesterday=new Date(Date.now()-86400000).toISOString().slice(0,10);
 const q=[
 stmt(db,"INSERT OR IGNORE INTO families VALUES('demo-f1','Anand family',1)"),stmt(db,"INSERT OR IGNORE INTO families VALUES('demo-f2','Priya family',1)"),stmt(db,"INSERT OR IGNORE INTO families VALUES('demo-f3','Kumar family',1)"),
 stmt(db,"INSERT OR IGNORE INTO students VALUES('demo-s1','demo-f1','Aarav Anand','Grade 6',?)",d),
 stmt(db,"INSERT OR IGNORE INTO students VALUES('demo-s2','demo-f1','Meera Anand','Grade 3',?)",d),
 stmt(db,"INSERT OR IGNORE INTO students VALUES('demo-s3','demo-f2','Diya Priya','Grade 7',?)",d),
 stmt(db,"INSERT OR IGNORE INTO students VALUES('demo-s4','demo-f3','Rohan Kumar','Grade 6',?)",d),
 stmt(db,"INSERT OR IGNORE INTO attendance VALUES('demo-s1',?,'Present',?)",today,d),
 stmt(db,"INSERT OR IGNORE INTO attendance VALUES('demo-s2',?,'Present',?)",today,d),
 stmt(db,"INSERT OR IGNORE INTO attendance VALUES('demo-s3',?,'Absent',?)",today,d),
 stmt(db,"INSERT OR IGNORE INTO attendance VALUES('demo-s4',?,'Late',?)",today,d),
 stmt(db,"INSERT OR IGNORE INTO attendance VALUES('demo-s1',?,'Present',?)",yesterday,d),
 stmt(db,"INSERT OR IGNORE INTO marks VALUES('demo-m1','demo-s1','Maths','Unit 1',82,100,?,?)",today,d),
 stmt(db,"INSERT OR IGNORE INTO marks VALUES('demo-m2','demo-s1','English','Unit 1',91,100,?,?)",today,d),
 stmt(db,"INSERT OR IGNORE INTO marks VALUES('demo-m3','demo-s2','Science','Quiz',18,20,?,?)",today,d),
 stmt(db,"INSERT OR IGNORE INTO requests VALUES('demo-r1','demo-f1','demo-s1','Transport','Could we confirm the bus stop?','Open','','Demo staff note',?,?)",d,d),
 audit(db,u,"seed_demo","demo records")
 ]; await db.batch(q);return json({ok:true});
}
async function api(req,env){
 if(!env.DB)err(503,"Database is not configured");
 const db=env.DB,url=new URL(req.url),path=url.pathname,u=await identity(req,db);
 if(req.method==="GET"&&path==="/api/dashboard")return json(await getSchool(db,u,url.searchParams.get("preview")));
 if(req.method==="GET"&&path==="/api/audit"){role(u,"admin");return json({events:await all(db,"SELECT action,entity,created_at FROM audit_log ORDER BY created_at DESC LIMIT 100")})}
 if(req.method!=="POST")err(404,"Endpoint not found");
 checkOrigin(req);const b=await body(req);
 if(path==="/api/seed")return seed(db,u);
 if(path==="/api/families"){
   role(u,"admin","staff");const id=uuid(),n=field(b.name,"Family name");await db.batch([stmt(db,"INSERT INTO families VALUES(?,?,0)",id,n),audit(db,u,"create_family",id)]);return json({ok:true,id},201);
 }
 if(path==="/api/students"){
   role(u,"admin","staff");const id=uuid(),f=field(b.family_id,"Family"),n=field(b.name,"Student name"),g=field(b.grade,"Grade",40);
   if(!await one(db,"SELECT id FROM families WHERE id=?",f))err(404,"Family not found");
   await db.batch([stmt(db,"INSERT INTO students VALUES(?,?,?,?,?)",id,f,n,g,now()),audit(db,u,"create_student",id)]);return json({ok:true,id},201);
 }
 if(path==="/api/attendance"){
   role(u,"admin","staff");const s=field(b.student_id,"Student"),d=date(b.date),status=field(b.status,"Status");
   if(!["Present","Absent","Late","Excused"].includes(status))err(400,"Invalid attendance status");
   if(!await one(db,"SELECT id FROM students WHERE id=?",s))err(404,"Student not found");
   await db.batch([stmt(db,"INSERT INTO attendance VALUES(?,?,?,?) ON CONFLICT(student_id,date) DO UPDATE SET status=excluded.status,updated_at=excluded.updated_at",s,d,status,now()),audit(db,u,"publish_attendance",s)]);return json({ok:true});
 }
 if(path==="/api/marks"){
   role(u,"admin","staff");const s=field(b.student_id,"Student"),subject=field(b.subject,"Subject",60),assessment=field(b.assessment,"Assessment",80),d=date(b.date);
   const scored=b.scored,total=b.total;if(typeof scored!=="number"||typeof total!=="number"||!Number.isFinite(scored)||!Number.isFinite(total)||total<=0||total>1000||scored<0||scored>total)err(400,"Score must be between zero and the total");
   if(!await one(db,"SELECT id FROM students WHERE id=?",s))err(404,"Student not found");
   await db.batch([stmt(db,"INSERT INTO marks VALUES(?,?,?,?,?,?,?,?) ON CONFLICT(student_id,subject,assessment,date) DO UPDATE SET scored=excluded.scored,total=excluded.total,updated_at=excluded.updated_at",uuid(),s,subject,assessment,scored,total,d,now()),audit(db,u,"publish_marks",s)]);return json({ok:true});
 }
 if(path==="/api/requests"){
   if(u.role!=="parent")err(403,"Only parents may submit requests");
   const s=b.student_id?field(b.student_id,"Student"):null;
   if(s&&!await one(db,"SELECT id FROM students WHERE id=? AND family_id=?",s,u.family_id))err(403,"Student is not in your family");
   const topic=field(b.topic,"Topic",80),message=field(b.message,"Message",1000),id=uuid(),d=now();
   await db.batch([stmt(db,"INSERT INTO requests VALUES(?,?,?,?,?,'Open','','',?,?)",id,u.family_id,s,topic,message,d,d),audit(db,u,"parent_request",id)]);return json({ok:true,id},201);
 }
 if(path==="/api/requests/update"){
   role(u,"admin","staff");const id=field(b.id,"Request"),status=field(b.status,"Status");
   if(!["Open","In progress","Resolved"].includes(status))err(400,"Invalid request status");
   const reply=typeof b.staff_reply==="string"?b.staff_reply.trim():"",note=typeof b.internal_note==="string"?b.internal_note.trim():"";
   if(reply.length>1000||note.length>1000)err(400,"Message is too long");
   if(!await one(db,"SELECT id FROM requests WHERE id=?",id))err(404,"Request not found");
   await db.batch([stmt(db,"UPDATE requests SET status=?,staff_reply=?,internal_note=?,updated_at=? WHERE id=?",status,reply,note,now(),id),audit(db,u,"update_request",id)]);return json({ok:true});
 }
 if(path==="/api/invite"){
   role(u,"admin");const em=email(b.email),r=field(b.role,"Role"),f=r==="parent"?field(b.family_id,"Family"):null;
   if(!["staff","parent"].includes(r))err(400,"Invalid role");
   if(f&&!await one(db,"SELECT id FROM families WHERE id=?",f))err(404,"Family not found");
   if(await one(db,"SELECT id FROM users WHERE email=?",em))err(409,"This account already exists");
   if(await one(db,"SELECT email FROM invites WHERE email=?",em))err(409,"An invitation already exists");
   await db.batch([stmt(db,"INSERT INTO invites VALUES(?,?,?,?,NULL)",em,r,f,now()),audit(db,u,"create_invitation",r)]);return json({ok:true});
 }
 err(404,"Endpoint not found");
}
async function handle(request,env){
 try{
   const path=new URL(request.url).pathname;
   if(path==="/")return new Response(PAGE,{headers:{"content-type":"text/html; charset=utf-8","cache-control":"no-store","x-content-type-options":"nosniff","referrer-policy":"no-referrer","content-security-policy":"default-src 'self'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; img-src 'self' data:; base-uri 'none'; form-action 'self'"}});
   if(path.startsWith("/api/"))return await api(request,env);
   return json({error:"Not found"},404);
 }catch(e){return json({error:e.status?e.message:"Something went wrong. Please retry or contact your administrator."},e.status||500)}
}
export default {fetch:handle};
