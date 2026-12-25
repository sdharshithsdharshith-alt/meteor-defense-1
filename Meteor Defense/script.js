const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

const CANVAS_WIDTH = 800;
const CANVAS_HEIGHT = 600;

const BATTLEFIELD_PADDING = 16;
const DEFENSE_ZONE_HEIGHT = 84;
const DEFENSE_ZONE_Y = CANVAS_HEIGHT - DEFENSE_ZONE_HEIGHT - BATTLEFIELD_PADDING;
const DEFENSE_SLOT_COUNT = 6;

let lastTime = 0;
let stars = [];
let meteors = [];
let spawnTimer = 0;
const METEOR_SPAWN_INTERVAL = 1200; // ms

function createStars(count) {
    const generated = [];
    for (let i = 0; i < count; i++) {
        generated.push({
            x: BATTLEFIELD_PADDING + Math.random() * (CANVAS_WIDTH - BATTLEFIELD_PADDING * 2),
            y: BATTLEFIELD_PADDING + Math.random() * (DEFENSE_ZONE_Y - BATTLEFIELD_PADDING - 10),
            radius: Math.random() * 1.5 + 0.5,
            alpha: Math.random() * 0.6 + 0.4
        });
    }
    return generated;
}

function configureCanvasProperties() {
    ctx.imageSmoothingEnabled = true;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.font = '14px Segoe UI, Arial, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
}

function drawBattlefieldBackground() {
    const skyGradient = ctx.createLinearGradient(0, 0, 0, CANVAS_HEIGHT);
    skyGradient.addColorStop(0, '#070b19');
    skyGradient.addColorStop(0.75, '#101935');
    skyGradient.addColorStop(1, '#1a2342');

    ctx.fillStyle = skyGradient;
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

    // Distant stars in the central meteor activity zone
    for (const star of stars) {
        ctx.fillStyle = `rgba(255, 255, 255, ${star.alpha})`;
        ctx.beginPath();
        ctx.arc(star.x, star.y, star.radius, 0, Math.PI * 2);
        ctx.fill();
    }
}

function drawBattlefieldBoundaries() {
    const x = BATTLEFIELD_PADDING;
    const y = BATTLEFIELD_PADDING;
    const width = CANVAS_WIDTH - BATTLEFIELD_PADDING * 2;
    const height = CANVAS_HEIGHT - BATTLEFIELD_PADDING * 2;

    ctx.strokeStyle = '#3b5284';
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, width, height);
}

function drawDefenseZone() {
    const zoneX = BATTLEFIELD_PADDING;
    const zoneWidth = CANVAS_WIDTH - BATTLEFIELD_PADDING * 2;

    // Designated defense placement background
    ctx.fillStyle = 'rgba(26, 39, 68, 0.85)';
    ctx.fillRect(zoneX, DEFENSE_ZONE_Y, zoneWidth, DEFENSE_ZONE_HEIGHT);

    // Top boundary separating meteor airspace from defense zone
    ctx.strokeStyle = '#4e73b8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(zoneX, DEFENSE_ZONE_Y);
    ctx.lineTo(zoneX + zoneWidth, DEFENSE_ZONE_Y);
    ctx.stroke();

    // Defense placement slots
    const slotWidth = 76;
    const slotHeight = 46;
    const spacing = (zoneWidth - DEFENSE_SLOT_COUNT * slotWidth) / (DEFENSE_SLOT_COUNT + 1);
    const slotY = DEFENSE_ZONE_Y + (DEFENSE_ZONE_HEIGHT - slotHeight) / 2;

    for (let i = 0; i < DEFENSE_SLOT_COUNT; i++) {
        const slotX = zoneX + spacing + i * (slotWidth + spacing);

        ctx.fillStyle = '#14203b';
        ctx.fillRect(slotX, slotY, slotWidth, slotHeight);

        ctx.strokeStyle = '#4a6ba8';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(slotX, slotY, slotWidth, slotHeight);

        ctx.fillStyle = '#6f8ec4';
        ctx.font = '11px Segoe UI, Arial, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`SLOT ${i + 1}`, slotX + slotWidth / 2, slotY + slotHeight / 2);
    }
}

function createMeteorVertices(radius) {
    const points = 8;
    const vertices = [];
    for (let i = 0; i < points; i++) {
        const angle = (i / points) * Math.PI * 2;
        const offset = radius * (0.75 + Math.random() * 0.35);
        vertices.push({
            x: Math.cos(angle) * offset,
            y: Math.sin(angle) * offset
        });
    }
    return vertices;
}

function spawnMeteor() {
    const radius = 14 + Math.random() * 14;
    const minX = BATTLEFIELD_PADDING + radius;
    const maxX = CANVAS_WIDTH - BATTLEFIELD_PADDING - radius;

    const startX = minX + Math.random() * (maxX - minX);
    const startY = BATTLEFIELD_PADDING - radius;

    const targetX = minX + Math.random() * (maxX - minX);
    const targetY = DEFENSE_ZONE_Y;

    const dx = targetX - startX;
    const dy = targetY - startY;
    const distance = Math.hypot(dx, dy);
    const speed = 70 + Math.random() * 70; // pixels per second

    meteors.push({
        x: startX,
        y: startY,
        radius,
        targetX,
        targetY,
        speed,
        vx: (dx / distance) * speed,
        vy: (dy / distance) * speed,
        rotation: Math.random() * Math.PI * 2,
        rotationSpeed: (Math.random() - 0.5) * 2.5,
        vertices: createMeteorVertices(radius)
    });
}

function drawMeteor(meteor) {
    ctx.save();
    ctx.translate(meteor.x, meteor.y);

    // Subtle fiery trail opposite to movement direction
    const trailLength = meteor.radius * 1.8;
    const speed = Math.hypot(meteor.vx, meteor.vy) || 1;
    const trailX = -(meteor.vx / speed) * trailLength;
    const trailY = -(meteor.vy / speed) * trailLength;

    const trailGradient = ctx.createLinearGradient(0, 0, trailX, trailY);
    trailGradient.addColorStop(0, 'rgba(255, 140, 40, 0.75)');
    trailGradient.addColorStop(1, 'rgba(255, 60, 0, 0)');

    ctx.strokeStyle = trailGradient;
    ctx.lineWidth = meteor.radius * 0.9;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(trailX, trailY);
    ctx.stroke();

    // Rotate rocky meteor body
    ctx.rotate(meteor.rotation);

    ctx.fillStyle = '#6e4e3a';
    ctx.strokeStyle = '#ff944d';
    ctx.lineWidth = 2;

    ctx.beginPath();
    meteor.vertices.forEach((v, index) => {
        if (index === 0) {
            ctx.moveTo(v.x, v.y);
        } else {
            ctx.lineTo(v.x, v.y);
        }
    });
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Inner crater detail
    ctx.fillStyle = '#4a3224';
    ctx.beginPath();
    ctx.arc(-meteor.radius * 0.25, -meteor.radius * 0.15, meteor.radius * 0.28, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
}

function update(deltaTime) {
    const dt = Math.min(deltaTime, 50) / 1000;

    spawnTimer += deltaTime;
    if (spawnTimer >= METEOR_SPAWN_INTERVAL) {
        spawnMeteor();
        spawnTimer = 0;
    }

    for (let i = meteors.length - 1; i >= 0; i--) {
        const meteor = meteors[i];
        meteor.x += meteor.vx * dt;
        meteor.y += meteor.vy * dt;
        meteor.rotation += meteor.rotationSpeed * dt;

        // Remove meteor once it reaches the defense zone
        if (meteor.y + meteor.radius >= meteor.targetY) {
            meteors.splice(i, 1);
        }
    }
}

function draw() {
    ctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    drawBattlefieldBackground();

    for (const meteor of meteors) {
        drawMeteor(meteor);
    }

    drawDefenseZone();
    drawBattlefieldBoundaries();
}

function gameLoop(timestamp) {
    const deltaTime = timestamp - lastTime;
    lastTime = timestamp;

    update(deltaTime);
    draw();

    requestAnimationFrame(gameLoop);
}

function initGame() {
    canvas.width = CANVAS_WIDTH;
    canvas.height = CANVAS_HEIGHT;

    configureCanvasProperties();
    stars = createStars(80);
    meteors = [];
    for (let i = 0; i < 3; i++) {
        spawnMeteor();
    }
    lastTime = performance.now();

    requestAnimationFrame(gameLoop);
}

initGame();
