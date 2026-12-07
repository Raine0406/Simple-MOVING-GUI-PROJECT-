// ─── Setup Canvas ────────────────────────────────────────
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const countEl = document.getElementById('count');
const shapeSelect = document.getElementById('shapeSelect');
const modeSelect = document.getElementById('modeSelect');
const fpsEl = document.getElementById('fpsCounter');
const shakeToggleBtn = document.getElementById('shakeToggle');
const escapeCountEl = document.getElementById('escapeCount');
const highScoreCountEl = document.getElementById('highScoreCount');
const spawnBtn = document.getElementById('spawn');
const deleteBtn = document.getElementById('delete');
const bgmSlider = document.getElementById('bgmVolume');
const sfxSlider = document.getElementById('sfxVolume');

let width, height;
function resize() {
  width = canvas.width = window.innerWidth;
  height = canvas.height = window.innerHeight;
}
window.addEventListener('resize', resize);
resize();

// ─── Audio Setup & Volumes ───────────────────────────────
let bgmVolume = parseFloat(bgmSlider.value);
let sfxVolume = parseFloat(sfxSlider.value);

bgmSlider.addEventListener('input', (e) => {
  bgmVolume = parseFloat(e.target.value);
  if (currentBgm) currentBgm.volume = bgmVolume;
});

sfxSlider.addEventListener('input', (e) => {
  sfxVolume = parseFloat(e.target.value);
});

let lastNihahaTime = 0;
let lastOuwhaaaTime = 0;
let lastShootTime = 0;

const NIHAA_COOLDOWN = 350;   
const OUWHA_COOLDOWN = 500;  
const SHOOT_COOLDOWN = 400;   

function playNihaha() {
  const now = performance.now();
  if (now - lastNihahaTime > NIHAA_COOLDOWN) {
    lastNihahaTime = now;
    const a = new Audio('nihaha_audio.mp3');
    a.volume = sfxVolume; 
    a.play().catch(() => {}); 
  }
}

function playOuwhaaa() {
  const now = performance.now();
  if (now - lastOuwhaaaTime > OUWHA_COOLDOWN) {
    lastOuwhaaaTime = now;
    const a = new Audio('ouwhaaa_audio.ogg');
    a.volume = sfxVolume;
    a.play().catch(() => {});
  }
}

function playShootSound() {
  const now = performance.now();
  if (now - lastShootTime > SHOOT_COOLDOWN) {
    lastShootTime = now;
    const a = new Audio('aris-pan-paka-pan.mp3');
    a.volume = sfxVolume;
    a.play().catch(() => {});
  }
}

// ─── BGM System ──────────────────────────────────────────
const bgmTracks = [
  'Blue Archive Theme 68.ogg',
  'Track_58.ogg',
  'Track_60.ogg'
];
let currentBgm = null;

function playRandomBGM() {
  stopBGM();
  const track = bgmTracks[Math.floor(Math.random() * bgmTracks.length)];
  currentBgm = new Audio(track);
  currentBgm.loop = true;
  currentBgm.volume = bgmVolume; 
  currentBgm.play().catch(() => {});
}

function stopBGM() {
  if (currentBgm) {
    currentBgm.pause();
    currentBgm.currentTime = 0;
    currentBgm = null;
  }
}

// ─── Load Images ─────────────────────────────────────────
const ballImage = new Image();
ballImage.src = 'nihaha.jpeg';
let imageLoaded = false;
ballImage.onload = () => { imageLoaded = true; };

const panpakaImage = new Image();
// UPDATED: Changed to .png
panpakaImage.src = 'panpakapan.png'; 
let panpakaLoaded = false;
panpakaImage.onload = () => { panpakaLoaded = true; };

// ─── Score Logic ─────────────────────────────────────────
let score = 0;
let highScore = 0; 
highScoreCountEl.textContent = highScore;

function addScore(amount) {
  score += amount;
  escapeCountEl.textContent = score;
  if (score > highScore) {
    highScore = score;
    highScoreCountEl.textContent = highScore;
  }
}

// ─── Game State ──────────────────────────────────────────
let gameMode = 'cage'; 
let balls = [];
let particles = [];
let projectiles = [];
let shakeTime = 0;  
let shakeEnabled = true; 
const MAX_BALLS = 30000; 
const GRAVITY = 800; 

const cannon = { x: width / 2, y: 0, angle: 0, cooldown: 0, hp: 100, maxHp: 100 };
let isGameOver = false;
let cannonSpawnTimer = 0;

let draggedBall = null;
let mouse = { x: 0, y: 0, px: 0, py: 0 };

// Keyboard state for turret movement
const keys = { a: false, d: false, ArrowLeft: false, ArrowRight: false };

// ─── Mode Switching ──────────────────────────────────────
modeSelect.addEventListener('change', (e) => {
  gameMode = e.target.value;
  resetGame(); 
  
  if (gameMode === 'cannon') {
    shapeSelect.disabled = true;
    spawnBtn.disabled = true;  
    deleteBtn.disabled = true; 
    playRandomBGM();
  } else {
    shapeSelect.disabled = false;
    spawnBtn.disabled = false;
    deleteBtn.disabled = false;
    stopBGM();
  }
});

// ─── Mouse & Touch Events ────────────────────────────────
function handleStart(e) {
  if (isGameOver) return;
  const clientX = e.touches ? e.touches[0].clientX : e.clientX;
  const clientY = e.touches ? e.touches[0].clientY : e.clientY;
  mouse.x = clientX; mouse.y = clientY;

  if (gameMode === 'cannon') {
    if (cannon.cooldown <= 0) {
      cannon.cooldown = 0.15; 
      playShootSound(); 
      projectiles.push({
        x: cannon.x, y: cannon.y,
        vx: Math.cos(cannon.angle) * 2000, vy: Math.sin(cannon.angle) * 2000,
        radius: 14, trail: []
      });
    }
    return;
  }

  for (let i = balls.length - 1; i >= 0; i--) {
    const b = balls[i];
    if (Math.hypot(b.x - mouse.x, b.y - mouse.y) < b.radius + 10) { 
      draggedBall = b; b.vx = 0; b.vy = 0; break;
    }
  }
}

function handleMove(e) {
  const clientX = e.touches ? e.touches[0].clientX : e.clientX;
  const clientY = e.touches ? e.touches[0].clientY : e.clientY;
  mouse.px = mouse.x; mouse.py = mouse.y;
  mouse.x = clientX; mouse.y = clientY;

  if (gameMode === 'cannon' && !isGameOver) {
    cannon.angle = Math.atan2(mouse.y - cannon.y, mouse.x - cannon.x);
  } else if (draggedBall) {
    e.preventDefault(); 
    draggedBall.x = mouse.x; draggedBall.y = mouse.y;
  }
}

function handleEnd() {
  if (gameMode === 'cage' && draggedBall) {
    draggedBall.vx = (mouse.x - mouse.px) * 1.5;
    draggedBall.vy = (mouse.y - mouse.py) * 1.5;
    draggedBall = null;
  }
}

canvas.addEventListener('mousedown', handleStart);
canvas.addEventListener('mousemove', handleMove);
window.addEventListener('mouseup', handleEnd);
canvas.addEventListener('touchstart', handleStart, { passive: false });
canvas.addEventListener('touchmove', handleMove, { passive: false });
window.addEventListener('touchend', handleEnd);

// ─── Spawn Functions ─────────────────────────────────────
function spawnParticles(x, y, color1 = '#f9a8d4', color2 = '#22d3ee') {
  for (let i = 0; i < 15; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 100 + Math.random() * 250;
    particles.push({
      x: x, y: y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
      life: 1, color: Math.random() > 0.5 ? color1 : color2, radius: 2 + Math.random() * 4
    });
  }
}

function spawnBall(x, y, isMultiplier = false) {
  if (balls.length >= MAX_BALLS) return;
  
  const angle = Math.random() * Math.PI * 2;
  const speed = isMultiplier ? (250 + Math.random() * 250) : (150 + Math.random() * 200); 
  
  balls.push({
    x: x !== undefined ? x : width / 2,
    y: y !== undefined ? y : height / 2,
    vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
    radius: 22, angle: Math.random() * Math.PI * 2, 
    spin: (Math.random() - 0.5) * 5, trail: []
  });
  updateCount();
}

function spawnCannonBall() {
  if (balls.length >= MAX_BALLS) return;
  
  const isRare = Math.random() < 0.15; 
  let x, y, vx, vy;
  
  if (isRare) {
    x = Math.random() > 0.5 ? -30 : width + 30;
    y = Math.random() * (height * 0.4); 
    vx = x < 0 ? (600 + Math.random() * 300) : -(600 + Math.random() * 300);
    vy = (Math.random() - 0.5) * 200; 
  } else {
    x = Math.random() * width;
    y = -30;
    vx = (Math.random() - 0.5) * 100; 
    vy = 50 + Math.random() * 100;
  }

  balls.push({
    x: x, y: y, vx: vx, vy: vy,
    radius: 22, angle: Math.random() * Math.PI * 2, 
    spin: (Math.random() - 0.5) * 5, trail: [],
    isRare: isRare,
    bounces: 0 
  });
  updateCount();
}

function spawnMultipliedCannonBall(x, y, vx, vy, isRare) {
  if (balls.length >= MAX_BALLS) return;
  balls.push({
    x: x, y: y, 
    vx: vx + (Math.random() - 0.5) * 150, 
    vy: vy + (Math.random() - 0.5) * 150,
    radius: 22, angle: Math.random() * Math.PI * 2, 
    spin: (Math.random() - 0.5) * 5, trail: [],
    isRare: isRare,
    bounces: 0
  });
  updateCount();
}

function deleteBall() {
  if (gameMode === 'cannon' || balls.length === 0) return; 
  balls.pop();
  updateCount();
}

function resetGame() {
  balls = []; particles = []; projectiles = [];
  score = 0; 
  escapeCountEl.textContent = score;
  cannon.hp = cannon.maxHp;
  cannon.x = width / 2; 
  cannonSpawnTimer = 0;
  isGameOver = false;
  updateCount();
  if (gameMode === 'cannon') playRandomBGM();
  else stopBGM();
}

function updateCount() {
  countEl.textContent = `Balls: ${balls.length}`;
}

// ─── UI Toggles ──────────────────────────────────────────
const hideUiBtn = document.getElementById('hideUi');
function toggleUI() { document.body.classList.toggle('ui-hidden'); }
hideUiBtn.addEventListener('click', toggleUI);

function toggleShake() {
  shakeEnabled = !shakeEnabled;
  shakeToggleBtn.textContent = shakeEnabled ? '📳 Shake: ON' : '📴 Shake: OFF';
}
shakeToggleBtn.addEventListener('click', toggleShake);

// ─── Update Physics ──────────────────────────────────────
function updatePhysics(dt) {
  if (isGameOver) return;

  if (shakeTime > 0) shakeTime -= dt;
  if (cannon.cooldown > 0) cannon.cooldown -= dt;

  for (let i = particles.length - 1; i >= 0; i--) {
    let p = particles[i];
    p.x += p.vx * dt; p.y += p.vy * dt;
    p.vx *= 0.95; p.vy *= 0.95;
    p.life -= dt * 2; 
    if (p.life <= 0) particles.splice(i, 1);
  }

  // ── CANNON MODE ──
  if (gameMode === 'cannon') {
    
    const moveSpeed = 600 * dt;
    if (keys['a'] || keys['ArrowLeft']) cannon.x -= moveSpeed;
    if (keys['d'] || keys['ArrowRight']) cannon.x += moveSpeed;
    cannon.x = Math.max(40, Math.min(width - 40, cannon.x));
    cannon.y = height - 60;

    cannonSpawnTimer += dt;
    if (cannonSpawnTimer > 1.5) { 
      cannonSpawnTimer = 0;
      const numToSpawn = Math.floor(Math.random() * 2) + 1; 
      for (let i = 0; i < numToSpawn; i++) {
        spawnCannonBall();
      }
    }

    for (let i = projectiles.length - 1; i >= 0; i--) {
      let p = projectiles[i];
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.trail.push({ x: p.x, y: p.y });
      if (p.trail.length > 5) p.trail.shift();
      if (p.x < -50 || p.x > width + 50 || p.y < -50 || p.y > height + 50) {
        projectiles.splice(i, 1);
      }
    }

    for (let i = balls.length - 1; i >= 0; i--) {
      let b = balls[i];

      if (!b.isRare) {
        b.vy += GRAVITY * dt;
        b.vx *= (1 - 0.4 * dt); 
        b.vy *= (1 - 0.4 * dt);
      }

      const currentSpeed = Math.hypot(b.vx, b.vy);
      const maxSpeed = b.isRare ? 3000 : 1200; 
      if (currentSpeed > maxSpeed) {
        b.vx = (b.vx / currentSpeed) * maxSpeed;
        b.vy = (b.vy / currentSpeed) * maxSpeed;
      }

      b.x += b.vx * dt; 
      b.y += b.vy * dt;
      b.angle += b.spin * dt;

      b.trail.push({ x: b.x, y: b.y });
      if (b.trail.length > 6) b.trail.shift();

      for (let j = i - 1; j >= 0; j--) {
        let b2 = balls[j];
        const dx = b2.x - b.x; const dy = b2.y - b.y;
        const dist = Math.hypot(dx, dy);
        
        if (dist < b.radius + b2.radius && dist > 0) {
          const nx = dx / dist; const ny = dy / dist;
          const overlap = (b.radius + b2.radius) - dist;
          
          b.x -= nx * (overlap / 2); b.y -= ny * (overlap / 2);
          b2.x += nx * (overlap / 2); b2.y += ny * (overlap / 2);
          
          const p = 2 * (b.vx * nx + b.vy * ny - b2.vx * nx - b2.vy * ny) / 2;
          b.vx -= p * nx; b.vy -= p * ny;
          b2.vx += p * nx; b2.vy += p * ny;

          b.vx *= 1.05; b.vy *= 1.05;
          b2.vx *= 1.05; b2.vy *= 1.05;
          
          playNihaha();
        }
      }

      let bounced = false;
      
      if (b.x - b.radius < 0) { b.x = b.radius; b.vx *= -1; bounced = true; }
      else if (b.x + b.radius > width) { b.x = width - b.radius; b.vx *= -1; bounced = true; }
      
      if (b.y - b.radius < 0) { b.y = b.radius; b.vy *= -1; bounced = true; }
      else if (b.y + b.radius > height) { b.y = height - b.radius; b.vy *= -1; bounced = true; } 

      if (bounced) {
        playNihaha();
        b.bounces++;
        
        const maxBounces = b.isRare ? 6 : 10;
        if (b.bounces >= maxBounces) {
          spawnMultipliedCannonBall(b.x, b.y, b.vx, b.vy, b.isRare);
          spawnMultipliedCannonBall(b.x, b.y, b.vx, b.vy, b.isRare);
          balls.splice(i, 1);
          continue;
        }
      }

      let hitByProjectile = false;
      for (let j = projectiles.length - 1; j >= 0; j--) {
        let p = projectiles[j];
        if (Math.hypot(b.x - p.x, b.y - p.y) < b.radius + p.radius) {
          playOuwhaaa(); 
          spawnParticles(b.x, b.y, '#a78bfa', '#c084fc'); 
          if (shakeEnabled) shakeTime = 0.1; 
          addScore(10);
          projectiles.splice(j, 1);
          hitByProjectile = true;
          break; 
        }
      }
      if (hitByProjectile) {
        balls.splice(i, 1);
        continue;
      }

      if (Math.hypot(b.x - cannon.x, b.y - cannon.y) < 35 + b.radius) {
        playOuwhaaa();
        spawnParticles(b.x, b.y, '#f87171', '#ef4444'); 
        if (shakeEnabled) shakeTime = 0.4; 
        cannon.hp -= 25; 
        balls.splice(i, 1); 
        if (cannon.hp <= 0) { 
          cannon.hp = 0; 
          isGameOver = true; 
          stopBGM(); 
        }
      }
    }
    return;
  }

  // ── CAGE MODE ──
  for (let i = 0; i < balls.length; i++) {
    let b = balls[i];
    if (b === draggedBall) {
      b.x = mouse.x; b.y = mouse.y;
      b.trail.push({ x: b.x, y: b.y });
      if (b.trail.length > 6) b.trail.shift();
      continue; 
    }
    b.x += b.vx * dt; b.y += b.vy * dt;
    b.angle += b.spin * dt;
    b.trail.push({ x: b.x, y: b.y });
    if (b.trail.length > 6) b.trail.shift();

    for (let j = i + 1; j < balls.length; j++) {
      const b2 = balls[j];
      const dx = b2.x - b.x; const dy = b2.y - b.y;
      const dist = Math.hypot(dx, dy);
      if (dist < b.radius + b2.radius && dist > 0) {
        const nx = dx / dist; const ny = dy / dist;
        const overlap = (b.radius + b2.radius) - dist;
        b.x -= nx * (overlap / 2); b.y -= ny * (overlap / 2);
        b2.x += nx * (overlap / 2); b2.y += ny * (overlap / 2);
        const p = 2 * (b.vx * nx + b.vy * ny - b2.vx * nx - b2.vy * ny) / 2;
        b.vx -= p * nx; b.vy -= p * ny;
        b2.vx += p * nx; b2.vy += p * ny;
      }
    }
  }

  const CAGE = {
    x: width / 2, y: height / 2,
    radius: Math.min(width, height) * 0.35,
    rotation: performance.now() / 2000,
    shape: shapeSelect.value, holeIndex: 0
  };

  for (let i = balls.length - 1; i >= 0; i--) {
    let b = balls[i];
    const dx = b.x - CAGE.x; const dy = b.y - CAGE.y;
    const distFromCenter = Math.hypot(dx, dy);

    if (distFromCenter > CAGE.radius + 60) {
      playOuwhaaa(); spawnParticles(b.x, b.y); 
      if (shakeEnabled) shakeTime = 0.3; addScore(1); 
      if (b === draggedBall) draggedBall = null; 
      balls.splice(i, 1); spawnBall(CAGE.x, CAGE.y, true); spawnBall(CAGE.x, CAGE.y, true);
      continue;
    }

    if (b === draggedBall) continue;

    if (CAGE.shape === 'circle') {
      const ballAngle = Math.atan2(dy, dx);
      const holeAngle = CAGE.rotation; 
      let angleDiff = ballAngle - holeAngle;
      while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
      while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;

      const inHole = Math.abs(angleDiff) < 0.8;

      if (!inHole && distFromCenter > CAGE.radius - b.radius) {
        playNihaha(); 
        const nx = dx / distFromCenter; const ny = dy / distFromCenter;
        const overlap = distFromCenter - (CAGE.radius - b.radius);
        b.x -= nx * overlap; b.y -= ny * overlap;
        const dot = b.vx * nx + b.vy * ny;
        if (dot > 0) { b.vx -= 2 * dot * nx; b.vy -= 2 * dot * ny; }
      }
    } else {
      const sides = parseInt(CAGE.shape);
      let skipCollision = false;
      const holeCenterAngle = CAGE.rotation + (CAGE.holeIndex * 2 * Math.PI / sides) + (Math.PI / sides) - (Math.PI / 2);
      let ballAngle = Math.atan2(dy, dx);
      let angleDiff = ballAngle - holeCenterAngle;
      while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
      while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;

      if (Math.abs(angleDiff) < (Math.PI / sides) * 1.2) skipCollision = true;

      if (!skipCollision) {
        const apothem = CAGE.radius * Math.cos(Math.PI / sides);
        for (let j = 0; j < sides; j++) {
          if (j === CAGE.holeIndex) continue; 
          const sideAngle = CAGE.rotation + (j * 2 * Math.PI / sides) + (Math.PI / sides);
          const nx = Math.cos(sideAngle); const ny = Math.sin(sideAngle);
          const projection = dx * nx + dy * ny;
          
          if (projection > apothem - b.radius) {
            playNihaha(); 
            const overlap = projection - (apothem - b.radius);
            b.x -= nx * overlap; b.y -= ny * overlap;
            const dot = b.vx * nx + b.vy * ny;
            if (dot > 0) {
              b.vx -= 2 * dot * nx; b.vy -= 2 * dot * ny;
              b.spin += (dot / 100); 
            }
          }
        }
      }
    }
  }
}

// ─── Draw Everything ─────────────────────────────────────
function draw() {
  ctx.clearRect(0, 0, width, height);

  ctx.save();
  if (shakeTime > 0) {
    const shakeAmount = 12;
    ctx.translate((Math.random() - 0.5) * shakeAmount, (Math.random() - 0.5) * shakeAmount);
  }

  if (gameMode === 'cage') {
    const CAGE = {
      x: width / 2, y: height / 2,
      radius: Math.min(width, height) * 0.35,
      rotation: performance.now() / 2000,
      shape: shapeSelect.value, holeIndex: 0
    };
    ctx.save();
    ctx.translate(CAGE.x, CAGE.y);
    ctx.rotate(CAGE.rotation);
    ctx.beginPath();
    ctx.strokeStyle = '#22d3ee'; 
    ctx.lineWidth = 6; ctx.shadowBlur = 20; ctx.shadowColor = '#22d3ee';
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    
    if (CAGE.shape === 'circle') {
      ctx.arc(0, 0, CAGE.radius, 0.8, Math.PI * 2 - 0.8);
    } else {
      const sides = parseInt(CAGE.shape);
      const gap = 0.15; 
      for (let i = 0; i < sides; i++) {
        if (i === CAGE.holeIndex) continue; 
        let a1 = (i * 2 * Math.PI / sides) - (Math.PI / 2);
        let a2 = ((i + 1) * 2 * Math.PI / sides) - (Math.PI / 2);
        if (i === (CAGE.holeIndex - 1 + sides) % sides) a2 -= gap;
        if (i === (CAGE.holeIndex + 1) % sides) a1 += gap;
        ctx.moveTo(Math.cos(a1) * CAGE.radius, Math.sin(a1) * CAGE.radius);
        ctx.lineTo(Math.cos(a2) * CAGE.radius, Math.sin(a2) * CAGE.radius);
      }
    }
    ctx.stroke();
    ctx.restore();
  }

  if (imageLoaded) {
    for (let b of balls) {
      for (let i = 0; i < b.trail.length; i++) {
        const t = b.trail[i];
        ctx.beginPath();
        ctx.arc(t.x, t.y, b.radius * (i / b.trail.length), 0, Math.PI * 2);
        const trailColor = b.isRare ? `rgba(239, 68, 68, ${(i / b.trail.length) * 0.6})` : `rgba(249, 168, 212, ${(i / b.trail.length) * 0.4})`;
        ctx.fillStyle = trailColor; 
        ctx.fill();
      }
      ctx.save();
      ctx.translate(b.x, b.y); ctx.rotate(b.angle);
      ctx.beginPath(); ctx.arc(0, 0, b.radius, 0, Math.PI * 2); ctx.clip();
      ctx.drawImage(ballImage, -b.radius, -b.radius, b.radius * 2, b.radius * 2);
      ctx.restore();
      
      ctx.beginPath(); ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
      ctx.strokeStyle = b.isRare ? '#ef4444' : ((b === draggedBall) ? '#ffffff' : '#f9a8d4');
      ctx.lineWidth = (b === draggedBall) ? 5 : (b.isRare ? 4 : 3); ctx.stroke();
    }
  }

  if (gameMode === 'cannon') {
    for (let p of projectiles) {
      for (let i = 0; i < p.trail.length; i++) {
        const t = p.trail[i];
        ctx.beginPath();
        ctx.arc(t.x, t.y, p.radius * (i / p.trail.length), 0, Math.PI * 2);
        ctx.fillStyle = `rgba(167, 139, 250, ${(i / p.trail.length) * 0.7})`;
        ctx.fill();
      }
      // Draw Projectile Texture (panpakapan.png)
      if (panpakaLoaded) {
        ctx.save();
        ctx.translate(p.x, p.y); ctx.rotate(Math.atan2(p.vy, p.vx));
        ctx.beginPath(); ctx.arc(0, 0, p.radius, 0, Math.PI * 2); ctx.clip();
        ctx.drawImage(panpakaImage, -p.radius, -p.radius, p.radius * 2, p.radius * 2);
        ctx.restore();
      } else {
        ctx.beginPath(); ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fillStyle = '#c084fc'; ctx.shadowBlur = 15; ctx.shadowColor = '#c084fc';
        ctx.fill(); ctx.shadowBlur = 0;
      }
    }

    if (!isGameOver) {
      ctx.save();
      ctx.translate(cannon.x, cannon.y);
      
      // Draw Turret Base (Circular panpakapan.png)
      if (panpakaLoaded) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(0, 0, 30, 0, Math.PI * 2);
        ctx.clip();
        ctx.drawImage(panpakaImage, -30, -30, 60, 60); // Draws image in a 60x60 circle
        ctx.restore();
      } else {
        // Fallback if image fails
        ctx.beginPath(); ctx.arc(0, 0, 30, 0, Math.PI * 2);
        ctx.fillStyle = '#1e293b'; ctx.fill();
      }

      // Draw Turret Base Outline
      ctx.beginPath(); 
      ctx.arc(0, 0, 30, 0, Math.PI * 2);
      ctx.strokeStyle = '#22d3ee'; ctx.lineWidth = 4; 
      ctx.stroke();

      // Draw Cannon Barrel
      ctx.rotate(cannon.angle);
      ctx.beginPath(); ctx.rect(0, -12, 60, 24);
      ctx.fillStyle = '#f9a8d4'; ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(60, 0, 12, -Math.PI/2, Math.PI/2);
      ctx.fillStyle = '#22d3ee'; ctx.fill(); ctx.stroke();
      ctx.restore();

      const hpWidth = 80; const hpHeight = 10;
      const hpX = cannon.x - hpWidth / 2; const hpY = cannon.y - 50;
      
      ctx.fillStyle = '#334155'; ctx.fillRect(hpX, hpY, hpWidth, hpHeight);
      ctx.fillStyle = cannon.hp > 50 ? '#4ade80' : (cannon.hp > 25 ? '#fbbf24' : '#ef4444');
      ctx.fillRect(hpX, hpY, hpWidth * (cannon.hp / cannon.maxHp), hpHeight);
      ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 2; ctx.strokeRect(hpX, hpY, hpWidth, hpHeight);
    }
  }

  for (let p of particles) {
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.beginPath(); ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
    ctx.fillStyle = p.color; ctx.fill();
  }
  ctx.globalAlpha = 1; 

  if (isGameOver) {
    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = '#ef4444';
    ctx.font = 'bold 60px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('GAME OVER', width / 2, height / 2 - 20);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '24px system-ui, sans-serif';
    ctx.fillText('The Panpakapan Cannon was destroyed!', width / 2, height / 2 + 30);
    ctx.fillText('Press "Reset" (N) to try again', width / 2, height / 2 + 70);
  }

  ctx.restore(); 
}

// ─── Game Loop ───────────────────────────────────────────
let lastTime = performance.now();
let fpsTimer = 0;
let frameCount = 0;

function loop(time) {
  const dt = Math.min((time - lastTime) / 1000, 0.05);
  lastTime = time;

  frameCount++;
  fpsTimer += dt;
  if (fpsTimer >= 1) { 
    fpsEl.textContent = `FPS: ${frameCount}`;
    frameCount = 0; fpsTimer = 0;
  }

  updatePhysics(dt);
  draw();
  requestAnimationFrame(loop);
}

// ─── Event Listeners ─────────────────────────────────────
spawnBtn.addEventListener('click', () => spawnBall());
deleteBtn.addEventListener('click', () => deleteBall());
document.getElementById('nuke').addEventListener('click', resetGame);

document.addEventListener('keydown', (e) => {
  if (e.key === 's' || e.key === 'S') spawnBall();
  if (e.key === 'd' || e.key === 'D') deleteBall();
  if (e.key === 'n' || e.key === 'N') resetGame();
  if (e.key === 'h' || e.key === 'H') toggleUI(); 
  if (e.key === 'k' || e.key === 'K') toggleShake(); 

  if (e.key === 'a' || e.key === 'A') keys.a = true;
  if (e.key === 'd' || e.key === 'D') keys.d = true;
  if (e.key === 'ArrowLeft') keys.ArrowLeft = true;
  if (e.key === 'ArrowRight') keys.ArrowRight = true;
});

document.addEventListener('keyup', (e) => {
  if (e.key === 'a' || e.key === 'A') keys.a = false;
  if (e.key === 'd' || e.key === 'D') keys.d = false;
  if (e.key === 'ArrowLeft') keys.ArrowLeft = false;
  if (e.key === 'ArrowRight') keys.ArrowRight = false;
});

// ─── Start Game ──────────────────────────────────────────
resetGame();
requestAnimationFrame(loop);