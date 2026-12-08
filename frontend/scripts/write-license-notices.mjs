// Collect the original license/notice files of the exact locked production dependencies.
import {readFileSync,readdirSync,mkdirSync,writeFileSync,statSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url));
const lock=JSON.parse(readFileSync(join(root,'package-lock.json'),'utf8'));
const output=['THE MIDNIGHT CLUB — frontend production dependency notices','Generated from npm ci and package-lock.json; licenses are not replaced with summaries.',''];
for(const [path,meta] of Object.entries(lock.packages).sort(([a],[b])=>a.localeCompare(b))){
  if(!path||meta.dev)continue;
  if(!path.startsWith('node_modules/')||path.split('/').includes('..'))throw new Error('Invalid dependency path: '+path);
  const dir=resolve(root,path);
  const names=readdirSync(dir).filter(n=>/^(licen[cs]e|copying|notice|copyright|third[-_ ]party[-_ ]notices)(?:[._-].*)?$/i.test(n)&&statSync(join(dir,n)).isFile()).sort();
  if(!names.some(n=>/^(licen[cs]e|copying)/i.test(n)))throw new Error('Missing original license text for '+path);
  output.push('='.repeat(72),path+' @ '+meta.version+' — '+(meta.license??'see original license'),'');
  for(const name of names){const body=readFileSync(join(dir,name),'utf8').trim();if(!body)throw new Error('Empty notice: '+path+'/'+name);output.push(name,body,'');}
}
const target=join(root,'dist','licenses');mkdirSync(target,{recursive:true});writeFileSync(join(target,'frontend-dependencies.txt'),output.join('\n')+'\n','utf8');
