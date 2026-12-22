const contract = document.querySelector('#contract');
const serviceTypes = ['Fiber optic', 'DSL', 'No'];
const rows = [...document.querySelectorAll('.bar-row')];
const sample = document.querySelector('#sample');

async function initializeChart() {
  try {
    const response = await fetch('assets/churn.json');
    if (!response.ok) return;
    const data = await response.json();
    contract.addEventListener('change', () => renderChart(data));
    renderChart(data);
    contract.disabled = false;
  } catch (error) {
    console.warn('The contract filter could not load.', error);
  }
}

function renderChart(data) {
  const cohort = data[contract.value];
  const total = serviceTypes.reduce((sum, service) => sum + cohort[service][0], 0);
  rows.forEach((row, index) => {
    const [customers, churned] = cohort[serviceTypes[index]];
    const rate = (churned / customers * 100).toFixed(1) + '%';
    row.querySelector('i').style.setProperty('--size', rate);
    row.querySelector('strong').textContent = rate;
    row.title = `${churned.toLocaleString('en-US')} of ${customers.toLocaleString('en-US')} customers churned`;
  });
  sample.textContent = `${total.toLocaleString('en-US')} customers · ${contract.value}`;
}

initializeChart();


// A lightweight pointer visualization: recent samples, connected points and click events.
(function initializeDataTrail() {
  const canvas = document.querySelector('#data-trail');
  const query = window.matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)');
  if (!canvas || !canvas.getContext) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  let width = 0, height = 0, dpr = 1, frame = 0;
  let trail = [], bursts = [], lastPoint = null;
  function resize() {
    width = window.innerWidth; height = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  function schedule() { if (!frame) frame = requestAnimationFrame(draw); }
  function draw(time) {
    frame = 0;
    ctx.clearRect(0, 0, width, height);
    if (!query.matches) { trail = []; bursts = []; lastPoint = null; return; }
    trail = trail.filter(p => time - p.time < 490);
    bursts = bursts.filter(p => time - p.time < 700);
    for (let i = 0; i < trail.length; i++) {
      const p = trail[i], age = Math.max(0, time - p.time), alpha = 1 - age / 490;
      if (i > 0 && Math.hypot(p.x - trail[i-1].x, p.y - trail[i-1].y) < 95) {
        ctx.strokeStyle = 'rgba(135,105,239,' + alpha * .42 + ')';
        ctx.lineWidth = .9;
        ctx.beginPath(); ctx.moveTo(trail[i-1].x, trail[i-1].y); ctx.lineTo(p.x, p.y); ctx.stroke();
      }
      ctx.fillStyle = 'rgba(130,96,227,' + alpha * .62 + ')';
      ctx.beginPath(); ctx.arc(p.x, p.y, 1.6 + alpha * 1.4, 0, Math.PI * 2); ctx.fill();
      if (p.label) {
        ctx.font = '9px monospace';
        ctx.fillStyle = 'rgba(121,88,214,' + alpha * .62 + ')';
        ctx.fillText(p.label, Math.max(3, Math.min(width - 58, p.x + 8)), Math.max(12, p.y - 7));
      }
    }
    for (const p of bursts) {
      const t = Math.max(0, time - p.time) / 700, opacity = 1 - t;
      const radius = 8 + t * 47;
      ctx.strokeStyle = 'rgba(146,113,240,' + opacity * .72 + ')';
      ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.arc(p.x, p.y, radius, 0, Math.PI * 2); ctx.stroke();
      for (let i = 0; i < 8; i++) {
        const theta = i * Math.PI / 4, distance = 9 + t * 43;
        const x = p.x + Math.cos(theta) * distance, y = p.y + Math.sin(theta) * distance;
        ctx.fillStyle = 'rgba(138,100,226,' + opacity * .85 + ')';
        ctx.fillRect(x - 2, y - 2, 4, 4);
      }
      ctx.font = '10px monospace';
      ctx.fillStyle = 'rgba(112,72,210,' + opacity * .82 + ')';
      ctx.fillText('x:' + Math.round(p.x) + ' y:' + Math.round(p.y), Math.max(4, Math.min(width - 103, p.x + 15)), Math.max(13, p.y - 15 - t * 15));
    }
    if (trail.length || bursts.length) schedule();
  }
  function move(event) {
    if (!query.matches || event.pointerType !== 'mouse') return;
    const x = event.clientX, y = event.clientY, time = performance.now();
    if (lastPoint && Math.hypot(x-lastPoint.x,y-lastPoint.y) < 16) return;
    const label = !lastPoint || time - lastPoint.labelTime > 140 ? String(Math.round(x)) + ',' + String(Math.round(y)) : '';
    const labelTime = label ? time : lastPoint.labelTime;
    lastPoint = {x,y,labelTime};
    trail.push({x,y,time,label});
    if (trail.length > 24) trail.shift();
    schedule();
  }
  function click(event) {
    if (!query.matches || event.pointerType !== 'mouse' || event.button !== 0) return;
    bursts.push({x:event.clientX,y:event.clientY,time:performance.now()});
    if (bursts.length > 6) bursts.shift();
    schedule();
  }
  function reset() {
    trail = []; bursts = []; lastPoint = null;
    if (frame) cancelAnimationFrame(frame);
    frame = 0; ctx.clearRect(0,0,width,height);
  }
  resize();
  window.addEventListener('resize', resize, {passive:true});
  window.addEventListener('pointermove', move, {passive:true});
  window.addEventListener('pointerdown', click, {passive:true});
  window.addEventListener('blur', reset);
  document.addEventListener('visibilitychange', () => { if (document.hidden) reset(); });
  query.addEventListener('change', reset);

  // Small perspective shifts on the two featured cards; never intercept links or form inputs.
  document.querySelectorAll('.depth-panel').forEach(panel => {
    const resetTilt = () => {
      panel.style.removeProperty('--tilt-x'); panel.style.removeProperty('--tilt-y'); panel.style.removeProperty('--lift');
    };
    panel.addEventListener('pointermove', event => {
      if (!query.matches || event.pointerType !== 'mouse' || panel.matches(':focus-within')) return;
      const rect = panel.getBoundingClientRect();
      const x = Math.max(-.5, Math.min(.5, (event.clientX - rect.left) / rect.width - .5));
      const y = Math.max(-.5, Math.min(.5, (event.clientY - rect.top) / rect.height - .5));
      panel.style.setProperty('--tilt-x', (-y * 7).toFixed(2) + 'deg');
      panel.style.setProperty('--tilt-y', (x * 7).toFixed(2) + 'deg');
      panel.style.setProperty('--lift', '-2px');
    }, {passive:true});
    panel.addEventListener('pointerleave', resetTilt);
    panel.addEventListener('focusin', resetTilt);
    query.addEventListener('change', resetTilt);
  });
})();
