/* 表情与原画共用坐标系，跟随 Live2Dish 节点切换、缩放和销毁。
   只移动眼睑和泪珠，角色、服饰和手上的物件保留原画细节。 */
(function(){
  'use strict';
  function eyelid(transform){
    const open='M336 533 Q393 475 458 522 Q393 475 336 533 Z';
    const shut='M336 533 Q393 475 458 522 Q403 585 336 533 Z';
    const up='M306 532 Q329 535 344 511 Q407 463 465 527 Q397 486 339 540 Q321 541 306 532 Z';
    const down='M306 529 Q329 545 348 539 Q400 568 462 533 Q402 584 339 547 Q319 545 306 529 Z';
    // 两边眼睑同步，偶尔慢慢合一次眼。
    const blink=(a,b)=>`<animate attributeName="d" dur="7.2s" repeatCount="indefinite"
      values="${a};${a};${b};${b};${a};${a};${b};${b};${a};${a}"
      keyTimes="0;.192;.205;.226;.25;.77;.782;.794;.814;1"/>`;
    return `<g transform="${transform}">
      <path fill="url(#wcLid)" d="${open}">${blink(open,shut)}</path>
      <path fill="#371f23" d="${up}">${blink(up,down)}</path>
    </g>`;
  }
  function glint(x,y,duration){
    return `<circle cx="${x}" cy="${y}" r="6" fill="#fffdf2" opacity="0">
      <animate attributeName="opacity" values=".06;.85;.15;.04;.28;.06" dur="${duration}s" repeatCount="indefinite"/>
    </circle>`;
  }
  function tear(x,y,side,duration){
    // 下眼睑聚水，顺脸颊下滑，离开下巴后加速坠落。
    return `<g transform="translate(${x} ${y}) scale(${side} 1)">
      <g opacity="0">
        <animateTransform attributeName="transform" type="translate" dur="${duration}s" repeatCount="indefinite"
          keyTimes="0;.19;.35;.46;.55;.59;.62;.65;.7;1"
          values="0 0;0 0;2 22;5 63;14 97;14 105;14 132;14 177;14 250;14 250"/>
        <animate attributeName="opacity" dur="${duration}s" repeatCount="indefinite"
          keyTimes="0;.17;.32;.55;.64;.69;1" values="0;.4;.92;.75;.88;0;0"/>
        <path d="M0 -19 C-1 -10 -10 -5 -9 3 C-9 16 9 16 9 3 C10 -4 2 -11 0 -19Z"
          stroke="#fff" stroke-opacity=".8" stroke-width="1.6" fill="url(#wcTear)"/>
        <circle cx="-4" cy="0" r="3.2" fill="white"/>
        <path d="M-4 8 Q3 12 7 4" fill="none" stroke="#fff" stroke-width="2"/>
      </g>
    </g>`;
  }
  // 眨眼间隙让原画完全透出，只在合眼时绘制眼睑和睫毛。
  const blinkFade=`<animate attributeName="opacity" dur="7.8s" repeatCount="indefinite"
    values="0;0;1;1;0;0;1;1;0;0" keyTimes="0;.22;.222;.278;.28;.84;.842;.878;.88;1"/>`;
  function lid(edge,closed,lash,shut,color,ink){
    const times='0;.22;.232;.258;.28;.84;.852;.86;.88;1';
    const motion=(a,b)=>`<animate attributeName="d" dur="7.8s" repeatCount="indefinite"
      keyTimes="${times}" values="${a};${a};${b};${b};${a};${a};${b};${b};${a};${a}"/>`;
    return `<path d="${edge}" fill="${color}">${motion(edge,closed)}</path>
      <path d="${lash}" fill="${ink}">${motion(lash,shut)}</path>`;
  }
  // 认真记录的旺财。按原画的 402 × 760 坐标绘制，纸笔始终留在原位。
  function notebookEyes(){
    return `<svg class="wc-notes" viewBox="0 0 402 760" aria-hidden="true">
      <defs>
        <linearGradient id="wcNotesLid" x2="0" y2="1">
          <stop stop-color="#b79280"/><stop offset=".48" stop-color="#dfccbc"/><stop offset="1" stop-color="#e7dbcf"/>
        </linearGradient>
      </defs>
      <g opacity="0">
        ${blinkFade}
        ${lid('M98 276 Q109 259 123 271 Q142 274 157 287 Q142 274 123 271 Q109 259 98 276Z',
          'M98 276 Q109 259 123 271 Q142 274 157 287 Q161 323 127 321 Q104 314 98 276Z',
          'M96 273 C115 268 135 253 157 287 C134 270 118 285 96 273Z',
          'M97 287 C116 307 136 301 153 298 C139 310 109 311 97 287Z',
          'url(#wcNotesLid)','#241c25')}
        ${lid('M195 287 Q213 272 231 271 Q248 263 273 272 Q248 263 231 271 Q213 272 195 287Z',
          'M195 287 Q213 272 231 271 Q248 263 273 272 Q267 315 237 322 Q195 323 195 287Z',
          'M195 287 C211 253 251 269 278 264 C250 283 226 267 195 287Z',
          'M205 299 C227 302 252 301 274 285 C253 307 225 313 205 299Z',
          'url(#wcNotesLid)','#241c25')}
      </g>
    </svg>`;
  }
  // 猫咖老板两侧的眼型、毛色、眼线都不对称，分别描出睁眼和闭眼的轮廓。
  function catEyes(cups){
    return `<svg class="ama-eyes" viewBox="0 0 1024 1536" aria-hidden="true">
      <defs>
        <linearGradient id="amaDark" x1=".7" y1="0" x2=".3" y2="1">
          <stop stop-color="#292529"/><stop offset=".68" stop-color="#43373c"/><stop offset="1" stop-color="#392e36"/>
        </linearGradient>
        <linearGradient id="amaLight" x2="0" y2="1">
          <stop stop-color="#fff8f4"/><stop offset=".55" stop-color="#ffeeec"/><stop offset="1" stop-color="#f2d7d9"/>
        </linearGradient>
      </defs>
      <g transform="translate(${cups?'1 -3':'0 0'})" opacity="0">
        ${blinkFade}
        ${lid('M273 290 C309 324 391 315 396 382 C389 311 311 322 273 290Z',
          'M273 290 C310 314 393 314 396 382 C369 408 298 394 273 290Z',
          'M273 290 C313 322 380 318 396 381 C361 307 304 346 273 290Z',
          'M292 345 C319 371 353 383 396 374 C355 393 312 373 292 345Z',
          'url(#amaDark)','#ca2b28')}
        ${lid('M492 379 C507 331 593 337 632 318 C590 340 508 335 492 379Z',
          'M492 379 C507 325 597 330 632 317 C598 405 544 398 492 379Z',
          'M492 379 C506 338 591 341 632 318 C601 351 513 343 492 379Z',
          'M492 378 C529 386 573 375 619 349 C585 382 532 391 492 378Z',
          'url(#amaLight)','#39202b')}
      </g>
    </svg>`;
  }
  window.WCScenePortrait=function(img,actor,pose){
    const layer=img.closest('.l2d-nod');
    if(!layer)return; // 关闭动效时直接用静态立绘。
    layer.querySelector('.wc-tears,.wc-notes,.ama-eyes')?.remove();
    if(actor==='wangcai'&&pose==='serious'){
      layer.insertAdjacentHTML('beforeend',notebookEyes());
      return;
    }
    if(actor==='ama'){
      layer.insertAdjacentHTML('beforeend',catEyes(pose==='cups'));
      return;
    }
    if(actor!=='wangcai'||(pose!=='call'&&pose!=='footage'))return;
    const call=pose==='call';
    layer.insertAdjacentHTML('beforeend',`<svg class="wc-tears" viewBox="0 0 1024 1536" aria-hidden="true">
      <defs>
        <linearGradient id="wcLid" x2="0" y2="1">
          <stop stop-color="#da9985"/><stop offset=".65" stop-color="#fbe5d8"/><stop offset="1" stop-color="#ffcfb7"/>
        </linearGradient>
        <linearGradient id="wcTear" x2=".2" y2="1">
          <stop stop-color="#fff" stop-opacity=".02"/><stop offset=".72" stop-color="#b5cfed" stop-opacity=".5"/>
          <stop offset="1" stop-color="#fffcef"/>
        </linearGradient>
      </defs>
      ${eyelid(call?'translate(1 -1)':'translate(1 4)')}
      ${eyelid('translate(1026 '+(call?-9:-4)+') scale(-1 1)')}
      ${glint(372,559,2.2)}${glint(653,call?547:553,3.3)}
      ${call?tear(396,563,1,3.5)+tear(631,555,-1,4.8):''}
    </svg>`);
  };
})();
