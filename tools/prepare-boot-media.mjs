// Rebuild the online asset index from the self-contained art bundles.
// Keep the originals for older cached pages and offline packaging.
import {createHash} from 'node:crypto';
import {readFileSync, writeFileSync, mkdirSync} from 'node:fs';
const root = new URL('../wc/', import.meta.url);
mkdirSync(new URL('assets/media/', root), {recursive:true});
function unpack(name) {
  const bundle = readFileSync(new URL('assets/art-'+name+'.js',root),'utf8');
  return bundle.replace(/data:(?:image|video)\/(webp|png|jpeg|webm);base64,([\w+/=]+)/g, (_, ext, data) => {
    const bytes = Buffer.from(data,'base64');
    const hash = createHash('sha256').update(bytes).digest('hex').slice(0,16);
    const path = 'assets/media/'+hash+'.'+ext;
    writeFileSync(new URL(path,root),bytes);
    return path;
  }).trim().replaceAll('\r\n','\n');
}
const index = new URL('index.html',root);
const html = readFileSync(index,'utf8');
const block = /<script id="bootMedia">[\s\S]*?<\/script>/;
if (!block.test(html)) throw new Error('Missing bootMedia in wc/index.html');
const media = ['core','bench','portrait-video'].map(unpack).join('\n');
if (/data:|<\/script/i.test(media)) throw new Error('Unexpected media format');
writeFileSync(index, html.replace(block, '<script id="bootMedia">\n'+media+'\n</script>'));
