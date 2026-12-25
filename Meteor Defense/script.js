const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

const CANVAS_WIDTH = 800;
const CANVAS_HEIGHT = 600;

const BATTLEFIELD_PADDING = 16;
const DEFENSE_ZONE_HEIGHT = 84;
const DEFENSE_ZONE_Y = CANVAS_HEIGHT - DEFENSE_ZONE_HEIGHT - BATTLEFIELD_PADDING;
const DEFENSE_SLOT_COUNT = 6;

const PROTECTED_AREA = {
    x: BATTLEFIELD_PADDING,
    y: DEFENSE_ZONE_Y,
    width: CANVAS_WIDTH - BATTLEFIELD_PADDING * 2,
    height: DEFENSE_ZONE_HEIGHT
};

const GAME_STATES = {
    MENU: 'menu',
    PLAYING: 'playing',
    PAUSED: 'paused',
    WON: 'won',
    LOST: 'lost'
};

const LEVELS = {
    1: {
        level: 1,
        durationSeconds: 60,
        initialCredits: 175,
        maxMeteors: 8,
        spawnInterval: 2000,
        objectiveTarget: 5,
        hasSwitches: false
    },
    2: {
        level: 2,
        durationSeconds: 55,
        initialCredits: 100,
        maxMeteors: 12,
        spawnInterval: 1400,
        objectiveTarget: 8,
        hasSwitches: true
    }
};

const LEVEL_CONFIG = { ...LEVELS[1] };

const WAVE_CONFIGS = [
    { wave: 1, meteorCount: 3, spawnInterval: 1800, speedBoost: 0 },
    { wave: 2, meteorCount: 5, spawnInterval: 1400, speedBoost: 15 },
    { wave: 3, meteorCount: 7, spawnInterval: 1100, speedBoost: 30 }
];

const LEVEL_1_STARTER_METEORS = [
    { startX: 160, targetSlotIndex: 0, speed: 65, radius: 18 },
    { startX: 400, targetSlotIndex: 2, speed: 70, radius: 20 },
    { startX: 640, targetSlotIndex: 5, speed: 65, radius: 18 }
];

const LEVEL_2_STARTER_METEORS = [
    { startX: 80, targetSlotIndex: 4, speed: 95, radius: 18 },
    { startX: 720, targetSlotIndex: 1, speed: 95, radius: 18 },
    { startX: 400, targetSlotIndex: 3, speed: 105, radius: 22 }
];

const DEFENSE_COSTS = {
    turret: 50,
    laser: 100,
    shield: 75
};

let lastTime = 0;
let stars = [];
let meteors = [];
let defenseSlots = [];
let defenseUnits = [];
let environmentalSwitches = [];
let placementFeedbacks = [];
let interceptionEffects = [];
let selectedDefenseType = 'turret';
let hoveredSlotIndex = -1;
let score = 0;
let baseHealth = 100;
let impactCount = 0;
let protectedAreaFlash = 0;
let currentLevel = 1;
let level2Unlocked = false;
let currentWave = 1;
let waveMeteorsSpawned = 0;
let credits = LEVEL_CONFIG.initialCredits;
let creditsSpent = 0;
let timeRemaining = LEVEL_CONFIG.durationSeconds;
let meteorsSpawned = 0;
let meteorsIntercepted = 0;
let defensesPlacedByPlayer = 0;
let switchesToggledByPlayer = 0;
let gameState = GAME_STATES.PLAYING;
let spawnTimer = 0;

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
    if (currentLevel >= 2) {
        skyGradient.addColorStop(0, '#140819');
        skyGradient.addColorStop(0.75, '#1f1233');
        skyGradient.addColorStop(1, '#261a42');
    } else {
        skyGradient.addColorStop(0, '#070b19');
        skyGradient.addColorStop(0.75, '#101935');
        skyGradient.addColorStop(1, '#1a2342');
    }

    ctx.fillStyle = skyGradient;
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

    // Subtle tactical grid for Level 2 battlefield layout
    if (currentLevel >= 2) {
        ctx.save();
        ctx.strokeStyle = 'rgba(124, 196, 255, 0.06)';
        ctx.lineWidth = 1;
        for (let x = BATTLEFIELD_PADDING + 80; x < CANVAS_WIDTH - BATTLEFIELD_PADDING; x += 80) {
            ctx.beginPath();
            ctx.moveTo(x, BATTLEFIELD_PADDING);
            ctx.lineTo(x, DEFENSE_ZONE_Y);
            ctx.stroke();
        }
        ctx.restore();
    }

    // Distant stars in the central meteor activity zone (with subtle twinkle)
    const twinkleTime = performance.now() * 0.002;
    for (let i = 0; i < stars.length; i++) {
        const star = stars[i];
        const alpha = Math.max(0.25, Math.min(1, star.alpha + Math.sin(twinkleTime + i) * 0.15));
        ctx.fillStyle = `rgba(255, 255, 255, ${alpha})`;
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
function createDefenseSlots() {
    const zoneX = BATTLEFIELD_PADDING;
    const zoneWidth = CANVAS_WIDTH - BATTLEFIELD_PADDING * 2;

    // Designated defense placement & protected target area
    ctx.fillStyle = protectedAreaFlash > 0 ? 'rgba(180, 40, 50, 0.45)' : 'rgba(26, 39, 68, 0.85)';
    ctx.fillRect(PROTECTED_AREA.x, PROTECTED_AREA.y, PROTECTED_AREA.width, PROTECTED_AREA.height);

    // Top boundary separating meteor airspace from protected area
    ctx.strokeStyle = protectedAreaFlash > 0 ? '#ff6b6b' : '#4e73b8';
    ctx.lineWidth = protectedAreaFlash > 0 ? 3 : 2;
    ctx.beginPath();
    ctx.moveTo(PROTECTED_AREA.x, PROTECTED_AREA.y);
    ctx.lineTo(PROTECTED_AREA.x + PROTECTED_AREA.width, PROTECTED_AREA.y);
    ctx.stroke();

    // Protected area status label
    ctx.fillStyle = baseHealth > 50 ? '#8ea4cc' : '#ff6b6b';
    ctx.font = 'bold 10px Segoe UI, Arial, sans-serif';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'top';
    ctx.fillText(
        `PROTECTED ZONE  |  HP: ${Math.max(0, baseHealth)}%  |  IMPACTS: ${impactCount}`,
        PROTECTED_AREA.x + PROTECTED_AREA.width - 10,
        PROTECTED_AREA.y + 5
    );

    // Defense placement slots
    for (const slot of defenseSlots) {
        const isHovered = slot.index === hoveredSlotIndex;
        const isRecommended = !slot.occupied && slot.recommended;

        if (slot.occupied) {
            ctx.fillStyle = isHovered ? '#213660' : '#19294a';
            ctx.strokeStyle = isHovered ? '#7cc4ff' : '#6c93d6';
        } else if (isRecommended) {
            ctx.fillStyle = isHovered ? '#332b18' : '#262015';
            ctx.strokeStyle = isHovered ? '#ffd166' : '#ffbe3d';
        } else {
            ctx.fillStyle = isHovered ? '#1d3258' : '#14203b';
            ctx.strokeStyle = isHovered ? '#4deeea' : '#4a6ba8';
        }

        ctx.fillRect(slot.x, slot.y, slot.width, slot.height);
        ctx.lineWidth = isHovered || isRecommended ? 2 : 1.5;
        ctx.strokeRect(slot.x, slot.y, slot.width, slot.height);

        if (!slot.occupied) {
            if (isHovered) {
                // Ghost preview of the selected defense unit
                ctx.save();
                ctx.globalAlpha = 0.45;
                drawDefenseUnit(createDefenseUnit(selectedDefenseType, slot));
                ctx.restore();
            } else {
                ctx.fillStyle = isRecommended ? '#ffd166' : '#6f8ec4';
                ctx.font = '11px Segoe UI, Arial, sans-serif';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText(
                    isRecommended ? 'INTERCEPT' : `SLOT ${slot.index + 1}`,
                    slot.centerX,
                    slot.centerY
                );
            }
        }
    }
}

function createEnvironmentalSwitches() {
    return [
        {
            id: 'slow_field',
            label: 'SLOW',
            x: BATTLEFIELD_PADDING + 42,
            y: DEFENSE_ZONE_Y - 46,
            radius: 18,
            active: false
        },
        {
            id: 'barrier_boost',
            label: 'BARRIER',
            x: CANVAS_WIDTH - BATTLEFIELD_PADDING - 42,
            y: DEFENSE_ZONE_Y - 46,
            radius: 18,
            active: false
        }
    ];
}

function isSwitchActive(id) {
    return currentLevel >= 2 && environmentalSwitches.some((sw) => sw.id === id && sw.active);
}

function drawEnvironmentalEffects() {
    if (currentLevel < 2) return;

    if (isSwitchActive('slow_field')) {
        ctx.save();
        ctx.fillStyle = 'rgba(77, 238, 234, 0.08)';
        ctx.fillRect(
            BATTLEFIELD_PADDING,
            BATTLEFIELD_PADDING,
            CANVAS_WIDTH - BATTLEFIELD_PADDING * 2,
            DEFENSE_ZONE_Y - BATTLEFIELD_PADDING
        );
        ctx.restore();
    }

    if (isSwitchActive('barrier_boost')) {
        ctx.save();
        ctx.strokeStyle = 'rgba(124, 196, 255, 0.85)';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(BATTLEFIELD_PADDING, DEFENSE_ZONE_Y - 4);
        ctx.lineTo(CANVAS_WIDTH - BATTLEFIELD_PADDING, DEFENSE_ZONE_Y - 4);
        ctx.stroke();
        ctx.restore();
    }
}

function drawEnvironmentalSwitches() {
    if (currentLevel < 2) return;

    for (const sw of environmentalSwitches) {
        ctx.save();
        ctx.translate(sw.x, sw.y);

        // Outer glow when active
        if (sw.active) {
            ctx.fillStyle = 'rgba(77, 238, 234, 0.25)';
            ctx.beginPath();
            ctx.arc(0, 0, sw.radius + 6, 0, Math.PI * 2);
            ctx.fill();
        }

        ctx.fillStyle = sw.active ? '#1d4d5e' : '#18223b';
        ctx.strokeStyle = sw.active ? '#4deeea' : '#526899';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, sw.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = sw.active ? '#4deeea' : '#8ea4cc';
        ctx.font = 'bold 10px Segoe UI, Arial, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(sw.label, 0, 0);

        ctx.restore();
    }
}
function createDefenseSlots() {
    const zoneX = BATTLEFIELD_PADDING;
    const zoneWidth = CANVAS_WIDTH - BATTLEFIELD_PADDING * 2;
    const slotWidth = 76;
    const slotHeight = 46;
    const spacing = (zoneWidth - DEFENSE_SLOT_COUNT * slotWidth) / (DEFENSE_SLOT_COUNT + 1);
    const slotY = DEFENSE_ZONE_Y + (DEFENSE_ZONE_HEIGHT - slotHeight) / 2;

    const slots = [];
    for (let i = 0; i < DEFENSE_SLOT_COUNT; i++) {
        const x = zoneX + spacing + i * (slotWidth + spacing);
        slots.push({
            index: i,
            x,
            y: slotY,
            width: slotWidth,
            height: slotHeight,
            centerX: x + slotWidth / 2,
            centerY: slotY + slotHeight / 2,
            occupied: false,
            recommended: false
        });
    }
    return slots;
}

function updateRecommendedSlots() {
    for (const slot of defenseSlots) {
        slot.recommended = false;
        for (const meteor of meteors) {
            if (!meteor.trajectory) continue;
            const distToSlot = Math.abs(meteor.trajectory.endX - slot.centerX);
            if (distToSlot <= slot.width * 0.85) {
                slot.recommended = true;
                break;
            }
        }
    }
}

function addPlacementFeedback(text, x, y, color = '#4deeea') {
    placementFeedbacks.push({
        text,
        x,
        y,
        color,
        life: 1.2 // seconds
    });
}

function drawPlacementFeedbacks() {
    for (const fb of placementFeedbacks) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, fb.life));
        ctx.fillStyle = fb.color;
        ctx.font = 'bold 12px Segoe UI, Arial, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        ctx.fillText(fb.text, fb.x, fb.y);
        ctx.restore();
    }
}

function createDefenseUnit(type, slot) {
    const cooldownDuration = type === 'laser' ? 0.8 : type === 'turret' ? 1.1 : 1.5;
    return {
        type,
        slotIndex: slot.index,
        x: slot.centerX,
        y: slot.centerY,
        active: true,
        state: 'active', // 'idle' | 'active' | 'cooldown' | 'disabled'
        angle: -Math.PI / 2,
        range: type === 'laser' ? 240 : type === 'turret' ? 180 : 120,
        cooldownDuration,
        cooldownTimer: 0
    };
}

function placeDefenseUnit(type, slotIndex, isFree = false) {
    const slot = defenseSlots[slotIndex];
    if (!slot || slot.occupied) return null;

    const cost = DEFENSE_COSTS[type] ?? 50;
    if (!isFree && credits < cost) {
        addPlacementFeedback('INSUFFICIENT CREDITS!', slot.centerX, slot.y - 6, '#ff6b6b');
        return null;
    }

    if (!isFree) {
        credits -= cost;
        creditsSpent += cost;
        defensesPlacedByPlayer += 1;
        updateCreditsHUD();
        if (credits < 50) {
            addPlacementFeedback('LOW CREDITS!', slot.centerX, slot.y - 24, '#ffd166');
        }
    }

    const unit = createDefenseUnit(type, slot);
    slot.occupied = true;
    defenseUnits.push(unit);

    if (!isFree && defensesPlacedByPlayer === 1) {
        addPlacementFeedback('GREAT! DEFENSES AUTO-INTERCEPT IN RANGE', slot.centerX, slot.y - 6, '#4deeea');
    } else if (slot.recommended) {
        addPlacementFeedback('EFFECTIVE POSITION!', slot.centerX, slot.y - 6, '#4deeea');
    } else {
        addPlacementFeedback('DEFENSE PLACED', slot.centerX, slot.y - 6, '#7cc4ff');
    }

    updateActiveDefensesHUD();
    return unit;
}

function getDefenseStateColors(unit) {
    if (!unit.active || unit.state === 'disabled') {
        return { base: '#3d4659', accent: '#6b768c', glow: 'rgba(107, 118, 140, 0.2)' };
    }
    if (unit.state === 'cooldown') {
        return { base: '#4a3d28', accent: '#f0ad4e', glow: 'rgba(240, 173, 78, 0.35)' };
    }
    if (unit.state === 'idle') {
        return { base: '#27426b', accent: '#7cc4ff', glow: 'rgba(124, 196, 255, 0.25)' };
    }
    // 'active'
    return { base: '#244f7a', accent: '#4deeea', glow: 'rgba(77, 238, 234, 0.45)' };
}

function drawDefenseUnit(unit) {
    const colors = getDefenseStateColors(unit);

    ctx.save();
    ctx.translate(unit.x, unit.y);

    // Activation glow
    ctx.fillStyle = colors.glow;
    ctx.beginPath();
    ctx.arc(0, 0, 20, 0, Math.PI * 2);
    ctx.fill();

    // Active engagement ring when a meteor is in range
    if (unit.active && unit.state === 'active') {
        const pulse = 24 + Math.sin(performance.now() * 0.008) * 2.5;
        ctx.strokeStyle = 'rgba(77, 238, 234, 0.45)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(0, 0, pulse, 0, Math.PI * 2);
        ctx.stroke();
    }

    // Base platform
    ctx.fillStyle = colors.base;
    ctx.strokeStyle = colors.accent;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    if (unit.type === 'turret') {
        ctx.rotate(unit.angle);
        ctx.fillStyle = colors.accent;
        ctx.fillRect(0, -3, 18, 6);
        ctx.beginPath();
        ctx.arc(0, 0, 6, 0, Math.PI * 2);
        ctx.fill();
    } else if (unit.type === 'laser') {
        ctx.rotate(unit.angle);
        ctx.strokeStyle = colors.accent;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(0, -4);
        ctx.lineTo(18, -4);
        ctx.moveTo(0, 4);
        ctx.lineTo(18, 4);
        ctx.stroke();
    } else if (unit.type === 'shield') {
        ctx.strokeStyle = colors.accent;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, 0, 18, Math.PI * 1.1, Math.PI * 1.9);
        ctx.stroke();
    }

    ctx.restore();
}

function getBattlefieldPosition(event) {
    const rect = canvas.getBoundingClientRect();
    return {
        x: (event.clientX - rect.left) * (CANVAS_WIDTH / rect.width),
        y: (event.clientY - rect.top) * (CANVAS_HEIGHT / rect.height)
    };
}

function isWithinBattlefield(x, y) {
    return (
        x >= BATTLEFIELD_PADDING &&
        x <= CANVAS_WIDTH - BATTLEFIELD_PADDING &&
        y >= BATTLEFIELD_PADDING &&
        y <= CANVAS_HEIGHT - BATTLEFIELD_PADDING
    );
}

function findSlotAtPosition(x, y) {
    return defenseSlots.find(
        (slot) =>
            x >= slot.x &&
            x <= slot.x + slot.width &&
            y >= slot.y &&
            y <= slot.y + slot.height
    ) || null;
}

function setupDefenseInteraction() {
    const defenseButtons = document.querySelectorAll('.defense-btn');
    defenseButtons.forEach((btn) => {
        btn.addEventListener('click', () => {
            defenseButtons.forEach((b) => b.classList.remove('active'));
            btn.classList.add('active');
            selectedDefenseType = btn.dataset.defense;
        });
    });

    const startBtn = document.getElementById('startBtn');
    if (startBtn) {
        startBtn.addEventListener('click', () => resetLevel(currentLevel));
    }

    const restartBtn = document.getElementById('restartBtn');
    if (restartBtn) {
        restartBtn.addEventListener('click', () => resetLevel(currentLevel));
    }

    const nextLevelBtn = document.getElementById('nextLevelBtn');
    if (nextLevelBtn) {
        nextLevelBtn.addEventListener('click', () => {
            transitionToLevel(2);
        });
    }

    const overlayNextBtn = document.getElementById('overlayNextBtn');
    if (overlayNextBtn) {
        overlayNextBtn.addEventListener('click', () => {
            transitionToLevel(2);
        });
    }

    const overlayRestartBtn = document.getElementById('overlayRestartBtn');
    if (overlayRestartBtn) {
        overlayRestartBtn.addEventListener('click', () => {
            resetLevel(currentLevel);
        });
    }

    const pauseBtn = document.getElementById('pauseBtn');
    if (pauseBtn) {
        pauseBtn.addEventListener('click', () => {
            if (gameState === GAME_STATES.PLAYING) {
                setGameState(GAME_STATES.PAUSED);
            } else if (gameState === GAME_STATES.PAUSED) {
                setGameState(GAME_STATES.PLAYING);
            }
        });
    }

    canvas.addEventListener('mousemove', (event) => {
        if (gameState !== GAME_STATES.PLAYING) {
            hoveredSlotIndex = -1;
            canvas.style.cursor = 'default';
            return;
        }
        const pos = getBattlefieldPosition(event);
        if (!isWithinBattlefield(pos.x, pos.y)) {
            hoveredSlotIndex = -1;
            canvas.style.cursor = 'default';
            return;
        }

        const slot = findSlotAtPosition(pos.x, pos.y);
        hoveredSlotIndex = slot ? slot.index : -1;
        canvas.style.cursor = slot ? 'pointer' : 'default';
    });

    canvas.addEventListener('mouseleave', () => {
        hoveredSlotIndex = -1;
        canvas.style.cursor = 'default';
    });

    canvas.addEventListener('click', (event) => {
        if (gameState !== GAME_STATES.PLAYING) return;

        const pos = getBattlefieldPosition(event);
        if (!isWithinBattlefield(pos.x, pos.y)) return;

        if (currentLevel >= 2) {
            for (const sw of environmentalSwitches) {
                if (Math.hypot(pos.x - sw.x, pos.y - sw.y) <= sw.radius) {
                    sw.active = !sw.active;
                    switchesToggledByPlayer += 1;
                    addPlacementFeedback(
                        `${sw.label} ${sw.active ? 'ON' : 'OFF'}!`,
                        sw.x,
                        sw.y - 24,
                        sw.active ? '#4deeea' : '#8ea4cc'
                    );
                    return;
                }
            }
        }

        const slot = findSlotAtPosition(pos.x, pos.y);
        if (!slot) return;

        if (!slot.occupied) {
            placeDefenseUnit(selectedDefenseType, slot.index);
        } else {
            const unit = defenseUnits.find((u) => u.slotIndex === slot.index);
            if (unit) {
                unit.active = !unit.active;
                unit.state = unit.active ? 'active' : 'disabled';
                updateActiveDefensesHUD();
            }
        }
    });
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

function spawnMeteor(preset = null) {
    const radius = preset ? preset.radius : 14 + Math.random() * 14;
    const minX = BATTLEFIELD_PADDING + radius;
    const maxX = CANVAS_WIDTH - BATTLEFIELD_PADDING - radius;

    let startX = preset ? preset.startX : minX + Math.random() * (maxX - minX);
    let startY = BATTLEFIELD_PADDING - radius;

    // Level 2 introduces upper-flank spawning positions for steeper diagonal trajectories
    if (!preset && currentLevel >= 2 && Math.random() < 0.4) {
        const fromLeft = Math.random() < 0.5;
        startX = fromLeft ? BATTLEFIELD_PADDING - radius : CANVAS_WIDTH - BATTLEFIELD_PADDING + radius;
        startY = BATTLEFIELD_PADDING + 30 + Math.random() * 120;
    }

    const targetSlot = preset && defenseSlots[preset.targetSlotIndex];
    const targetX = targetSlot ? targetSlot.centerX : minX + Math.random() * (maxX - minX);
    const targetY = DEFENSE_ZONE_Y;

    const dx = targetX - startX;
    const dy = targetY - startY;
    const distance = Math.hypot(dx, dy);
    const waveConfig = WAVE_CONFIGS[Math.min(currentWave - 1, WAVE_CONFIGS.length - 1)];
    const speed = preset
        ? preset.speed
        : 65 + Math.random() * 45 + waveConfig.speedBoost; // pixels per second

    const meteor = {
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
        vertices: createMeteorVertices(radius),
        trajectory: null,
        intercepted: false
    };
    meteor.trajectory = calculateTrajectory(meteor);
    meteors.push(meteor);
    meteorsSpawned += 1;
    waveMeteorsSpawned += 1;
}

function startNextWave() {
    if (currentWave >= WAVE_CONFIGS.length) return;
    currentWave += 1;
    waveMeteorsSpawned = 0;
    spawnTimer = 0;
    updateWaveHUD();
    addPlacementFeedback(`WAVE ${currentWave} INCOMING!`, CANVAS_WIDTH / 2, BATTLEFIELD_PADDING + 52, '#ffd166');
}

function calculateTrajectory(meteor) {
    const speedFactor = isSwitchActive('slow_field') ? 0.55 : 1;
    const effectiveVx = meteor.vx * speedFactor;
    const effectiveVy = meteor.vy * speedFactor;
    const speed = Math.hypot(effectiveVx, effectiveVy) || 1;
    const dirX = effectiveVx / speed;
    const dirY = effectiveVy / speed;

    const impactY = isSwitchActive('barrier_boost') ? DEFENSE_ZONE_Y - 4 : DEFENSE_ZONE_Y;
    const remainingY = Math.max(0, impactY - meteor.y);
    const timeToImpact = dirY > 0 ? remainingY / effectiveVy : 0;
    const predictedX = meteor.x + effectiveVx * timeToImpact;

    return {
        startX: meteor.x,
        startY: meteor.y,
        endX: predictedX,
        endY: impactY,
        dirX,
        dirY,
        timeToImpact,
        slowed: isSwitchActive('slow_field'),
        barrierActive: isSwitchActive('barrier_boost')
    };
}

function drawTrajectory(meteor) {
    const traj = meteor.trajectory;
    if (!traj) return;

    ctx.save();

    const lineColor = traj.slowed ? 'rgba(77, 238, 234, 0.65)' : 'rgba(255, 110, 80, 0.55)';
    const markerColor = traj.barrierActive ? 'rgba(124, 196, 255, 0.9)' : 'rgba(255, 90, 60, 0.85)';

    // Dashed prediction line from meteor to predicted impact point
    ctx.strokeStyle = lineColor;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(traj.startX, traj.startY);
    ctx.lineTo(traj.endX, traj.endY);
    ctx.stroke();

    // Clear impact marker at the defense zone / barrier boundary
    ctx.setLineDash([]);
    ctx.strokeStyle = markerColor;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(traj.endX, traj.endY, 6, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = traj.barrierActive ? 'rgba(124, 196, 255, 0.45)' : 'rgba(255, 90, 60, 0.45)';
    ctx.beginPath();
    ctx.arc(traj.endX, traj.endY, 3, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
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

function addInterceptionEffect(unit, meteor) {
    interceptionEffects.push({
        startX: unit.x,
        startY: unit.y,
        endX: meteor.x,
        endY: meteor.y,
        color: unit.type === 'laser' ? '#ff5c8a' : unit.type === 'shield' ? '#4deeea' : '#ffd166',
        life: 0.22
    });
}

function drawInterceptionEffects() {
    for (const fx of interceptionEffects) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, fx.life / 0.22);

        // Interception beam
        ctx.strokeStyle = fx.color;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(fx.startX, fx.startY);
        ctx.lineTo(fx.endX, fx.endY);
        ctx.stroke();

        // Impact flash
        ctx.beginPath();
        ctx.arc(fx.endX, fx.endY, 12 * (1 - fx.life / 0.22) + 4, 0, Math.PI * 2);
        ctx.stroke();

        ctx.restore();
    }
}

function updateDefenseActivation(dt) {
    for (const unit of defenseUnits) {
        if (!unit.active) {
            unit.state = 'disabled';
            continue;
        }

        if (unit.cooldownTimer > 0) {
            unit.cooldownTimer = Math.max(0, unit.cooldownTimer - dt);
            unit.state = unit.cooldownTimer > 0 ? 'cooldown' : 'idle';
            continue;
        }

        const meteorInRange = meteors.some(
            (meteor) => Math.hypot(meteor.x - unit.x, meteor.y - unit.y) <= unit.range + meteor.radius
        );

        unit.state = meteorInRange ? 'active' : 'idle';
    }
}

function updateScoreHUD() {
    const scoreEl = document.getElementById('scoreValue');
    if (scoreEl) {
        scoreEl.textContent = score;
    }
}

function updateCreditsHUD() {
    const creditsEl = document.getElementById('creditsValue');
    if (creditsEl) {
        creditsEl.textContent = credits;
        creditsEl.classList.toggle('low-credits', credits < 50);
    }
}

function updateHealthHUD() {
    const healthEl = document.getElementById('healthValue');
    if (healthEl) {
        healthEl.textContent = `${Math.max(0, baseHealth)}%`;
    }
}

function updateWaveHUD() {
    const levelEl = document.getElementById('levelValue');
    if (levelEl) {
        levelEl.textContent = currentLevel;
    }
    const waveEl = document.getElementById('waveValue');
    if (waveEl) {
        waveEl.textContent = `${currentWave}/${WAVE_CONFIGS.length}`;
    }
}

function updateRemainingMeteorsHUD() {
    const meteorsEl = document.getElementById('meteorsLeftValue');
    if (meteorsEl) {
        meteorsEl.textContent = Math.max(0, LEVEL_CONFIG.objectiveTarget - meteorsIntercepted);
    }
}

function updateActiveDefensesHUD() {
    const activeEl = document.getElementById('activeDefensesValue');
    if (activeEl) {
        activeEl.textContent = defenseUnits.filter((u) => u.active).length;
    }
}

function setNextLevelButtonVisible(visible) {
    const nextBtn = document.getElementById('nextLevelBtn');
    if (nextBtn) {
        nextBtn.hidden = !visible;
    }
}

function updateTimerHUD() {
    const timerEl = document.getElementById('timerValue');
    if (!timerEl) return;

    const totalSeconds = Math.max(0, Math.ceil(timeRemaining));
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    timerEl.textContent = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

function setGameState(nextState) {
    gameState = nextState;

    if (gameState === GAME_STATES.WON && currentLevel === 1) {
        level2Unlocked = true;
    }

    const pauseBtn = document.getElementById('pauseBtn');
    if (pauseBtn) {
        pauseBtn.textContent = gameState === GAME_STATES.PAUSED ? 'Resume' : 'Pause';
        pauseBtn.disabled = gameState === GAME_STATES.WON || gameState === GAME_STATES.LOST || gameState === GAME_STATES.MENU;
    }

    setNextLevelButtonVisible(gameState === GAME_STATES.WON && currentLevel === 1 && level2Unlocked);
    updateResultOverlay();
}

function transitionToLevel(levelNumber) {
    if (levelNumber === 2 && !level2Unlocked) return;
    resetLevel(levelNumber);
}

function updateResultOverlay() {
    const overlay = document.getElementById('resultOverlay');
    if (!overlay) return;

    const isResult = gameState === GAME_STATES.WON || gameState === GAME_STATES.LOST;
    overlay.hidden = !isResult;
    if (!isResult) return;

    const card = overlay.querySelector('.result-card');
    const titleEl = document.getElementById('resultTitle');
    const msgEl = document.getElementById('resultMessage');
    const scoreEl = document.getElementById('resultScore');
    const nextBtn = document.getElementById('overlayNextBtn');

    const won = gameState === GAME_STATES.WON;
    if (card) card.classList.toggle('lost', !won);
    if (titleEl) titleEl.textContent = won ? `LEVEL ${currentLevel} COMPLETE!` : 'DEFENSE FAILED!';
    if (msgEl) {
        msgEl.textContent = won
            ? (currentLevel === 1
                ? 'Objective achieved! Ready for Level 2.'
                : 'All waves cleared! Great strategic defense.')
            : (baseHealth <= 0
                ? 'Reason: Your protected area was destroyed by meteor impacts.'
                : 'Reason: Time expired before intercepting enough meteors.');
    }
    if (scoreEl) scoreEl.textContent = score;
    if (nextBtn) nextBtn.hidden = !(won && currentLevel === 1);
}

function resetLevel(level = currentLevel) {
    const config = LEVELS[level] || LEVELS[1];
    Object.assign(LEVEL_CONFIG, config);

    currentLevel = config.level;
    currentWave = 1;
    waveMeteorsSpawned = 0;
    score = level === 1 ? 0 : score;
    baseHealth = 100;
    impactCount = 0;
    protectedAreaFlash = 0;
    credits = config.initialCredits;
    creditsSpent = 0;
    timeRemaining = config.durationSeconds;

    meteorsSpawned = 0;
    meteorsIntercepted = 0;
    defensesPlacedByPlayer = 0;
    switchesToggledByPlayer = 0;
    setGameState(GAME_STATES.PLAYING);

    updateScoreHUD();
    updateHealthHUD();
    updateCreditsHUD();
    updateTimerHUD();
    updateWaveHUD();
    updateRemainingMeteorsHUD();
    updateActiveDefensesHUD();

    meteors = [];
    interceptionEffects = [];
    placementFeedbacks = [];
    spawnTimer = 0;

    // Clear previous defense placements and restore original level defenses
    defenseUnits = [];
    for (const slot of defenseSlots) {
        slot.occupied = false;
        slot.recommended = false;
    }
    if (level === 1) {
        placeDefenseUnit('turret', 1, true);
        placeDefenseUnit('shield', 4, true);
    }
    updateActiveDefensesHUD();

    environmentalSwitches = level >= 2 ? createEnvironmentalSwitches() : [];

    const starterMeteors = level >= 2 ? LEVEL_2_STARTER_METEORS : LEVEL_1_STARTER_METEORS;
    for (const preset of starterMeteors) {
        spawnMeteor(preset);
    }
}

function checkCollisions() {
    for (const unit of defenseUnits) {
        if (!unit.active || unit.state !== 'active' || unit.cooldownTimer > 0) {
            continue;
        }

        for (let i = meteors.length - 1; i >= 0; i--) {
            const meteor = meteors[i];
            if (meteor.intercepted) continue;

            const distance = Math.hypot(meteor.x - unit.x, meteor.y - unit.y);

            if (distance <= unit.range + meteor.radius) {
                meteor.intercepted = true;
                unit.angle = Math.atan2(meteor.y - unit.y, meteor.x - unit.x);
                addInterceptionEffect(unit, meteor);
                meteors.splice(i, 1);

                unit.cooldownTimer = unit.cooldownDuration;
                unit.state = 'cooldown';

                score += 10;
                meteorsIntercepted += 1;
                updateScoreHUD();
                updateRemainingMeteorsHUD();
                if (meteorsIntercepted >= LEVEL_CONFIG.objectiveTarget) {
                    setGameState(GAME_STATES.WON);
                }
                break;
            }
        }
    }
}

function update(deltaTime) {
    if (gameState !== GAME_STATES.PLAYING) return;

    const dt = Math.min(deltaTime, 50) / 1000;

    if (protectedAreaFlash > 0) {
        protectedAreaFlash = Math.max(0, protectedAreaFlash - dt);
    }

    timeRemaining = Math.max(0, timeRemaining - dt);
    updateTimerHUD();
    if (timeRemaining <= 0) {
        setGameState(meteorsIntercepted >= LEVEL_CONFIG.objectiveTarget ? GAME_STATES.WON : GAME_STATES.LOST);
        return;
    }

    const waveConfig = WAVE_CONFIGS[Math.min(currentWave - 1, WAVE_CONFIGS.length - 1)];
    spawnTimer += deltaTime;
    if (
        spawnTimer >= waveConfig.spawnInterval &&
        waveMeteorsSpawned < waveConfig.meteorCount &&
        meteorsSpawned < LEVEL_CONFIG.maxMeteors
    ) {
        spawnMeteor();
        spawnTimer = 0;
    } else if (
        waveMeteorsSpawned >= waveConfig.meteorCount &&
        meteors.length === 0 &&
        currentWave < WAVE_CONFIGS.length
    ) {
        startNextWave();
    }

    const meteorSpeedFactor = isSwitchActive('slow_field') ? 0.55 : 1;

    for (let i = meteors.length - 1; i >= 0; i--) {
        const meteor = meteors[i];
        meteor.x += meteor.vx * meteorSpeedFactor * dt;
        meteor.y += meteor.vy * meteorSpeedFactor * dt;
        meteor.rotation += meteor.rotationSpeed * dt;
        meteor.trajectory = calculateTrajectory(meteor);

        // Handle meteor impact on the protected area
        const hitsProtectedArea =
            meteor.y + meteor.radius >= PROTECTED_AREA.y &&
            meteor.x >= PROTECTED_AREA.x &&
            meteor.x <= PROTECTED_AREA.x + PROTECTED_AREA.width;

        if (hitsProtectedArea) {
            meteors.splice(i, 1);
            impactCount += 1;
            protectedAreaFlash = 0.35;
            const damage = isSwitchActive('barrier_boost') ? 10 : 25;
            baseHealth = Math.max(0, baseHealth - damage);
            updateHealthHUD();
            addPlacementFeedback(`BASE HIT! -${damage}%`, meteor.x, PROTECTED_AREA.y - 8, '#ff6b6b');

            if (baseHealth <= 0) {
                setGameState(GAME_STATES.LOST);
                return;
            }
        }
    }

    updateRecommendedSlots();
    updateDefenseActivation(dt);
    checkCollisions();

    // Aim active defense units toward the nearest incoming meteor in range
    for (const unit of defenseUnits) {
        if (!unit.active) continue;
        let nearestMeteor = null;
        let nearestDist = unit.range;

        for (const meteor of meteors) {
            const dist = Math.hypot(meteor.x - unit.x, meteor.y - unit.y);
            if (dist <= nearestDist) {
                nearestDist = dist;
                nearestMeteor = meteor;
            }
        }

        if (nearestMeteor) {
            unit.angle = Math.atan2(nearestMeteor.y - unit.y, nearestMeteor.x - unit.x);
        }
    }

    // Update interception visual effects
    for (let i = interceptionEffects.length - 1; i >= 0; i--) {
        interceptionEffects[i].life -= dt;
        if (interceptionEffects[i].life <= 0) {
            interceptionEffects.splice(i, 1);
        }
    }

    // Update floating placement feedback
    for (let i = placementFeedbacks.length - 1; i >= 0; i--) {
        placementFeedbacks[i].y -= 18 * dt;
        placementFeedbacks[i].life -= dt;
        if (placementFeedbacks[i].life <= 0) {
            placementFeedbacks.splice(i, 1);
        }
    }
}

function draw() {
    ctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    drawBattlefieldBackground();
    drawEnvironmentalEffects();

    for (const meteor of meteors) {
        drawTrajectory(meteor);
    }

    for (const meteor of meteors) {
        drawMeteor(meteor);
    }

    drawDefenseZone();
    drawEnvironmentalSwitches();
    drawInterceptionEffects();
    for (const unit of defenseUnits) {
        drawDefenseUnit(unit);
    }
    drawPlacementFeedbacks();
    drawBattlefieldBoundaries();

    // Level 1 objective banner
    ctx.save();
    ctx.fillStyle = 'rgba(16, 23, 43, 0.8)';
    ctx.fillRect(BATTLEFIELD_PADDING + 8, BATTLEFIELD_PADDING + 8, 260, 28);
    ctx.strokeStyle = '#3b5284';
    ctx.lineWidth = 1;
    ctx.strokeRect(BATTLEFIELD_PADDING + 8, BATTLEFIELD_PADDING + 8, 260, 28);

    ctx.fillStyle = '#dbe7ff';
    ctx.font = '12px Segoe UI, Arial, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(
        `Level ${currentLevel} Objective: Intercept ${meteorsIntercepted}/${LEVEL_CONFIG.objectiveTarget} meteors`,
        BATTLEFIELD_PADDING + 18,
        BATTLEFIELD_PADDING + 22
    );
    ctx.restore();

    // Guided gameplay instructions panel
    drawGameplayGuide();

    if (gameState === GAME_STATES.MENU || gameState === GAME_STATES.PAUSED) {
        ctx.save();
        ctx.fillStyle = 'rgba(7, 10, 20, 0.65)';
        ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
        ctx.fillStyle = '#7cc4ff';
        ctx.font = 'bold 30px Segoe UI, Arial, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(
            gameState === GAME_STATES.MENU ? 'METEOR DEFENSE' : 'PAUSED',
            CANVAS_WIDTH / 2,
            CANVAS_HEIGHT / 2 - 12
        );
        ctx.fillStyle = '#dbe7ff';
        ctx.font = '15px Segoe UI, Arial, sans-serif';
        ctx.fillText(
            gameState === GAME_STATES.MENU ? 'Click Start Wave to begin.' : 'Click Resume to continue.',
            CANVAS_WIDTH / 2,
            CANVAS_HEIGHT / 2 + 20
        );
        ctx.restore();
    }
}

function drawGameplayGuide() {
    const panelWidth = 316;
    const panelHeight = 76;
    const panelX = CANVAS_WIDTH - BATTLEFIELD_PADDING - panelWidth - 8;
    const panelY = BATTLEFIELD_PADDING + 8;

    const placedDone = defensesPlacedByPlayer >= 1;
    const switchDone = switchesToggledByPlayer >= 1;
    const interceptDone = meteorsIntercepted >= LEVEL_CONFIG.objectiveTarget;

    ctx.save();
    ctx.fillStyle = 'rgba(16, 23, 43, 0.82)';
    ctx.fillRect(panelX, panelY, panelWidth, panelHeight);
    ctx.strokeStyle = '#3b5284';
    ctx.lineWidth = 1;
    ctx.strokeRect(panelX, panelY, panelWidth, panelHeight);

    ctx.font = 'bold 11px Segoe UI, Arial, sans-serif';
    ctx.fillStyle = '#7cc4ff';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(currentLevel >= 2 ? 'LEVEL 2 STRATEGY' : 'HOW TO PLAY', panelX + 10, panelY + 8);

    ctx.font = '11px Segoe UI, Arial, sans-serif';
    if (currentLevel >= 2) {
        ctx.fillStyle = switchDone ? '#4deeea' : '#ffd166';
        ctx.fillText(
            `${switchDone ? '✓' : '○'} 1. Toggle SLOW / BARRIER switches first`,
            panelX + 10,
            panelY + 25
        );

        ctx.fillStyle = placedDone ? '#4deeea' : '#ffd166';
        ctx.fillText(
            `${placedDone ? '✓' : '○'} 2. Spend 100 credits on INTERCEPT slots`,
            panelX + 10,
            panelY + 41
        );

        ctx.fillStyle = interceptDone ? '#4deeea' : '#dbe7ff';
        ctx.fillText(
            `${interceptDone ? '✓' : '○'} 3. Intercept ${meteorsIntercepted}/${LEVEL_CONFIG.objectiveTarget} multi-angle meteors`,
            panelX + 10,
            panelY + 57
        );
    } else {
        ctx.fillStyle = '#9bb3db';
        ctx.fillText('✓ 1. Follow dashed lines to spot meteor targets', panelX + 10, panelY + 25);

        ctx.fillStyle = placedDone ? '#4deeea' : '#ffd166';
        ctx.fillText(
            `${placedDone ? '✓' : '○'} 2. Click a highlighted INTERCEPT slot to place`,
            panelX + 10,
            panelY + 41
        );

        ctx.fillStyle = interceptDone ? '#4deeea' : '#dbe7ff';
        ctx.fillText(
            `${interceptDone ? '✓' : '○'} 3. Defenses auto-fire in range (${meteorsIntercepted}/${LEVEL_CONFIG.objectiveTarget})`,
            panelX + 10,
            panelY + 57
        );
    }

    ctx.restore();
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
    defenseSlots = createDefenseSlots();
    defenseUnits = [];
    placeDefenseUnit('turret', 1, true);
    placeDefenseUnit('shield', 4, true);
    updateCreditsHUD();
    setupDefenseInteraction();

    score = 0;
    updateScoreHUD();

    meteors = [];
    meteorsSpawned = 0;
    meteorsIntercepted = 0;
    environmentalSwitches = level >= 2 ? createEnvironmentalSwitches() : [];

    for (const preset of LEVEL_1_STARTER_METEORS) {
        spawnMeteor(preset);
    }
    lastTime = performance.now();

    requestAnimationFrame(gameLoop);
}

initGame();
