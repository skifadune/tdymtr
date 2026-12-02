// Checks/downloads app files only. Never clears storage, unregisters workers or redirects origins.
export async function checkAppUpdate(registration,{timeoutMs=30000,onProgress=()=>{}}={}){
 if(!registration)throw Error('Offline support is not ready. Open this app online using HTTPS and try again.');
 if(registration.waiting)return 'ready';
 let timer,cleanupPending=()=>{},cancelled=false;try{
  return await Promise.race([(async()=>{
   onProgress('Checking the latest app files…');
   await registration.update();if(cancelled)throw Error('Update check expired.');
   if(registration.waiting)return 'ready';
   const worker=registration.installing;
   if(!worker)return 'current';
   onProgress('Downloading the update. Keep this app open online…');
   return await new Promise((resolve,reject)=>{
    let poll,cleaned=false;
    const cleanup=()=>{if(cleaned)return;cleaned=true;clearInterval(poll);worker.removeEventListener('statechange',inspect);};
    const inspect=()=>{if(registration.waiting){cleanup();resolve('ready');}else if(worker.state==='redundant'){cleanup();reject(Error('Update download did not finish. Your current app and data are unchanged. Try again online.'));}else if(worker.state==='activated'){cleanup();resolve('current');}};
    worker.addEventListener('statechange',inspect);poll=setInterval(inspect,150);cleanupPending=cleanup;inspect();
   });
  })(),new Promise((_,reject)=>{timer=setTimeout(()=>{cancelled=true;cleanupPending();reject(Error('The update check is taking longer than expected. Your saved data is unchanged. Keep this app online and try again.'));},timeoutMs);})]);
 }finally{cancelled=true;clearTimeout(timer);cleanupPending();}
}
