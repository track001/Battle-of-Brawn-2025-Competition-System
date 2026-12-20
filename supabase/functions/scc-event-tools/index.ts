// Role access is independently authenticated by the service-only RPC. Manager tokens are verified with Auth.
const root = Deno.env.get("SUPABASE_URL")!;
const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const anon = Deno.env.get("SUPABASE_ANON_KEY")!;
const cors = {"Access-Control-Allow-Origin":"https://track001.github.io","Access-Control-Allow-Headers":"authorization, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS","Vary":"Origin","Cache-Control":"no-store","Content-Type":"application/json"};
const respond=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:cors});
const managerActions=new Set(["create","list","get","add","close","receipts"]);
const roleActions=new Set(["login","get-role","submit","timer"]);
Deno.serve(async req=>{
 if(req.method==="OPTIONS")return new Response(null,{status:204,headers:cors});
 if(req.method!=="POST")return respond({error:"Method not allowed."},405);
 try{
  const raw=await req.text();
  if(raw.length>12000)return respond({error:"Request too large."},413);
  const p=JSON.parse(raw);
  if(!p||typeof p!=="object"||Array.isArray(p))return respond({error:"Invalid request."},400);
  let manager_id=null;
  if(managerActions.has(p.action)){
   const authorization=req.headers.get("Authorization");
   if(!authorization?.startsWith("Bearer "))return respond({error:"Sign in as an approved event manager."},401);
   const auth=await fetch(root+"/auth/v1/user",{headers:{apikey:anon,Authorization:authorization}});
   if(!auth.ok)return respond({error:"Sign in again as an approved event manager."},401);
   manager_id=(await auth.json()).id;
   if(!manager_id)return respond({error:"Sign in again."},401);
   const allowed=await fetch(root+"/rest/v1/rpc/scc_event_manager_allowed",{method:"POST",headers:{apikey:anon,Authorization:authorization,"Content-Type":"application/json"},body:"{}"});
   if(!allowed.ok||await allowed.json()!==true)return respond({error:"An approved SCC publisher account is required."},403);
  }else if(!roleActions.has(p.action)){return respond({error:"Unknown action."},400);}
  const result=await fetch(root+"/rest/v1/rpc/scc_event_tools",{method:"POST",headers:{apikey:service,Authorization:"Bearer "+service,"Content-Type":"application/json"},body:JSON.stringify({p,manager_id})});
  if(!result.ok)return respond({error:"Event service unavailable. Try again or use paper scoring."},502);
  return respond(await result.json());
 }catch{return respond({error:"Event request failed. Try again."},400);}
});
