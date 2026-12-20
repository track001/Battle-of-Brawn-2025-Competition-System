// Google credential is a signed ID token. Verify signature and claims on every request.
// Roster data and access decisions are reached only via the service-role RPC.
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
 if(now>=keyUntil||!keys.some(k=>(k as JsonWebKey & {kid:string}).kid===kid)){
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
Deno.serve(async req=>{
 if(req.method==="OPTIONS")return new Response(null,{status:204,headers});
 if(req.method!=="POST")return reply({error:"Method not allowed."},405);
 const bearer=req.headers.get("Authorization");
 if(!bearer?.startsWith("Bearer "))return reply({error:"Sign in with Google."},401);
 let account;
 try{account=await identity(bearer.slice(7))}catch{return reply({error:"Google sign-in expired or could not be verified. Sign in again."},401)}
 try{
  const raw=await req.text();if(raw.length>600000)return reply({error:"Import is too large."},413);
  const p=JSON.parse(raw);if(!p||Array.isArray(p)||typeof p!=="object")return reply({error:"Invalid request."},400);
  const res=await fetch(root+"/rest/v1/rpc/scc_checkin_request",{method:"POST",headers:{apikey:service,Authorization:"Bearer "+service,"Content-Type":"application/json"},body:JSON.stringify({p,google_sub:account.sub,verified_email:account.email})});
  if(!res.ok)return reply({error:"Check-in service unavailable. Try again."},502);
  const data=await res.json();return reply(data);
 }catch{return reply({error:"Check-in request failed."},400)}
});
