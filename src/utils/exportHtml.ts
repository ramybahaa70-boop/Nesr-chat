import type { SkyConfig } from '../types/surprise';

function safeJsonForScript(data: unknown): string {
  return JSON.stringify(data)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

export function buildStandaloneHtml(config: SkyConfig): string {
  const safeConfig = safeJsonForScript(config);

  return `<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>To my dear ❣️</title>
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700&display=swap" rel="stylesheet" />
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body {
    min-height: 100%;
    font-family: "Cairo", system-ui, -apple-system, sans-serif;
    color: #fff;
    background: linear-gradient(180deg, #0a0e29 0%, #141538 30%, #251b46 58%, #412656 80%, #6b426b 94%, #885e82 100%);
    overflow-x: hidden;
  }
  .ambient { position: fixed; inset: 0; pointer-events: none; overflow: hidden; }
  .dot { position: absolute; border-radius: 50%; background: #fff; animation: twinkle var(--d) ease-in-out var(--dl) infinite; }
  @keyframes twinkle { 0%,100%{opacity:.2;transform:scale(.9)} 50%{opacity:.85;transform:scale(1.15)} }
  @keyframes float { 0%,100%{transform:translateY(0)} 50%{transform:translateY(-4px)} }
  @keyframes shake { 0%,100%{transform:translateX(0)} 20%{transform:translateX(-8px)} 40%{transform:translateX(7px)} 60%{transform:translateX(-5px)} 80%{transform:translateX(4px)} }
  @keyframes fadeRise { from{opacity:0;transform:translateY(10px)} to{opacity:1;transform:translateY(0)} }
  @keyframes drawLine { from{stroke-dashoffset:420;opacity:.2} to{stroke-dashoffset:0;opacity:1} }
  @keyframes fillIn { from{opacity:0;transform:scale(.94)} to{opacity:1;transform:scale(1)} }
  @keyframes starPop { 0%{transform:scale(.75)} 55%{transform:scale(1.25)} 100%{transform:scale(1)} }
  .wrap {
    position: relative; z-index: 10; min-height: 100vh;
    display: flex; flex-direction: column; align-items: center; justify-content: center;
    padding: 32px 20px; text-align: center;
  }
  .hidden { display: none !important; }
  h1.greet { font-size: clamp(2rem, 6vw, 2.6rem); font-weight: 700; margin-bottom: 8px; }
  .subtitle { font-size: clamp(1.25rem, 4vw, 1.55rem); font-weight: 600; color: rgba(255,255,255,.95); margin-bottom: 38px; }
  .moon { margin-bottom: 38px; filter: drop-shadow(0 0 22px rgba(246,206,98,.55)); animation: float 4.2s ease-in-out infinite; }
  .pw-input {
    width: 100%; max-width: 270px; height: 50px; padding: 0 24px;
    border-radius: 999px; border: none; background: #fff; color: #1a152c;
    font-family: inherit; font-size: 16px; font-weight: 600; text-align: center;
    box-shadow: 0 8px 28px rgba(0,0,0,.28); outline: none; direction: ltr;
  }
  .pw-input:focus { box-shadow: 0 0 0 3px rgba(243,200,96,.65), 0 8px 28px rgba(0,0,0,.28); }
  .shake { animation: shake .36s both; }
  .err { margin-top: 12px; font-size: 13px; color: #ffd0d6; min-height: 20px; }
  .btn-gold {
    margin-top: 16px; padding: 0 34px; height: 48px; border-radius: 999px; border: none;
    background: #e5b85b; color: #1d1528; font-family: inherit; font-size: 16px; font-weight: 700;
    cursor: pointer; box-shadow: 0 8px 24px rgba(229,184,91,.3); transition: transform .15s, background .15s;
  }
  .btn-gold:hover { background: #f0c86e; }
  .btn-gold:active { transform: scale(.97); }
  .sky-title { font-size: clamp(1.85rem, 5vw, 2.3rem); font-weight: 700; margin-bottom: 6px; }
  .counter { font-size: 15px; font-weight: 600; color: rgba(255,255,255,.82); margin-bottom: 22px; font-variant-numeric: tabular-nums; }
  .heart-box { width: 100%; max-width: 360px; aspect-ratio: 100/92; user-select: none; }
  .heart-box svg { width: 100%; height: 100%; overflow: visible; }
  .star-g { cursor: pointer; }
  .star-g .lit { animation: starPop .42s cubic-bezier(.16,1,.3,1) both; }
  .heart-fill { transform-origin: center; animation: fillIn .9s cubic-bezier(.16,1,.3,1) forwards; }
  .heart-line { stroke-dasharray: 420; stroke-dashoffset: 420; animation: drawLine 1.2s cubic-bezier(.22,1,.36,1) forwards; }
  .msg { min-height: 58px; margin-top: 16px; padding: 0 12px; font-size: 18px; font-weight: 600; line-height: 1.65; max-width: 380px; }
  .msg.muted { font-weight: 400; color: rgba(255,255,255,.78); }
  .msg.swap { animation: fadeRise .35s both; }
  .finale { margin-top: 20px; animation: fadeRise .55s both; }
  .finale h2 { font-size: clamp(1.6rem, 4.8vw, 2.05rem); font-weight: 700; margin-bottom: 10px; }
  .finale p.q { font-size: 15px; color: rgba(255,255,255,.88); margin-bottom: 18px; }
  .btn-row { display: flex; gap: 12px; justify-content: center; flex-wrap: wrap; }
  .btn-row .btn-gold { margin-top: 0; height: 44px; padding: 0 28px; font-size: 15px; }
  .accepted { margin-top: 10px; font-size: 22px; font-weight: 700; color: #f5d27b; animation: fadeRise .45s both; }
  canvas#confetti { position: fixed; inset: 0; pointer-events: none; z-index: 50; }
</style>
</head>
<body>
<div class="ambient" id="ambient"></div>
<canvas id="confetti"></canvas>

<main class="wrap" id="lockScreen">
  <h1 class="greet" dir="ltr" id="greetTitle"></h1>
  <p class="subtitle" id="skySubtitle"></p>
  <div class="moon" aria-hidden="true">
    <svg width="78" height="78" viewBox="0 0 100 100" fill="none">
      <defs>
        <linearGradient id="mg" x1="20" y1="10" x2="80" y2="90" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#FFF0A8"/>
          <stop offset="55%" stop-color="#F5C754"/>
          <stop offset="100%" stop-color="#DDA234"/>
        </linearGradient>
      </defs>
      <path d="M62 12C43 16 30 33 30 53C30 74 47 91 68 91C76 91 84 88 90 84C82 92 70 97 57 97C31 97 10 76 10 50C10 24 31 3 57 3C60 3 62 3 64 4C63 6 62 9 62 12Z" fill="url(#mg)" transform="translate(-4,0) scale(1.03)"/>
    </svg>
  </div>
  <form id="pwForm" novalidate>
    <input class="pw-input" id="pwInput" type="text" placeholder="الباسورد" autocomplete="off" autofocus />
    <div class="err" id="pwErr"></div>
    <button class="btn-gold" type="submit" id="unlockBtn"></button>
  </form>
</main>

<main class="wrap hidden" id="skyScreen">
  <h1 class="sky-title" id="constellationTitle"></h1>
  <p class="counter" id="counter">0 من 10</p>
  <div class="heart-box">
    <svg viewBox="0 0 100 94" id="heartSvg">
      <defs>
        <radialGradient id="hFill" cx="50%" cy="48%" r="55%">
          <stop offset="0%" stop-color="rgba(128,36,66,.72)"/>
          <stop offset="70%" stop-color="rgba(86,24,48,.56)"/>
          <stop offset="100%" stop-color="rgba(68,22,46,.44)"/>
        </radialGradient>
        <filter id="gGlow" x="-60%" y="-60%" width="220%" height="220%">
          <feGaussianBlur stdDeviation="2.1" result="b"/>
          <feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
        </filter>
      </defs>
      <g id="heartLinesLayer"></g>
      <g id="starsLayer"></g>
    </svg>
  </div>
  <p class="msg muted" id="starMsg"></p>
  <div class="finale hidden" id="finale">
    <h2 id="finalHeadline"></h2>
    <div id="questionBlock">
      <p class="q" id="finalQuestion"></p>
      <div class="btn-row">
        <button class="btn-gold" type="button" id="yesBtn1"></button>
        <button class="btn-gold" type="button" id="yesBtn2"></button>
      </div>
    </div>
    <p class="accepted hidden" id="acceptedMsg"></p>
  </div>
</main>

<script>
(function(){
  const CFG = ${safeConfig};
  const STARS = [
    {x:50,y:27},{x:67,y:12},{x:85,y:26},{x:82,y:47},{x:68,y:66},
    {x:50,y:84},{x:32,y:66},{x:18,y:47},{x:15,y:26},{x:33,y:12}
  ];
  const STAR_PATH = "M0,-10 L2.7,-3.1 L10,-3.1 L4.2,1.2 L6.3,8.2 L0,3.9 L-6.3,8.2 L-4.2,1.2 L-10,-3.1 L-2.7,-3.1 Z";
  const SCALE = [261.63,293.66,329.63,392.0,440.0,523.25,587.33,659.25,783.99,880.0];
  let actx = null;
  function tone(f, delay, dur, vol){
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if(!AC) return;
      if(!actx) actx = new AC();
      if(actx.state === 'suspended') actx.resume();
      const t = actx.currentTime + (delay||0);
      const o = actx.createOscillator(), g = actx.createGain();
      o.type = 'sine'; o.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol||0.05, t+0.025);
      g.gain.exponentialRampToValueAtTime(0.0001, t+dur);
      o.connect(g); g.connect(actx.destination);
      o.start(t); o.stop(t+dur+0.05);
    } catch(e){}
  }

  function burst(){
    const c = document.getElementById('confetti');
    const ctx = c.getContext('2d');
    c.width = window.innerWidth; c.height = window.innerHeight;
    const cols = ['#D4AF6A','#F5F2EB','#E8CE96','#A8894B','#F4CB63'];
    const parts = Array.from({length:85}, (_,i)=>({
      x: c.width/2, y: c.height*0.36,
      vx: Math.cos(Math.PI*2*i/85 + (Math.random()-.5)*.45)*(3+Math.random()*6),
      vy: Math.sin(Math.PI*2*i/85 + (Math.random()-.5)*.45)*(3+Math.random()*6)-3.5,
      s: 3+Math.random()*5, r: Math.random()*Math.PI*2, vr:(Math.random()-.5)*.16,
      col: cols[Math.floor(Math.random()*cols.length)], life:0, max:95+Math.random()*55
    }));
    function tick(){
      ctx.clearRect(0,0,c.width,c.height);
      let alive=0;
      parts.forEach(p=>{
        p.life++; if(p.life>=p.max) return; alive++;
        p.x+=p.vx; p.y+=p.vy; p.vy+=0.11; p.r+=p.vr;
        ctx.save(); ctx.translate(p.x,p.y); ctx.rotate(p.r);
        ctx.globalAlpha = Math.max(0,1-p.life/p.max);
        ctx.fillStyle = p.col;
        ctx.fillRect(-p.s/2,-p.s/3,p.s,p.s*0.6);
        ctx.restore();
      });
      if(alive>0) requestAnimationFrame(tick); else ctx.clearRect(0,0,c.width,c.height);
    }
    requestAnimationFrame(tick);
  }

  // Ambient stars
  const amb = document.getElementById('ambient');
  for(let i=0;i<34;i++){
    const d = document.createElement('span');
    d.className = 'dot';
    d.style.left = ((Math.sin(i*12.9898)*43758.5453)%1+1)%1*100 + '%';
    d.style.top = (((Math.sin((i+41)*78.233)*43758.5453)%1+1)%1)*78 + '%';
    const sz = 1 + (i%3)*0.7;
    d.style.width = sz+'px'; d.style.height = sz+'px';
    d.style.setProperty('--d', (2.6 + (i%5)*0.8)+'s');
    d.style.setProperty('--dl', (i%7)*0.5+'s');
    amb.appendChild(d);
  }

  // Text bindings
  document.getElementById('greetTitle').textContent = CFG.greetingTitle;
  document.getElementById('skySubtitle').textContent = CFG.skySubtitle;
  document.getElementById('unlockBtn').textContent = CFG.unlockButtonLabel;
  document.getElementById('constellationTitle').textContent = CFG.constellationTitle;
  const starMsg = document.getElementById('starMsg');
  starMsg.textContent = CFG.tapPrompt;
  document.getElementById('finalHeadline').textContent = CFG.finalHeadline;
  document.getElementById('finalQuestion').textContent = CFG.finalQuestion;
  document.getElementById('yesBtn1').textContent = CFG.yesButtonOne;
  document.getElementById('yesBtn2').textContent = CFG.yesButtonTwo;
  document.getElementById('acceptedMsg').textContent = CFG.acceptedMessage;

  // Password form
  const pwForm = document.getElementById('pwForm');
  const pwInput = document.getElementById('pwInput');
  const pwErr = document.getElementById('pwErr');
  pwForm.addEventListener('submit', function(e){
    e.preventDefault();
    const val = (pwInput.value || '').trim().toLowerCase();
    const target = (CFG.password || '').trim().toLowerCase();
    if(!val){ pwErr.textContent = 'اكتب الباسورد الأول'; pwInput.classList.remove('shake'); void pwInput.offsetWidth; pwInput.classList.add('shake'); return; }
    if(val === target){
      tone(329.63,0,1.0,0.045); tone(493.88,0.12,1.1,0.045); tone(659.25,0.24,1.3,0.05);
      document.getElementById('lockScreen').classList.add('hidden');
      document.getElementById('skyScreen').classList.remove('hidden');
    } else {
      pwErr.textContent = 'الباسورد غلط، جرّب تاني';
      pwInput.classList.remove('shake'); void pwInput.offsetWidth; pwInput.classList.add('shake');
    }
  });

  // 10 Heart Stars
  const litMap = {};
  let litCount = 0;
  const NS = 'http://www.w3.org/2000/svg';
  const starsLayer = document.getElementById('starsLayer');
  const linesLayer = document.getElementById('heartLinesLayer');
  const counterEl = document.getElementById('counter');

  function showMsg(text){
    starMsg.classList.remove('muted', 'swap');
    void starMsg.offsetWidth;
    starMsg.textContent = text;
    starMsg.classList.add('swap');
  }

  function completeHeart(){
    const pts = STARS.map(s=>s.x+','+s.y).join(' ');
    const fill = document.createElementNS(NS,'polygon');
    fill.setAttribute('points', pts);
    fill.setAttribute('fill', 'url(#hFill)');
    fill.setAttribute('class', 'heart-fill');
    const line = document.createElementNS(NS,'polygon');
    line.setAttribute('points', pts);
    line.setAttribute('fill', 'none');
    line.setAttribute('stroke', '#D9A84E');
    line.setAttribute('stroke-width', '0.65');
    line.setAttribute('stroke-linejoin', 'round');
    line.setAttribute('class', 'heart-line');
    linesLayer.appendChild(fill);
    linesLayer.appendChild(line);
    [261.63,329.63,392.0,523.25,659.25].forEach((f,i)=>tone(f,i*0.09,2.0,0.04));
    burst();
    document.getElementById('finale').classList.remove('hidden');
  }

  STARS.forEach((s, idx)=>{
    const g = document.createElementNS(NS,'g');
    g.setAttribute('transform', 'translate('+s.x+','+s.y+')');
    g.setAttribute('class', 'star-g');
    const hit = document.createElementNS(NS,'circle');
    hit.setAttribute('r','8.5'); hit.setAttribute('fill','transparent');
    const inner = document.createElementNS(NS,'g');
    const path = document.createElementNS(NS,'path');
    path.setAttribute('d', STAR_PATH);
    path.setAttribute('transform', 'scale(0.46)');
    path.setAttribute('fill', 'rgba(255,255,255,0.30)');
    inner.appendChild(path);
    g.appendChild(hit); g.appendChild(inner);
    g.addEventListener('click', function(){
      if(litMap[idx] !== undefined){
        showMsg(CFG.messages[litMap[idx]] || '');
        return;
      }
      litMap[idx] = litCount;
      const msgIdx = litCount;
      litCount++;
      counterEl.textContent = litCount + ' من 10';
      path.setAttribute('fill', '#F4CB63');
      path.setAttribute('filter', 'url(#gGlow)');
      path.setAttribute('transform', 'scale(0.54)');
      inner.classList.add('lit');
      showMsg(CFG.messages[msgIdx] || '');
      if(litCount === 10){
        completeHeart();
      } else {
        tone(SCALE[msgIdx], 0, 0.9, 0.055);
      }
    });
    starsLayer.appendChild(g);
  });

  function accept(){
    document.getElementById('questionBlock').classList.add('hidden');
    document.getElementById('acceptedMsg').classList.remove('hidden');
    [392.0,493.88,587.33,783.99].forEach((f,i)=>tone(f,i*0.08,2.1,0.045));
    burst();
  }
  document.getElementById('yesBtn1').addEventListener('click', accept);
  document.getElementById('yesBtn2').addEventListener('click', accept);
})();
</script>
</body>
</html>`;
}

export function downloadStandaloneHtml(config: SkyConfig): void {
  const html = buildStandaloneHtml(config);
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'index.html';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
