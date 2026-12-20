import React from "react";
export function GoogleIcon({kind}:{kind:"calendar"|"sheets"}){
 return <img className="google-app-icon" src={kind==="calendar"?process.env.PUBLIC_URL+"/google-calendar.svg":process.env.PUBLIC_URL+"/google-sheets.svg"} alt="" width={20} height={20} aria-hidden="true"/>;
}
