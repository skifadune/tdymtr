export const APP_VERSION='2.7.0';
export const APP_ORIGIN=typeof location==='undefined'?'':location.origin;
export const LEGACY_ORIGIN='';
export function installationMessage(){return null;}
export function safeToReload({visible=true,session=false,journal=false,aum=false,modal=false,editing=false}){return visible&&!session&&!journal&&!aum&&!modal&&!editing;}
