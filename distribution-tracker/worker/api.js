const now=()=>new Date().toISOString(), id=()=>crypto.randomUUID();
const defaults={phone:true,phoneRequired:true,department:true,departmentRequired:true,departmentOptions:["CSE","ECE","Mechanical","Civil","Commerce","Other"],extraLabel:"",extraRequired:false,publicIntake:false};
const products={uniform:["Material","Coat"],shoes:Array.from({length:16},(_,i)=>String(i+1)),stationery:["Stationery kit"]};
const fail=(status,message)=>{let e=new Error(message);e.status=status;throw e};
const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{"content-type":"application/json","cache-control":"no-store","x-content-type-options":"nosniff"}});
const stmt=(db,s,...p)=>db.prepare(s).bind(...p),one=(db,s,...p)=>stmt(db,s,...p).first(),all=async(db,s,...p)=>(await stmt(db,s,...p).all()).results||[];
const log=(db,u,action,entity)=>stmt(db,"INSERT INTO audit VALUES(?,?,?,?,?)",id(),u,action,entity,now());
const text=(s,label,max=120,required=true)=>{if(typeof s!=="string"||s.trim().length>max||(required&&!s.trim()))fail(400,label+" invalid");return s.trim()};
async function config(db,college){const s=await one(db,"SELECT config FROM settings WHERE college=?",college);return s?JSON.parse(s.config):defaults}
async function staff(req,db){
 const u=req.headers.get("oai-authenticated-user-id"),mail=req.headers.get("oai-authenticated-user-email");
 if(!u||!mail)fail(401,"Sign in as staff");
 let row=await one(db,"SELECT * FROM staff WHERE id=?",u);
 if(!row){
   // Owner-only deployment required for first initialization.
   await stmt(db,"INSERT OR IGNORE INTO staff SELECT ?,?,'admin',NULL,? WHERE NOT EXISTS (SELECT 1 FROM staff)",u,mail.toLowerCase(),now()).run();
   row=await one(db,"SELECT * FROM staff WHERE id=?",u);
 }
 if(!row){await db.batch([stmt(db,"INSERT OR IGNORE INTO staff SELECT ?,email,'campus',college,? FROM staff_invites WHERE email=? AND accepted IS NULL",u,now(),mail.toLowerCase()),stmt(db,"UPDATE staff_invites SET accepted=? WHERE email=? AND accepted IS NULL AND EXISTS(SELECT 1 FROM staff WHERE id=?)",now(),mail.toLowerCase(),u)]);row=await one(db,"SELECT * FROM staff WHERE id=?",u)}
 if(!row)fail(403,"Staff access required");
 return row
}
function normalize(b,c){
 const invoice=text(b.invoice,"Invoice number",80),student=text(b.student,"Student name"),phone=c.phone?text(b.phone||"","Phone",25,c.phoneRequired):"",department=c.department?text(b.department||"","Department",60,c.departmentRequired):"",extra=c.extraLabel?text(b.extra||"",c.extraLabel,120,c.extraRequired):"";
 if(phone&&!/^[+\d\s()-]{7,25}$/.test(phone))fail(400,"Enter a valid phone");
 if(department&&!c.departmentOptions.includes(department))fail(400,"Choose a department");
 if(b.consent!==true)fail(400,"Confirm that you agree to submit the order details");
 if(!Array.isArray(b.items)||b.items.length<1||b.items.length>30)fail(400,"Choose at least one item");
 let seen=new Set;
 const items=b.items.map(x=>{
  if(!Object.hasOwn(products,x.product)||!products[x.product].includes(x.variant)||!Number.isInteger(x.quantity)||x.quantity<1||x.quantity>20)fail(400,"Invalid item or quantity");
  let key=x.product+":"+x.variant;if(seen.has(key))fail(400,"Duplicate item");seen.add(key);return {product:x.product,variant:x.variant,quantity:x.quantity}
 });
 return {student,phone,department,extra,invoice,items}
}
async function getBody(req){if(req.headers.get("origin")!==new URL(req.url).origin)fail(403,"Origin denied");if(!req.headers.get("content-type")?.startsWith("application/json"))fail(415,"JSON required");const t=await req.text();if(t.length>16000)fail(413,"Request too large");try{return JSON.parse(t)}catch{fail(400,"Invalid JSON")}}
function showOrder(o){return {...o,items:JSON.parse(o.items)}}
function cell(v){let s=String(v??"");if(/^[=+\-@\t\r]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"'}
async function api(req,env){
 const db=env.DB;if(!db)fail(503,"Database not configured");
 const url=new URL(req.url),path=url.pathname, method=req.method, college=url.searchParams.get("college");
 const campus=async()=>{if(!college)fail(400,"Choose a college");let c=await one(db,"SELECT * FROM colleges WHERE id=?",college);if(!c)fail(404,"College not found");return c};
 if(path==="/api/config"&&method==="GET"){const current=await campus();const c=await config(db,college);const signed=!!req.headers.get("oai-authenticated-user-id");if(!signed&&!c.publicIntake)fail(401,"This private intake requires sign-in");return json({config:c,products,college:current})}
 if(path==="/api/order"&&method==="POST"){
   await campus();const c=await config(db,college);if(!req.headers.get("oai-authenticated-user-id")&&!c.publicIntake)fail(401,"Private intake requires sign-in");
   const b=normalize(await getBody(req),c),ref="ORD-"+id().replaceAll("-","").slice(0,12).toUpperCase(),d=now();
   await stmt(db,"INSERT OR IGNORE INTO orders(id,college,student,phone,department,extra,invoice,items,created,updated) VALUES(?,?,?,?,?,?,?,?,?,?)",ref,college,b.student,b.phone,b.department,b.extra,b.invoice,JSON.stringify(b.items),d,d).run();
   const stored=await one(db,"SELECT id,items FROM orders WHERE college=? AND lower(student)=lower(?) AND lower(invoice)=lower(?)",college,b.student,b.invoice);if(stored.id!==ref&&stored.items!==JSON.stringify(b.items))fail(409,"This student and invoice already have a different order. Ask staff to review it.");return json({reference:stored.id,message:stored.id===ref?"Order recorded. Payment is not verified; show your receipt to staff.":"Existing order reference returned."},stored.id===ref?201:200)
 }
 const actor=await staff(req,db),u=actor.id;
 if(method==="GET"&&path==="/api/colleges")return json({role:actor.role,colleges:actor.role==="admin"?await all(db,"SELECT * FROM colleges ORDER BY name"):await all(db,"SELECT * FROM colleges WHERE id=?",actor.college)});
 if(method==="POST"&&path==="/api/colleges"){if(actor.role!=="admin")fail(403,"Administrator required");const b=await getBody(req);const name=text(b.name,"College name",100),cid="campus-"+id().replaceAll("-","").slice(0,12);if(await one(db,"SELECT id FROM colleges WHERE lower(name)=lower(?)",name))fail(409,"College already exists");await db.batch([stmt(db,"INSERT INTO colleges VALUES(?,?)",cid,name),log(db,u,"create_college",cid)]);return json({id:cid},201)}
 await campus();if(actor.role!=="admin"&&actor.college!==college)fail(403,"College access denied");
 if(method==="GET"&&path==="/api/admin"){
   let rows=(await all(db,"SELECT * FROM orders WHERE college=? ORDER BY created DESC LIMIT 5000",college)).map(showOrder);
   return json({orders:rows,config:await config(db,college)})
 }
 if(method==="GET"&&path==="/api/export"){
   let rows=(await all(db,"SELECT * FROM orders WHERE college=? ORDER BY created DESC LIMIT 10000",college)).map(showOrder);
   let cols=["Reference","Student","Phone","Department","Extra field","Claimed invoice","Items","Payment","Receipt","Amount entered","Verified at","Verified by","Collection","Created","Updated"];
   let csv=[cols.map(cell).join(","),...rows.map(o=>[o.id,o.student,o.phone,o.department,o.extra,o.invoice,o.items.map(i=>i.product+" "+i.variant+" x"+i.quantity).join("; "),o.payment,o.receipt,o.amount,o.verified_at,o.verified_by,o.collection,o.created,o.updated].map(cell).join(","))].join("\r\n");
   return new Response(csv,{headers:{"content-type":"text/csv; charset=utf-8","content-disposition":"attachment; filename=supply-records.csv","cache-control":"no-store"}})
 }
 if(method!=="POST")fail(404,"Not found");
 const b=await getBody(req);
 if(path==="/api/invite"){if(actor.role!=="admin")fail(403,"Administrator required");const email=text(b.email,"Staff email",254).toLowerCase();if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))fail(400,"Valid email required");if(await one(db,"SELECT id FROM staff WHERE email=?",email)||await one(db,"SELECT email FROM staff_invites WHERE email=?",email))fail(409,"Account or invitation already exists");await db.batch([stmt(db,"INSERT INTO staff_invites VALUES(?,?,?,NULL)",email,college,now()),log(db,u,"invite_staff",college)]);return json({ok:true})}
 if(path==="/api/settings"){if(actor.role!=="admin")fail(403,"Administrator required");
   let opts=Array.isArray(b.departmentOptions)?b.departmentOptions.map(x=>text(x,"Department",60)).slice(0,40):[];
   const c={phone:b.phone===true,phoneRequired:b.phoneRequired===true,department:b.department===true,departmentRequired:b.departmentRequired===true,departmentOptions:[...new Set(opts)],extraLabel:text(b.extraLabel||"","Custom label",60,false),extraRequired:b.extraRequired===true,publicIntake:false};
   if(c.department&&!opts.length)fail(400,"Add at least one department");
   // Public intake is intentionally disabled in deployed private pilot.
   await db.batch([stmt(db,"INSERT INTO settings VALUES(?,?) ON CONFLICT(college) DO UPDATE SET config=excluded.config",college,JSON.stringify(c)),log(db,u,"update_settings","form")]);return json({ok:true})
 }
 if(path==="/api/status"){
   const ref=text(b.id,"Reference"),o=await one(db,"SELECT * FROM orders WHERE id=? AND college=?",ref,college);if(!o)fail(404,"Order not found");
   if(o.collection==="Collected")fail(409,"Collected orders are locked");
   if(b.action==="verify"){
     let receipt=text(b.receipt,"Receipt reference",80),amount=b.amount;
     if(amount!==null&&(typeof amount!=="number"||!Number.isFinite(amount)||amount<0||amount>1000000))fail(400,"Enter a valid amount");
     await db.batch([stmt(db,"UPDATE orders SET payment='Verified',receipt=?,amount=?,verified_by=?,verified_at=?,updated=? WHERE id=? AND college=? AND collection='Pending'",receipt,amount,u,now(),now(),ref,college),log(db,u,"verify_payment",ref)]);
   }else if(b.action==="collect"){
     if(o.payment!=="Verified")fail(409,"Verify payment first");
     await db.batch([stmt(db,"UPDATE orders SET collection='Collected',updated=? WHERE id=? AND college=? AND collection='Pending' AND payment='Verified'",now(),ref,college),log(db,u,"mark_collected",ref)]);
   }else fail(400,"Unknown action");
   return json({ok:true})
 }
 fail(404,"Not found")
}
async function handle(req,env){
 try{const path=new URL(req.url).pathname;if(path==="/"||path==="/intake")return new Response(PAGE,{headers:{"content-type":"text/html; charset=utf-8","cache-control":"no-store","referrer-policy":"no-referrer","x-content-type-options":"nosniff","content-security-policy":"default-src 'self'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; img-src 'self' data:; base-uri 'none'; form-action 'self'"}});if(path.startsWith("/api/"))return await api(req,env);return json({error:"Not found"},404)}catch(e){return json({error:e.status?e.message:"Unexpected error. Ask staff for help."},e.status||500)}
}
export default {fetch:handle};
