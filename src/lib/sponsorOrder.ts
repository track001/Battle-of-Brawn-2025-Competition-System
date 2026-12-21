type NamedSponsor={id:string;name:string};

// Old drafts stored a selection but printed in catalog order. Preserve that
// appearance on first load, then use the selected ID sequence as the print order.
export function normalizeSponsorOrder<T extends NamedSponsor>(catalog:readonly T[],selected:unknown,legacy=false):string[]{
 const ids=new Set(catalog.map(sponsor=>sponsor.id));
 const valid=Array.isArray(selected)?selected.filter((id):id is string=>typeof id==="string"&&ids.has(id)):[];
 const ordered=Array.from(new Set(valid));
 return legacy?Array.from(new Set(catalog.filter(sponsor=>ordered.includes(sponsor.id)).map(sponsor=>sponsor.id))):ordered;
}

export function orderedSponsors<T extends NamedSponsor>(catalog:readonly T[],selected:unknown):T[]{
 const byId=new Map(catalog.map(sponsor=>[sponsor.id,sponsor]));
 return normalizeSponsorOrder(catalog,selected).map(id=>byId.get(id)!);
}

export function alphabetizeSponsors<T extends NamedSponsor>(catalog:readonly T[],selected:unknown):string[]{
 const compare=new Intl.Collator("en",{sensitivity:"base",numeric:true,ignorePunctuation:true});
 return orderedSponsors(catalog,selected).sort((a,b)=>compare.compare(a.name,b.name)).map(sponsor=>sponsor.id);
}

// Move to the target's original index, so a drop occupies that print position.
export function moveSponsor(selected:readonly string[],id:string,targetIndex:number):string[]{
 const current=selected.indexOf(id);
 const next=[...selected];
 if(current<0||!Number.isInteger(targetIndex)||targetIndex<0||targetIndex>=next.length||current===targetIndex)return next;
 next.splice(current,1);
 next.splice(targetIndex,0,id);
 return next;
}
