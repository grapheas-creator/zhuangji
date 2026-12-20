// Run with three@0.160.1 and esbuild@0.28.2. The game already loads the r160 global.
'use strict';
const fs=require('node:fs'),path=require('node:path'),esbuild=require('esbuild');
const pkg=path.resolve(require.resolve('three'),'../..');
const T=require('three');
if(T.REVISION!=='160')throw Error('The local viewer uses Three.js r160');
const license=fs.readFileSync(path.join(pkg,'LICENSE'),'utf8');
esbuild.build({
  stdin:{contents:"import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';window.WCGLTFLoader=GLTFLoader;"},
  bundle:true,platform:'browser',format:'iife',minify:true,target:'chrome96',
  plugins:[{name:'existing-three',setup(b){
    b.onResolve({filter:/^three$/},()=>({path:'Three',namespace:'wc'}));
    b.onResolve({filter:/^three\/examples\//},a=>({path:require.resolve(a.path)}));
    b.onLoad({filter:/.*/,namespace:'wc'},()=>({contents:Object.keys(T)
      .map(k=>'export const '+k+'=window.THREE.'+k+';').join('\n')}));
  }}],
  banner:{js:'/* Three.js r160 GLTFLoader and BufferGeometryUtils. Built by tools/figure/gltf-loader.cjs\n'+license+'*/'},
  outfile:path.resolve(__dirname,'../../wc/assets/lib-gltf.js')
}).catch(e=>{console.error(e);process.exitCode=1;});
