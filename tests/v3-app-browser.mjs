/**
 * App-path capture: import each benchmark JPEG into the built file:// app and
 * save the rows the app shows. No scoring here. Prints counts only.
 * Usage: node tests/v3-app-browser.mjs SET_DIR OUT_JSON [SHARD SHARDS] [LIMIT]
 */
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {chromium} from 'playwright';

const [setDir,out,shard='0',shards='1',limit]=process.argv.slice(2);
const manifest=JSON.parse(readFileSync(resolve(setDir,'manifest.json'),'utf8'));
const entries=manifest.documents.filter((_,i)=>i%Number(shards)===Number(shard)).slice(0,limit?Number(limit):undefined);
const browser=await chromium.launch({headless:true,args:['--disable-gpu'],executablePath:process.env.CHROMIUM_PATH||undefined});
mkdirSync(dirname(resolve(out)),{recursive:true});
const results=[];
for(const e of entries){
 const bytes=readFileSync(resolve(setDir,e.image));
 if(createHash('sha256').update(bytes).digest('hex')!==e.sha256)throw Error('Fixture hash mismatch');
 const page=await browser.newPage();
 let external=0;
 await page.route('**/*',r=>/^(https?|wss?):/i.test(r.request().url())?(external++,r.abort()):r.continue());
 await page.goto(pathToFileURL(resolve('dist/index.html')).href+'#/documents');
 const input=page.locator('input[type=file][accept*=".png"]');
 await input.waitFor({state:'attached'});
 const start=performance.now();
 let rows=[],text='',failed=null;
 try{
  if(process.env.REQUESTED_LABELS)await page.getByLabel('Requested labels').fill(process.env.REQUESTED_LABELS);
  await input.setInputFiles({name:e.image,mimeType:'image/jpeg',buffer:bytes});
  await page.getByText('1 document(s) in this session').waitFor({timeout:600000});
  text=(await page.locator('pre.preview').allTextContents()).join('\n');
  rows=await page.locator('table[aria-label="OCR associations page 1"] tbody tr')
   .evaluateAll(rs=>rs.map(r=>[...r.cells].map(c=>c.textContent)));
 }catch(error){failed=String(error.message).split('\n')[0];}
 results.push({document:e.document,seconds:+((performance.now()-start)/1000).toFixed(2),rows,text,failed,external});
 writeFileSync(out,JSON.stringify(results));
 await page.close();
 console.log(results.length+'/'+entries.length,failed?'import-failed':'ok');
}
await browser.close();
