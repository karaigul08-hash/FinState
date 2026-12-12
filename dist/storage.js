import {seed} from './data.js';
import {migrateState} from './core.js';
const KEY='finstate-campus-v1';
let sessionRole='student';
export function getSessionRole(){try{return sessionStorage.getItem('finstate-role')||sessionRole;}catch{return sessionRole;}}
export function setSessionRole(role){sessionRole=role;try{sessionStorage.setItem('finstate-role',role);}catch{}}
export function loadState(){try{const s=JSON.parse(localStorage.getItem(KEY));if(s?.version===1)return migrateState(s);}catch{}return seed();}
export function saveState(state){try{localStorage.setItem(KEY,JSON.stringify(state));return true;}catch{return false;}}
export function resetState(){try{localStorage.removeItem(KEY);}catch{}return seed();}
let dbPromise;
function db(){return dbPromise??=new Promise((resolve,reject)=>{const r=indexedDB.open('finstate-files',1);r.onupgradeneeded=()=>r.result.createObjectStore('files');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});}
export async function storeFile(file){if(!file?.size)return null;if(file.size>15*1024*1024)throw Error('Размер файла должен быть не больше 15 МБ');const d=await db(),id=crypto.randomUUID();await new Promise((ok,no)=>{const tx=d.transaction('files','readwrite');tx.objectStore('files').put(file,id);tx.oncomplete=ok;tx.onerror=()=>no(tx.error);});return {id,name:file.name,size:file.size,type:file.type};}
export async function getFile(id){const d=await db();return new Promise((ok,no)=>{const r=d.transaction('files').objectStore('files').get(id);r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error);});}

export function getTheme(){try{const t=localStorage.getItem('finstate-theme');if(['dark','light'].includes(t))return t;}catch{}return typeof matchMedia==='function'&&matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';}
export function setTheme(theme){try{localStorage.setItem('finstate-theme',theme);}catch{}}

export function normalizeAccessibility(value){return {size:['normal','medium','large'].includes(value?.size)?value.size:'normal',contrast:['standard','light','dark'].includes(value?.contrast)?value.contrast:'standard'};}
export function getAccessibility(){try{return normalizeAccessibility(JSON.parse(localStorage.getItem('finstate-accessibility')));}catch{return normalizeAccessibility(null);}}
export function setAccessibility(value){const settings=normalizeAccessibility(value);try{localStorage.setItem('finstate-accessibility',JSON.stringify(settings));}catch{}return settings;}
