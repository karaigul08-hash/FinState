import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile,access} from 'node:fs/promises';
import vm from 'node:vm';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root=fileURLToPath(new URL('../',import.meta.url));
function offlineBrowser(blockStorage=false){
 const events=new Map(),storage=new Map();
 const app={innerHTML:''};
 const toast={textContent:'',classList:{add(){},remove(){}}};
 const modal={open:false,close(){this.open=false;},addEventListener(){}};
 const store={getItem:key=>storage.get(key)||null,setItem:(key,value)=>storage.set(key,value),removeItem:key=>storage.delete(key)};
 const context={console,Intl,Date,Math,URL,setTimeout(){return 0;},clearTimeout(){},location:{hash:''},history:{pushState(){}},crypto:globalThis.crypto,
 document:{title:'',addEventListener(name,fn){events.set(name,fn);},querySelector(selector){return selector==='#app'?app:selector==='#modal'?modal:selector==='#toast'?toast:null;}},
 window:{addEventListener(){},scrollTo(){}}};
 for(const name of ['localStorage','sessionStorage'])Object.defineProperty(context,name,blockStorage?{get(){throw new Error('Storage disabled');}}:{value:store});
 return {context:vm.createContext(context),app,events,toast};
}
async function click(browser,dataset){const target={dataset,matches(){return false;}};await browser.events.get('click')({target:{closest:()=>target},preventDefault(){}});}

test('готовый классический скрипт запускается без import, HTTP и сборщика',async()=>{
 const bundle=await readFile(path.join(root,'dist/finstate.js'),'utf8');
 assert.doesNotMatch(bundle,/^\s*(?:import|export)\s/m);
 const b=offlineBrowser();vm.runInContext(bundle,b.context);
 assert.match(b.app.innerHTML,/Добро пожаловать, Алина/);
 await click(b,{action:'role',id:'teacher'});
 assert.match(b.app.innerHTML,/Добрый день, Алексей/);
 assert.equal(b.toast.textContent,'Открыт кабинет преподавателя');
 await click(b,{go:'groups'});
 assert.match(b.app.innerHTML,/Учебная группа ПМ26-4/);
});
test('запрет browser storage не мешает старту и переключению кабинетов',async()=>{
 const b=offlineBrowser(true);vm.runInContext(await readFile(path.join(root,'dist/finstate.js'),'utf8'),b.context);
 assert.match(b.app.innerHTML,/Мой FinCoin/);
 await click(b,{action:'role',id:'teacher'});
 assert.match(b.app.innerHTML,/Кабинет преподавателя/);
});
test('HTML для локального запуска использует только существующие относительные ресурсы',async()=>{
 const html=await readFile(path.join(root,'dist/index.html'),'utf8');
 assert.doesNotMatch(html,/type=["']module["']/);
 for(const [,url] of html.matchAll(/(?:src|href)=["']([^"']+)["']/g)){
  if(url.startsWith('#'))continue;
  assert.ok(!url.startsWith('/')&&!url.includes('://'),url);
  await access(path.join(root,'dist',url));
 }
 const entry=await readFile(path.join(root,'index.html'),'utf8');assert.match(entry,/\.\/dist\/index\.html/);
 const bat=await readFile(path.join(root,'Start-FinState.bat'),'utf8');assert.match(bat,/%~dp0dist\\index\.html/);
 assert.doesNotMatch(bat,/node|npm|\/Users\//);
});
