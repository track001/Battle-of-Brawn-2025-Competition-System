// Google credential is a signed ID token. Verify signature and claims on every request.
// Only the verified owner may read daily totals.
const root=Deno.env.get("SUPABASE_URL")!;
const service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const client="65090405632-i06n2s5gemlfoerjcmefd9cq7iqfpal5.apps.googleusercontent.com";
const headers={"Access-Control-Allow-Origin":"https://track001.github.io","Access-Control-Allow-Headers":"authorization, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS","Cache-Control":"no-store","Content-Type":"application/json","Vary":"Origin"};
const reply=(x:unknown,status=200)=>new Response(JSON.stringify(x),{status,headers});
function bytes(s:string){return Uint8Array.from(atob(s.replace(/-/g,"+").replace(/_/g,"/").padEnd(Math.ceil(s.length/4)*4,"=")),x=>x.charCodeAt(0))}
const decode=(s:string)=>JSON.parse(new TextDecoder().decode(bytes(s)));
let keys:JsonWebKey[]=[];let keyUntil=0;
async function keyFor(kid:string){
 const now=Date.now();
 if(now>=keyUntil){
  const r=await fetch("https://www.googleapis.com/oauth2/v3/certs");if(!r.ok)throw new Error("Google keys unavailable");
  const d=await r.json();keys=d.keys;keyUntil=now+Math.min(3600000,Number(r.headers.get("cache-control")?.match(/max-age=(\d+)/)?.[1]||300)*1000);
 }
 return keys.find(k=>(k as JsonWebKey & {kid:string}).kid===kid);
}
async function identity(token:string){
 if(token.length>6000)throw new Error("Invalid sign-in");
 const parts=token.split(".");if(parts.length!==3)throw new Error("Invalid sign-in");
 const [h,p,s]=parts;const header=decode(h),claims=decode(p);const now=Math.floor(Date.now()/1000);
 if(header.alg!=="RS256"||typeof header.kid!=="string"||claims.aud!==client||(claims.azp&&claims.azp!==client)||!["https://accounts.google.com","accounts.google.com"].includes(claims.iss)||!Number.isFinite(claims.exp)||claims.exp<=now||!Number.isFinite(claims.iat)||claims.iat>now+60||claims.email_verified!==true||typeof claims.email!=="string"||typeof claims.sub!=="string")throw new Error("Invalid or expired Google sign-in");
 const jwk=await keyFor(header.kid);if(!jwk)throw new Error("Unknown signing key");
 const key=await crypto.subtle.importKey("jwk",jwk,{name:"RSASSA-PKCS1-v1_5",hash:"SHA-256"},false,["verify"]);
 if(!await crypto.subtle.verify("RSASSA-PKCS1-v1_5",key,bytes(s),new TextEncoder().encode(h+"."+p)))throw new Error("Invalid signature");
 return {sub:claims.sub,email:claims.email};
}

const pages=new Set(["home","desk","share","staff","community","drawer","mysql","onboarding","competition","brawn2025","brawn2026","competition-builder","scorecard","scoring-desk","event-links","check-in","friday-team","routesetting","timer","finals","raffle","judge","event-timer","tv","admin"]);
const buckets=new Map<string,number>();
let reset=0;
async function rpc(name:string,body:unknown){
 const r=await fetch(root+"/rest/v1/rpc/"+name,{method:"POST",headers:{apikey:service,Authorization:"Bearer "+service,"Content-Type":"application/json"},body:JSON.stringify(body)});
 if(!r.ok)throw new Error("Unavailable");
 return r;
}
Deno.serve(async req=>{
 if(req.method==="OPTIONS")return new Response(null,{status:204,headers});
 if(req.method!=="POST" || req.headers.get("origin")!=="https://track001.github.io")return reply({},403);
 if(!req.headers.get("content-type")?.startsWith("application/json")||Number(req.headers.get("content-length"))>400)return reply({},400);
 if(Date.now()>reset){buckets.clear();reset=Date.now()+60000}
 const address=req.headers.get("x-forwarded-for")?.split(",").pop()?.trim()||"local";
 const n=(buckets.get(address)||0)+1;
 if(n>240||buckets.size>4096)return reply({},429);
 buckets.set(address,n);
 try{
  const raw=await req.text();if(raw.length>400)return reply({},400);
  const {kind,page,seconds,days,visit,label}=JSON.parse(raw);
  const source=req.headers.get("cf-connecting-ip")?.trim()||req.headers.get("x-real-ip")?.trim()||req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const ip=source&&/^[a-fA-F0-9:.]{3,45}$/.test(source)?source:null;
  if(kind==="report"||kind==="network-report"||kind==="mark-network"){
   const token=req.headers.get("Authorization");
   if(!token?.startsWith("Bearer "))return reply({},401);
   const user=await identity(token.slice(7)).catch(()=>null);
   if(!user||user.email.toLowerCase()!=="schwarztiana@gmail.com")return reply({},403);
   if(![1,7,30].includes(days))return reply({},400);
   if(kind!=="report"){
    if(kind==="mark-network"&&(!ip||!["SCC","My Home","Clear"].includes(label)))return reply({},400);
    return reply(await (await rpc("scc_network_report",{p_days:days,p_ip:ip,p_label:kind==="mark-network"?label:null})).json());
   }
   return reply(await (await rpc("scc_usage_report",{p_days:days})).json());
  }
  if(!pages.has(page)||!["view","time","login"].includes(kind)||!Number.isInteger(seconds)||seconds<0||seconds>60||(kind!=="time"&&seconds!==0))return reply({},400);
  if(page==="admin")return reply({ok:true});
  const id=typeof visit==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(visit)?visit:null;
  await rpc("scc_record_usage",{p_kind:kind,p_page:page,p_seconds:seconds,p_visit:id,p_ip:ip});
  return reply({ok:true});
 }catch{return reply({error:"Unable to process request."},400)}
});
