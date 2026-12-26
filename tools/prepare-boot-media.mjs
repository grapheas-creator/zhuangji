// Run after changing any game script or media file. Legacy pages use the original bundles.
import {createHash} from 'node:crypto';
import {readFileSync, readdirSync, writeFileSync, mkdirSync, renameSync, rmSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {prepareScore} from './audio/chunks.mjs';
const root = new URL('../wc/', import.meta.url);
const files = new Map();
function record(path, bytes) {
  files.set(path, {path, size:bytes.length, sha256:createHash('sha256').update(bytes).digest('hex')});
}
mkdirSync(new URL('assets/media/', root), {recursive:true});
function unpack(name) {
  let bundle = readFileSync(new URL('assets/art-'+name+'.js',root),'utf8');
  // The Android client only uses the portrait shop illustration. Keep the original in art-core.
  if (name === 'core') bundle = bundle.replace(/^const __IMG8=.*\r?\n/m, '');
  return bundle.replace(/(['"`])data:(?:image|video)\/(webp|png|jpeg|webm);base64,([\w+/=]+)\1/g, (_, quote, ext, data) => {
    const bytes = Buffer.from(data,'base64');
    const hash = createHash('sha256').update(bytes).digest('hex').slice(0,16);
    const path = 'assets/media/'+hash+'.'+ext;
    writeFileSync(new URL(path,root),bytes);
    record(path,bytes);
    return "WCAssets.url('"+path+"')";
  }).trim().replaceAll('\r\n','\n');
}
// Keep the original clips available to installed clients with the previous manifest.
// Rebuild the smaller Android cuts only when changing the source footage or framing:
// node tools/prepare-boot-media.mjs --encode-portraits [pose ...]  (FFmpeg with libvpx)
// Crop values are [width, height, left, top] covering the entire loop, before scaling.
const portraits = {
  mojie_default: ['56080e4b147c0ba4', [684,1216,196,354]],
  mojie_serious: ['63e6b4891c9245f1', [468,832,306,544]],
  mojie_work:    ['5d4e7419fc113403', [918,1632,66,196]],
  mojie_skirt:   ['364bb72ede42db23', [468,832,306,540]],
  mojie_dress:   ['2b7dcfed507a83f2', [468,832,296,540]],
  // wangcai_serious lowers the clipboard out of frame and clips an ear.
  // Keep the raised clipboard artwork and animate its eyes in scene-portrait.js.
  wangcai_default:['a695d122da50cb20'],
  wangcai_work:   ['4371cb77ee708fdd']
};
// In the original clips the left ear breaks up at 4–8 s. The case and boot
// are intact during that interval. Join clean takes at the glove / trouser
// cuff before encoding, so the client only needs one player per portrait.
// Timings are frame numbers after converting to 24 fps and 540 × 960.
const loops = {
  wangcai_default:{top:205, bottom:151, frames:34, cut:800, reverse:true, fps:20},
  wangcai_work:   {top:19, bottom:100, frames:58, cut:886, reverse:false, fps:24}
};
function idleLoop({top, bottom, frames, cut, reverse, fps}) {
  const take = start => `trim=start_frame=${start}:end_frame=${start+frames},setpts=PTS-STARTPTS`;
  // Play back through the same poses without duplicating either endpoint.
  return [
    'split[head][base]',
    `[head]${take(top)},crop=iw:${cut}:0:0[upper]`,
    `[base]${take(bottom)},crop=iw:ih-${cut}:0:${cut}[lower]`,
    `[upper][lower]vstack,${reverse?'reverse,':''}split[outward][turn]`,
    `[turn]trim=start_frame=1:end_frame=${frames-1},reverse,setpts=PTS-STARTPTS[back]`,
    `[outward][back]concat=n=2:v=1:a=0,setpts=N/(${fps}*TB),fps=${fps}`
  ].join(';');
}
function encodePortrait(key, path) {
  const [hash, crop] = portraits[key];
  const width = Math.min(540, crop?.[0] || 540);
  const filters = ['fps=24', crop && 'crop='+crop.join(':'),
    `scale=${width}:${width*16/9}:flags=lanczos`, 'setsar=1',
    loops[key] && idleLoop(loops[key])].filter(Boolean).join(',');
  const src = fileURLToPath(new URL('assets/media/'+hash+'.webm',root));
  const temp = fileURLToPath(new URL(path+'.tmp.webm',root));
  try {
    const proc = spawnSync('ffmpeg', [
      '-nostdin','-hide_banner','-loglevel','error','-y','-threads','2','-i',src,
      '-an','-vf',filters,'-c:v','libvpx-vp9','-pix_fmt','yuv420p','-threads','3',
      '-row-mt','1','-deadline','good','-cpu-used','3','-g','48',
      '-crf',crop?'28':'32','-b:v','0',temp
    ], {stdio:'inherit'});
    if (proc.error) throw proc.error;
    if (proc.status !== 0) throw new Error('FFmpeg failed for '+key);
    renameSync(temp,new URL(path,root));
    console.log('Encoded',key);
  } finally { rmSync(temp,{force:true}); }
}
function portraitIndex() {
  const selected = process.argv.slice(3);
  const encode = process.argv[2] === '--encode-portraits';
  if (encode) mkdirSync(new URL('assets/portraits/',root),{recursive:true});
  const lines = ['window.PORTRAIT_VIDEO={};'];
  for (const key of Object.keys(portraits)) {
    const path = 'assets/portraits/'+key+(loops[key]?'-loop':'')+'.webm';
    if (encode && (!selected.length || selected.includes(key))) encodePortrait(key,path);
    record(path,readFileSync(new URL(path,root)));
    lines.push(`window.PORTRAIT_VIDEO.${key}=WCAssets.url('${path}');`);
  }
  return lines.join('\n');
}
const media = [unpack('core'),unpack('bench'),portraitIndex()].join('\n');
if (/data:|<\/script/i.test(media)) throw new Error('Unexpected media format');
writeFileSync(new URL('assets/media-index.js',root),'// Generated by tools/prepare-boot-media.mjs\n'+media+'\n');
// Scripts execute in manifest order. The APK supplies the opening movie and optional music.
const maps=readFileSync(new URL('assets/rhythm-maps.js',root),'utf8').split('window.WCRhythmMaps=')[1];
const music=Object.keys(JSON.parse(maps.trim().replace(/;$/,'')).songs);
prepareScore(root,music);
const voices=readdirSync(new URL('assets/voice/',root)).filter(name=>name.endsWith('.bin')).sort();
const assets = [
  'robbery.webp','shop_robbed.webp','shop-closed.webp','pc_wall.webp','gramo.webp','diagcard.webp','sakura-shop.webp','officer-liu.webp',
  'aftermath.webp','wangcai-call.webp','wangcai-footage.webp','cafe-counter.webp',
  'wangcai-listen.webp','wangcai-tease.webp','wangcai-shaken.webp','opening-print.webp','first-ledger.webp','street-cinema.webp',
  ...['cafe','butter','mojie','soda','trace','chenmo','dad','mogu','record','call','vr','mini','quartet','teaRide','curtain'].map(key=>'people-'+key+'.webp'),
  'vlog/setup.webp','vlog/fasten.webp','vlog/power.webp','vlog/reveal.webp','vlog.js',
  'ama-avatar.webp','ama-cups.webp','ama-relaxed.webp','ama-phone.webp','scene-portrait.js','story-reader.js',
  ...[...music,'cues','encore-rain','encore-clap','beat-night','beat-story','beat-report'].map(name=>'audio/'+name+'.ogg'),
  ...voices.map(name=>'voice/'+name),'voice/catalog.js',
  'audio/parts.js','audio/cues.js','score.js','audio.js',
  'media-index.js','art-coach-full.js','art-extra-1.js','art-extra-2.js',
  'lib-three.min.js','lib-case3d.js','mojie-pilot.webp','mojie-lantern.webp',
  'mojie-vr.webp','mojie-lamp.webp','figure.bin','figure-story.bin',
  'figure-rig.bin','figure-story-rig.bin','gestures.js','nocturne.webp','nocturne.bin',
  'audio/nocturne.ogg','nocturne-motion.js','nocturne-stage.js','nocturne.js',
  'lib-gltf.js','figure-neighbors.js',
  ...['wangcai','ama','ama4','ama-rest'].flatMap(k=>['figure-'+k+'.bin','figure-'+k+'.webp']),
  'figure.js',
  'encore.mp4','audio/duet-music.ogg','audio/duet-voice.ogg','audio/duet-sfx.ogg','encore.js',
  'order-brief.js','product-lines.js','economy.js','screening.js','return-jobs.js','people.js','people-book.js','journal.js',
  ...readdirSync(new URL('assets/bench/',root)).filter(name=>name.endsWith('.webp')).sort().map(name=>'bench/'+name),
  'assembly.js','catalog-art.js',
  ...['cpu','screw','wire','card','office','light','half','blink','mid','down','life','tractor',
    'huiqing','huiqing-quiet','huiqing-face','teafox','teafox-sorry','teafox-face','yard'].map(key=>'rhythm/'+key+'.webp'),
  'rhythm.css','rhythm-maps.js','rhythm-score.js','rhythm-art.js','rhythm-field.js',
  'rhythm-play.js','rhythm-stories.js','rhythm-shorts.js','rhythm-letters.js','rhythm-memories.js',
  'rhythm-book.js','rhythm-life.js','rhythm-ui.js','rhythm.js','game.js','misc-stats.js','lib-live2d.js',
  'misc-mobile-dialog.js','art-sprites.js','misc-version-check.js',
  'misc-debug-panel.js','misc-context-menu.js'
];
for (const path of [...assets.map(name=>'assets/'+name),'music-player.js']){
  record(path,readFileSync(new URL(path,root)));
}
writeFileSync(new URL('assets/resources.json',root),JSON.stringify([...files.values()],null,2)+'\n');
console.log(files.size,'files,',[...files.values()].reduce((n,f)=>n+f.size,0),'bytes');
