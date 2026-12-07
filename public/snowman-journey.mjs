const clamp = x => Math.max(0, Math.min(1, x));
const ease = x => { x = clamp(x); return x * x * (3 - 2 * x); };
const mix = (a, b, t) => a + (b - a) * t;
const rectMix = (a, b, t) => Object.fromEntries(['x','y','width','height'].map(k => [k, mix(a[k], b[k], t)]));

/** A single scroll clock and exclusive poses; no delayed animation/crossfade. */
export function journeyFrame(layout, scroll, {reduced = false, enabled = true} = {}) {
  const {standing, tube, landing, heroBottom, viewportHeight} = layout;
  const start = Math.max(0, heroBottom - viewportHeight * .9);
  const end = Math.max(start + 240, landing.y - viewportHeight * .35);
  const progress = enabled ? clamp((scroll - start) / (end - start)) : 0;
  const boarded = progress >= .28;
  const settle = Math.min(18, standing.height * .15);
  const seatedStart = {x:tube.x - tube.width * .035, y:tube.y + settle + tube.height * .91 - tube.width * 1.07 / 1.5, width:tube.width * 1.07, height:tube.width * 1.07 / 1.5};
  const boarding = {x:tube.x + tube.width * .14, y:seatedStart.y - tube.width * .015, width:tube.width * .72, height:tube.width * .72 * standing.height / standing.width};
  let figure, angle = 0, tubeFigure = {...tube};
  if (boarded) {
    const t = reduced ? 1 : ease((progress - .28) / .72);
    figure = rectMix(seatedStart, landing, t);
    angle = reduced || t === 1 ? 0 : Math.sin(t * Math.PI) * 7;
  } else {
    const t = reduced ? 0 : ease(progress / .28);
    figure = rectMix(standing, boarding, t);
    figure.y -= reduced ? 0 : Math.sin(t * Math.PI) * Math.min(12, standing.height * .07);
    tubeFigure.y += settle * t;
    angle = reduced ? 0 : Math.sin(t * Math.PI) * -8;
  }
  return {progress, pose:boarded ? 'seated' : 'standing', figure, tube:tubeFigure, angle, landed:progress === 1};
}

export function installSnowmanJourney() {
  const hero = document.querySelector('#hero');
  const prize = document.querySelector('#prize');
  const source = document.querySelector('.hero-snowman');
  const tubeAnchor = document.querySelector('.hero-tube');
  const destination = document.querySelector('#rider-landing');
  const standingImage = source.querySelector('img');
  const tubeImage = tubeAnchor.querySelector('img');
  const seatedImage = destination.querySelector('img');
  if (!standingImage || !tubeImage || !seatedImage) return;
  const layer = document.createElement('div');
  layer.id = 'snowman-journey';
  layer.setAttribute('aria-hidden', 'true');
  const pose = name => { const e=document.createElement('div'); e.className='journey-'+name; layer.append(e); return e; };
  const standing = pose('standing'), tube = pose('tube'), seated = pose('seated');
  // Move the existing images; original sections become empty layout anchors.
  standing.append(standingImage); tube.append(tubeImage); seated.append(seatedImage);
  seated.hidden = true;
  seatedImage.loading = 'eager';
  document.body.append(layer);
  let frame = 0;
  const media = matchMedia('(prefers-reduced-motion: reduce)');
  const docRect = el => { const r=el.getBoundingClientRect(); return {x:r.left+scrollX,y:r.top+scrollY,width:r.width,height:r.height}; };
  function position(el, r, angle=0) {
    el.style.width=r.width+'px'; el.style.height=r.height+'px';
    el.style.transform=`translate3d(${r.x}px,${r.y}px,0) rotate(${angle}deg)`;
  }
  function render() {
    frame=0;
    const start=docRect(source), base=docRect(tubeAnchor), target=docRect(destination);
    const enabled=!prize.hidden && !!target.width;
    const h=hero.getBoundingClientRect();
    const state=journeyFrame({standing:start,tube:base,landing:enabled?target:base,heroBottom:h.bottom+scrollY,viewportHeight:innerHeight},scrollY,{enabled,reduced:document.body.classList.contains('motion-paused')});
    const isSeated=state.pose==='seated';
    standing.hidden=isSeated; tube.hidden=isSeated; seated.hidden=!isSeated;
    layer.dataset.pose=state.pose; layer.dataset.progress=state.progress.toFixed(4);
    position(isSeated?seated:standing,state.figure,state.angle);
    if(!isSeated) position(tube,state.tube);
  }
  function queue() { if(!frame) frame=requestAnimationFrame(render); }
  addEventListener('scroll',queue,{passive:true});
  addEventListener('resize',queue); addEventListener('pageshow',queue);
  media.addEventListener('change',queue);
  const sizes=new ResizeObserver(queue); [hero,prize,source,tubeAnchor,destination].forEach(e=>sizes.observe(e));
  const settings=new MutationObserver(queue); settings.observe(document.body,{attributes:true,attributeFilter:['class']}); settings.observe(prize,{attributes:true,attributeFilter:['hidden']});
  document.fonts.ready.then(queue);
  for(const image of [standingImage,tubeImage,seatedImage]) image.addEventListener('load',queue);
  render();
}
