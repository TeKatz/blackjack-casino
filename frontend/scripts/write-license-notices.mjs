// Collect the original license/notice files of the exact locked production dependencies.
import {readFileSync,readdirSync,mkdirSync,writeFileSync,statSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {fileURLToPath} from 'node:url';
const scriptRoot=fileURLToPath(new URL('../',import.meta.url));
const fallbackPath=join(scriptRoot,'license-sources');
// Version-specific reviewed upstream notices for npm archives that omit LICENSE.
const fallbacks={
  'node_modules/@pixi/colord@2.9.6': {file:'pixi-colord-2.9.6.txt',source:'https://raw.githubusercontent.com/pixijs/colord/5344fbf77b736f81cd33c21050021bc09bc9dd1d/LICENSE.md'}
};
export function writeLicenseNotices(root=scriptRoot){
const lock=JSON.parse(readFileSync(join(root,'package-lock.json'),'utf8'));
const output=['THE MIDNIGHT CLUB — frontend production dependency notices','Generated from npm ci and package-lock.json; licenses are not replaced with summaries.',''];
for(const [path,meta] of Object.entries(lock.packages).sort(([a],[b])=>a.localeCompare(b))){
  if(!path||meta.dev)continue;
  if(!path.startsWith('node_modules/')||path.split('/').includes('..'))throw new Error('Invalid dependency path: '+path);
  const dir=resolve(root,path);
  const names=readdirSync(dir).filter(n=>/^(licen[cs]e|copying|notice|copyright|third[-_ ]party[-_ ]notices)(?:[._-].*)?$/i.test(n)&&statSync(join(dir,n)).isFile()).sort();
  const hasLicense=names.some(n=>/^(licen[cs]e|copying)/i.test(n));
  const fallback=hasLicense?undefined:fallbacks[path+'@'+meta.version];
  if(!hasLicense&&!fallback)throw new Error('Missing original license text for '+path+'@'+meta.version);
  output.push('='.repeat(72),path+' @ '+meta.version+' — '+(meta.license??'see original license'),'');
  if(fallback){const body=readFileSync(join(fallbackPath,fallback.file),'utf8').trim();if(!body)throw new Error('Empty upstream notice for '+path);output.push('Original upstream license: '+fallback.source,body,'');}
  for(const name of names){const body=readFileSync(join(dir,name),'utf8').trim();if(!body)throw new Error('Empty notice: '+path+'/'+name);output.push(name,body,'');}
}
const target=join(root,'dist','licenses');mkdirSync(target,{recursive:true});writeFileSync(join(target,'frontend-dependencies.txt'),output.join('\n')+'\n','utf8');
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url)writeLicenseNotices();
