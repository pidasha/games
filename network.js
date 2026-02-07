// Neural Network Visualization
// Interactive canvas-based visualization with animated signals, glowing nodes,
// and data stream particles flowing through layered neural network connections.

(function () {
  'use strict';

  // ─── Canvas Setup ──────────────────────────────────────────────────
  const canvas = document.getElementById('canvas');
  const ctx = canvas.getContext('2d');
  let W, H;

  function resize() {
    W = canvas.width = window.innerWidth;
    H = canvas.height = window.innerHeight;
  }
  window.addEventListener('resize', resize);
  resize();

  // ─── Color Themes ──────────────────────────────────────────────────
  const themes = [
    {
      name: 'Cyber',
      bg1: '#1a0033', bg2: '#330066', bg3: '#1a0033',
      node: '#00ffff', nodeFill: '#003344',
      conn: 'rgba(0,255,255,0.12)',
      signal: '#00ffff', signalGlow: '#0066ff',
      particle: '#6600ff',
      accent: '#9900ff',
      text: '#00ccff',
    },
    {
      name: 'Ember',
      bg1: '#1a0500', bg2: '#331100', bg3: '#1a0500',
      node: '#ff6600', nodeFill: '#331100',
      conn: 'rgba(255,102,0,0.12)',
      signal: '#ffaa00', signalGlow: '#ff3300',
      particle: '#ff3300',
      accent: '#ff0066',
      text: '#ffaa44',
    },
    {
      name: 'Matrix',
      bg1: '#001a00', bg2: '#003300', bg3: '#001a00',
      node: '#00ff66', nodeFill: '#002211',
      conn: 'rgba(0,255,102,0.12)',
      signal: '#00ff66', signalGlow: '#00cc44',
      particle: '#009933',
      accent: '#33ff99',
      text: '#00cc55',
    },
    {
      name: 'Void',
      bg1: '#080812', bg2: '#101028', bg3: '#080812',
      node: '#8888ff', nodeFill: '#1a1a33',
      conn: 'rgba(136,136,255,0.10)',
      signal: '#aaaaff', signalGlow: '#4444cc',
      particle: '#4444aa',
      accent: '#6666cc',
      text: '#9999dd',
    },
  ];
  let themeIndex = 0;
  let theme = themes[0];

  // ─── Network State ─────────────────────────────────────────────────
  let nodes = [];
  let connections = [];
  let signals = [];
  let particles = [];

  // Parameters
  let numLayers = 4;
  let nodesPerLayer = 6;
  let pulseSpeed = 5;
  let connectionDensity = 0.7;

  // Interaction state
  let mouse = { x: -1000, y: -1000 };
  let hoveredNode = null;
  let draggedNode = null;
  let selectedNode = null;

  // FPS tracking
  let frameCount = 0;
  let lastFpsTime = performance.now();
  let fps = 0;

  // ─── Node Class ────────────────────────────────────────────────────
  class Node {
    constructor(x, y, layer, index) {
      this.x = x;
      this.y = y;
      this.baseX = x;
      this.baseY = y;
      this.layer = layer;
      this.index = index;
      this.radius = layer === 0 ? 7 : (layer === numLayers - 1 ? 7 : 5);
      this.energy = 0;
      this.maxEnergy = 1;
      this.pulsePhase = Math.random() * Math.PI * 2;
      this.activation = 0;
      this.label = `L${layer}:N${index}`;
      this.bias = (Math.random() - 0.5) * 2;
      this.floatOffset = Math.random() * Math.PI * 2;
    }

    update(dt) {
      // Gentle floating motion
      this.floatOffset += dt * 0.5;
      if (!draggedNode || draggedNode !== this) {
        this.x = this.baseX + Math.sin(this.floatOffset) * 2;
        this.y = this.baseY + Math.cos(this.floatOffset * 0.7) * 2;
      }

      // Energy decay
      this.energy *= 0.96;
      this.activation *= 0.98;

      // Pulse phase
      this.pulsePhase += dt * 2;
    }

    draw(ctx) {
      const pulse = 0.5 + 0.5 * Math.sin(this.pulsePhase);
      const glow = Math.max(this.energy, pulse * 0.15);
      const r = this.radius + glow * 4;

      // Outer glow
      const grad = ctx.createRadialGradient(this.x, this.y, 0, this.x, this.y, r * 4);
      grad.addColorStop(0, colorAlpha(theme.signal, glow * 0.4));
      grad.addColorStop(1, 'transparent');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(this.x, this.y, r * 4, 0, Math.PI * 2);
      ctx.fill();

      // Node body
      ctx.fillStyle = theme.nodeFill;
      ctx.strokeStyle = colorAlpha(theme.node, 0.4 + glow * 0.6);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(this.x, this.y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Inner bright core
      if (this.energy > 0.1 || this === hoveredNode) {
        const coreAlpha = Math.max(this.energy, this === hoveredNode ? 0.6 : 0);
        ctx.fillStyle = colorAlpha(theme.node, coreAlpha);
        ctx.beginPath();
        ctx.arc(this.x, this.y, r * 0.5, 0, Math.PI * 2);
        ctx.fill();
      }

      // Activation ring for selected node
      if (this === selectedNode) {
        ctx.strokeStyle = colorAlpha(theme.accent, 0.6 + pulse * 0.4);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(this.x, this.y, r + 6, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  }

  // ─── Connection Class ──────────────────────────────────────────────
  class Connection {
    constructor(from, to) {
      this.from = from;
      this.to = to;
      this.weight = (Math.random() - 0.5) * 2;
      this.activity = 0;
    }

    draw(ctx) {
      const alpha = 0.06 + this.activity * 0.3;
      ctx.strokeStyle = colorAlpha(theme.node, alpha);
      ctx.lineWidth = 0.5 + Math.abs(this.weight) * 1.5;
      ctx.beginPath();
      ctx.moveTo(this.from.x, this.from.y);

      // Slight curve for visual interest
      const mx = (this.from.x + this.to.x) / 2;
      const my = (this.from.y + this.to.y) / 2 + (this.weight * 15);
      ctx.quadraticCurveTo(mx, my, this.to.x, this.to.y);
      ctx.stroke();

      this.activity *= 0.95;
    }
  }

  // ─── Signal (data pulse traveling along connection) ────────────────
  class Signal {
    constructor(connection) {
      this.conn = connection;
      this.t = 0;
      this.speed = (0.3 + Math.random() * 0.4) * (pulseSpeed / 5);
      this.alive = true;
      this.trail = [];
    }

    update(dt) {
      this.t += dt * this.speed;
      if (this.t >= 1) {
        this.alive = false;
        this.conn.to.energy = Math.min(1, this.conn.to.energy + 0.5);
        this.conn.to.activation = 1;

        // Cascade: propagate to next layer connections
        if (Math.random() < 0.6) {
          const outConns = connections.filter(c => c.from === this.conn.to);
          if (outConns.length > 0) {
            const next = outConns[Math.floor(Math.random() * outConns.length)];
            signals.push(new Signal(next));
            next.activity = 1;
          }
        }
      }

      // Record trail positions
      const pos = this.getPos();
      this.trail.push({ x: pos.x, y: pos.y, age: 0 });
      if (this.trail.length > 12) this.trail.shift();
      this.trail.forEach(p => p.age += dt);
    }

    getPos() {
      const f = this.conn.from;
      const to = this.conn.to;
      const mx = (f.x + to.x) / 2;
      const my = (f.y + to.y) / 2 + (this.conn.weight * 15);
      // Quadratic bezier position
      const t = this.t;
      const it = 1 - t;
      return {
        x: it * it * f.x + 2 * it * t * mx + t * t * to.x,
        y: it * it * f.y + 2 * it * t * my + t * t * to.y,
      };
    }

    draw(ctx) {
      // Trail
      for (let i = 0; i < this.trail.length; i++) {
        const p = this.trail[i];
        const alpha = (i / this.trail.length) * 0.6;
        const r = 2 + (i / this.trail.length) * 2;
        ctx.fillStyle = colorAlpha(theme.signalGlow, alpha);
        ctx.beginPath();
        ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Main dot
      const pos = this.getPos();
      const grad = ctx.createRadialGradient(pos.x, pos.y, 0, pos.x, pos.y, 8);
      grad.addColorStop(0, colorAlpha(theme.signal, 0.9));
      grad.addColorStop(0.5, colorAlpha(theme.signalGlow, 0.3));
      grad.addColorStop(1, 'transparent');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, 8, 0, Math.PI * 2);
      ctx.fill();

      this.conn.activity = Math.max(this.conn.activity, 0.5);
    }
  }

  // ─── Background Particle (ambient floating) ───────────────────────
  class Particle {
    constructor() {
      this.reset();
    }

    reset() {
      this.x = Math.random() * W;
      this.y = Math.random() * H;
      this.vx = (Math.random() - 0.5) * 0.3;
      this.vy = (Math.random() - 0.5) * 0.3;
      this.life = Math.random();
      this.maxLife = 0.5 + Math.random() * 0.5;
      this.size = 1 + Math.random() * 2;
    }

    update(dt) {
      this.x += this.vx;
      this.y += this.vy;
      this.life -= dt * 0.05;
      if (this.life <= 0 || this.x < 0 || this.x > W || this.y < 0 || this.y > H) {
        this.reset();
      }
    }

    draw(ctx) {
      const alpha = (this.life / this.maxLife) * 0.3;
      ctx.fillStyle = colorAlpha(theme.particle, alpha);
      ctx.beginPath();
      ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // ─── Network Generation ────────────────────────────────────────────
  function buildNetwork() {
    nodes = [];
    connections = [];
    signals = [];

    const marginX = W * 0.15;
    const marginY = H * 0.12;
    const usableW = W - marginX * 2;
    const usableH = H - marginY * 2;

    // Create nodes in layers
    for (let l = 0; l < numLayers; l++) {
      const x = marginX + (usableW * l) / (numLayers - 1);
      // Vary nodes per layer: input/output smaller, hidden layers use full count
      let count = nodesPerLayer;
      if (l === 0 || l === numLayers - 1) count = Math.max(2, Math.ceil(nodesPerLayer * 0.7));

      for (let n = 0; n < count; n++) {
        const y = marginY + (usableH * (n + 0.5)) / count;
        // Add slight random jitter
        const jx = (Math.random() - 0.5) * 20;
        const jy = (Math.random() - 0.5) * 10;
        nodes.push(new Node(x + jx, y + jy, l, n));
      }
    }

    // Create connections between adjacent layers
    for (let l = 0; l < numLayers - 1; l++) {
      const layerA = nodes.filter(n => n.layer === l);
      const layerB = nodes.filter(n => n.layer === l + 1);
      for (const a of layerA) {
        for (const b of layerB) {
          if (Math.random() < connectionDensity) {
            connections.push(new Connection(a, b));
          }
        }
      }
    }

    // Add a few skip connections for visual interest
    for (let l = 0; l < numLayers - 2; l++) {
      const layerA = nodes.filter(n => n.layer === l);
      const layerC = nodes.filter(n => n.layer === l + 2);
      for (const a of layerA) {
        for (const c of layerC) {
          if (Math.random() < connectionDensity * 0.15) {
            connections.push(new Connection(a, c));
          }
        }
      }
    }

    updateStats();
  }

  // ─── Initialize Particles ──────────────────────────────────────────
  function initParticles() {
    particles = [];
    const count = Math.min(80, Math.floor((W * H) / 12000));
    for (let i = 0; i < count; i++) {
      particles.push(new Particle());
    }
  }

  // ─── Fire a random signal from input layer ─────────────────────────
  function fireSignal() {
    const inputNodes = nodes.filter(n => n.layer === 0);
    if (inputNodes.length === 0) return;
    const startNode = inputNodes[Math.floor(Math.random() * inputNodes.length)];
    startNode.energy = 1;
    startNode.activation = 1;

    const outConns = connections.filter(c => c.from === startNode);
    const count = Math.min(outConns.length, 1 + Math.floor(Math.random() * 3));
    for (let i = 0; i < count; i++) {
      const conn = outConns[Math.floor(Math.random() * outConns.length)];
      signals.push(new Signal(conn));
      conn.activity = 1;
    }
  }

  // ─── Fire signal from a specific node ──────────────────────────────
  function fireFromNode(node) {
    node.energy = 1;
    node.activation = 1;
    const outConns = connections.filter(c => c.from === node);
    for (const conn of outConns) {
      if (Math.random() < 0.6) {
        signals.push(new Signal(conn));
        conn.activity = 1;
      }
    }
    // Also fire backwards for non-input nodes
    if (node.layer > 0) {
      const inConns = connections.filter(c => c.to === node);
      for (const conn of inConns) {
        conn.activity = 0.5;
      }
    }
  }

  // ─── Draw Background ──────────────────────────────────────────────
  function drawBackground() {
    const grad = ctx.createLinearGradient(0, 0, W, H);
    grad.addColorStop(0, theme.bg1);
    grad.addColorStop(0.5, theme.bg2);
    grad.addColorStop(1, theme.bg3);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // Central radial glow
    const radGrad = ctx.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, Math.min(W, H) * 0.5);
    radGrad.addColorStop(0, colorAlpha(theme.signalGlow, 0.06));
    radGrad.addColorStop(1, 'transparent');
    ctx.fillStyle = radGrad;
    ctx.fillRect(0, 0, W, H);

    // Consciousness boundary circle
    ctx.strokeStyle = colorAlpha(theme.node, 0.06);
    ctx.lineWidth = 0.5;
    ctx.beginPath();
    ctx.arc(W / 2, H / 2, Math.min(W, H) * 0.42, 0, Math.PI * 2);
    ctx.stroke();
  }

  // ─── Draw Layer Labels ─────────────────────────────────────────────
  function drawLayerLabels() {
    ctx.font = '10px "Courier New", monospace';
    ctx.textAlign = 'center';
    const labels = ['Input', ...Array.from({ length: numLayers - 2 }, (_, i) => `Hidden ${i + 1}`), 'Output'];
    const marginX = W * 0.15;
    const usableW = W - marginX * 2;

    for (let l = 0; l < numLayers; l++) {
      const x = marginX + (usableW * l) / (numLayers - 1);
      ctx.fillStyle = colorAlpha(theme.text, 0.3);
      ctx.fillText(labels[l] || `Layer ${l}`, x, H * 0.06);
    }
  }

  // ─── Geometric Overlay (quantum fluctuation shapes from SVG) ──────
  function drawGeometricOverlay(time) {
    ctx.save();
    ctx.strokeStyle = colorAlpha(theme.accent, 0.08 + 0.04 * Math.sin(time * 0.5));
    ctx.lineWidth = 0.8;

    // Rotating diamond
    const cx = W / 2, cy = H / 2;
    const s = Math.min(W, H) * 0.12;
    const angle = time * 0.1;
    ctx.beginPath();
    for (let i = 0; i < 4; i++) {
      const a = angle + (Math.PI / 2) * i;
      const px = cx + Math.cos(a) * s;
      const py = cy + Math.sin(a) * s;
      i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.stroke();

    // Orbiting smaller shapes
    for (let i = 0; i < 3; i++) {
      const orbitAngle = time * 0.2 + (Math.PI * 2 / 3) * i;
      const ox = cx + Math.cos(orbitAngle) * s * 2;
      const oy = cy + Math.sin(orbitAngle) * s * 1.5;
      ctx.beginPath();
      ctx.arc(ox, oy, 15 + 5 * Math.sin(time + i), 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();
  }

  // ─── Main Update & Draw Loop ───────────────────────────────────────
  let lastTime = performance.now();
  let autoFireTimer = 0;
  let time = 0;

  function loop(now) {
    requestAnimationFrame(loop);

    const rawDt = (now - lastTime) / 1000;
    const dt = Math.min(rawDt, 0.05); // Clamp to avoid jumps
    lastTime = now;
    time += dt;

    // FPS counter
    frameCount++;
    if (now - lastFpsTime > 1000) {
      fps = frameCount;
      frameCount = 0;
      lastFpsTime = now;
    }

    // Auto-fire signals periodically
    autoFireTimer += dt;
    if (autoFireTimer > 2.5 / (pulseSpeed / 5)) {
      autoFireTimer = 0;
      fireSignal();
    }

    // ─── Update ────────────────
    nodes.forEach(n => n.update(dt));
    signals.forEach(s => s.update(dt));
    signals = signals.filter(s => s.alive);
    particles.forEach(p => p.update(dt));

    // ─── Draw ──────────────────
    drawBackground();
    drawGeometricOverlay(time);
    drawLayerLabels();

    // Particles (behind everything)
    particles.forEach(p => p.draw(ctx));

    // Connections
    connections.forEach(c => c.draw(ctx));

    // Signals
    signals.forEach(s => s.draw(ctx));

    // Nodes
    nodes.forEach(n => n.draw(ctx));

    // Mouse proximity highlight
    if (hoveredNode) {
      const hc = connections.filter(c => c.from === hoveredNode || c.to === hoveredNode);
      ctx.save();
      for (const conn of hc) {
        ctx.strokeStyle = colorAlpha(theme.signal, 0.25);
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(conn.from.x, conn.from.y);
        const mx = (conn.from.x + conn.to.x) / 2;
        const my = (conn.from.y + conn.to.y) / 2 + (conn.weight * 15);
        ctx.quadraticCurveTo(mx, my, conn.to.x, conn.to.y);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Update stats
    updateStats();
  }

  // ─── Stats Update ──────────────────────────────────────────────────
  function updateStats() {
    document.getElementById('stat-nodes').textContent = nodes.length;
    document.getElementById('stat-conns').textContent = connections.length;
    document.getElementById('stat-signals').textContent = signals.length;
    document.getElementById('stat-fps').textContent = fps;
  }

  // ─── Mouse Interaction ─────────────────────────────────────────────
  const tooltip = document.getElementById('node-tooltip');

  canvas.addEventListener('mousemove', (e) => {
    mouse.x = e.clientX;
    mouse.y = e.clientY;

    if (draggedNode) {
      draggedNode.x = e.clientX;
      draggedNode.y = e.clientY;
      draggedNode.baseX = e.clientX;
      draggedNode.baseY = e.clientY;
      return;
    }

    // Find hovered node
    hoveredNode = null;
    for (const node of nodes) {
      const dx = node.x - e.clientX;
      const dy = node.y - e.clientY;
      if (Math.sqrt(dx * dx + dy * dy) < node.radius + 10) {
        hoveredNode = node;
        break;
      }
    }

    if (hoveredNode) {
      canvas.style.cursor = 'pointer';
      const inConns = connections.filter(c => c.to === hoveredNode).length;
      const outConns = connections.filter(c => c.from === hoveredNode).length;
      tooltip.innerHTML = `<strong>${hoveredNode.label}</strong><br>` +
        `Bias: ${hoveredNode.bias.toFixed(3)}<br>` +
        `Energy: ${hoveredNode.energy.toFixed(2)}<br>` +
        `In: ${inConns} | Out: ${outConns}`;
      tooltip.style.display = 'block';
      tooltip.style.left = (e.clientX + 16) + 'px';
      tooltip.style.top = (e.clientY - 10) + 'px';
    } else {
      canvas.style.cursor = 'default';
      tooltip.style.display = 'none';
    }
  });

  canvas.addEventListener('mousedown', (e) => {
    if (hoveredNode) {
      draggedNode = hoveredNode;
      selectedNode = hoveredNode;
    }
  });

  canvas.addEventListener('mouseup', () => {
    if (draggedNode) {
      draggedNode = null;
    }
  });

  canvas.addEventListener('click', (e) => {
    if (hoveredNode && !draggedNode) {
      fireFromNode(hoveredNode);
    }
  });

  canvas.addEventListener('dblclick', (e) => {
    // Double-click on empty space to deselect
    if (!hoveredNode) {
      selectedNode = null;
    }
  });

  // ─── Controls ──────────────────────────────────────────────────────
  function bindSlider(id, valId, setter, formatter) {
    const slider = document.getElementById(id);
    const valEl = document.getElementById(valId);
    slider.addEventListener('input', () => {
      const v = parseFloat(slider.value);
      setter(v);
      valEl.textContent = formatter ? formatter(v) : v;
    });
  }

  bindSlider('ctrl-layers', 'val-layers', v => { numLayers = v; });
  bindSlider('ctrl-nodes', 'val-nodes', v => { nodesPerLayer = v; });
  bindSlider('ctrl-speed', 'val-speed', v => { pulseSpeed = v; });
  bindSlider('ctrl-density', 'val-density', v => { connectionDensity = v / 100; }, v => v + '%');

  document.getElementById('btn-reset').addEventListener('click', () => {
    buildNetwork();
  });

  document.getElementById('btn-fire').addEventListener('click', () => {
    for (let i = 0; i < 3; i++) fireSignal();
  });

  document.getElementById('btn-theme').addEventListener('click', () => {
    themeIndex = (themeIndex + 1) % themes.length;
    theme = themes[themeIndex];
  });

  // ─── Utility ───────────────────────────────────────────────────────
  function colorAlpha(hex, alpha) {
    // Convert hex to rgba
    const r = parseInt(hex.slice(1, 3), 16);
    const g = parseInt(hex.slice(3, 5), 16);
    const b = parseInt(hex.slice(5, 7), 16);
    return `rgba(${r},${g},${b},${alpha})`;
  }

  // ─── Keyboard Shortcuts ────────────────────────────────────────────
  window.addEventListener('keydown', (e) => {
    if (e.key === ' ' || e.key === 'f') {
      e.preventDefault();
      for (let i = 0; i < 3; i++) fireSignal();
    }
    if (e.key === 'r') {
      buildNetwork();
    }
    if (e.key === 't') {
      themeIndex = (themeIndex + 1) % themes.length;
      theme = themes[themeIndex];
    }
  });

  // ─── Bootstrap ─────────────────────────────────────────────────────
  buildNetwork();
  initParticles();
  window.addEventListener('resize', () => {
    initParticles();
    buildNetwork();
  });
  requestAnimationFrame(loop);

})();
