const hex=bytes=>[...bytes].map(n=>n.toString(16).padStart(2,'0')).join('');
const unhex=s=>Uint8Array.from(s.match(/../g),x=>parseInt(x,16));
export function validLock(lock){return lock==null||(lock.version===1&&lock.iterations===120000&&/^[a-f0-9]{32}$/.test(lock.salt)&&/^[a-f0-9]{64}$/.test(lock.hash));}
async function digest(password,salt){const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(password),'PBKDF2',false,['deriveBits']);return hex(new Uint8Array(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:unhex(salt),iterations:120000},key,256)));}
export async function makeLock(password){if(!/^[A-Za-z0-9]{6}$/.test(password))throw Error('Use exactly 6 letters or numbers.');const salt=hex(crypto.getRandomValues(new Uint8Array(16)));return {version:1,iterations:120000,salt,hash:await digest(password,salt)};}
export async function verifyLock(password,lock){if(!validLock(lock)||!lock)return false;const candidate=await digest(password,lock.salt);let mismatch=0;for(let i=0;i<64;i++)mismatch|=candidate.charCodeAt(i)^lock.hash.charCodeAt(i);return mismatch===0;}
