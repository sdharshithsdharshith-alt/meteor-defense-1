const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

const CANVAS_WIDTH = 800;
const CANVAS_HEIGHT = 600;

let lastTime = 0;
let stars = [];

function createStars(count) {
    const generated = [];
    for (let i = 0; i < count; i++) {
        generated.push({
            x: Math.random() * CANVAS_WIDTH,
            y: Math.random() * (CANVAS_HEIGHT - 80),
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
    ctx.font = '16px Arial, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
}

function drawBattlefieldBackground() {
    // Deep space sky gradient
    const skyGradient = ctx.createLinearGradient(0, 0, 0, CANVAS_HEIGHT);
    skyGradient.addColorStop(0, '#070b19');
    skyGradient.addColorStop(0.75, '#101935');
    skyGradient.addColorStop(1, '#1a2342');

    ctx.fillStyle = skyGradient;
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

    // Distant stars
    for (const star of stars) {
        ctx.fillStyle = `rgba(255, 255, 255, ${star.alpha})`;
        ctx.beginPath();
        ctx.arc(star.x, star.y, star.radius, 0, Math.PI * 2);
        ctx.fill();
    }

    // Ground defense zone
    const groundY = CANVAS_HEIGHT - 60;
    ctx.fillStyle = '#1d273b';
    ctx.fillRect(0, groundY, CANVAS_WIDTH, 60);

    ctx.strokeStyle = '#3b4d70';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, groundY);
    ctx.lineTo(CANVAS_WIDTH, groundY);
    ctx.stroke();
}

function update(deltaTime) {
    // Game state updates will go here
}

function draw() {
    ctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    drawBattlefieldBackground();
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
    lastTime = performance.now();

    requestAnimationFrame(gameLoop);
}

initGame();
