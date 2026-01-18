const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");
canvas.width = window.innerWidth;
canvas.height = window.innerHeight;

// --- [1] 이미지 리소스 선언 및 프리로드 ---
const knightImg = new Image(); knightImg.src = 'knight.png';
const monsterImg = new Image(); monsterImg.src = 'monster.png';
const swordImages = [];
for (let i = 0; i <= 10; i++) {
    const img = new Image();
    img.src = `sword_${i < 10 ? '0' + i : i}.png`;
    swordImages.push(img);
}

// --- [2] 게임 변수 설정 ---
const world = { width: 5000, height: 5000 };
let camera = { x: 2500, y: 2500 };
let monsters = [], items = [], inventory = [], damageTexts = [], keys = {};
let player = {}, isAttacking = false, attackTimer = 0, isGameOver = false, equippedIndex = 0;
let selectedItemForEnhance = null;
const swordSize = { w: 80, h: 30 };
const modal = document.getElementById("enhanceModal");

// --- [3] 초기화 및 리셋 ---
function initGame() {
    player = { x: 2500, y: 2500, width: 50, height: 50, speed: 5, direction: "right", hp: 10, maxHp: 10, gold: 500 };
    monsters = []; items = []; damageTexts = []; isGameOver = false; equippedIndex = 0;
    inventory = [{ name: "초보자의 검", power: 2, level: 0 }];
    for(let i=0; i<60; i++) spawnMonster();
}

function spawnMonster() {
    monsters.push({
        x: Math.random() * world.width, y: Math.random() * world.height,
        width: 45, height: 45, hp: 6, maxHp: 6, speed: 1.8,
        attackCooldown: 0, alive: true, hasBeenHit: false
    });
}

// --- [4] 전투 시스템 (공격 위치 및 각도) ---
function getSwordTransform() {
    let { x, y, width: w, height: h } = player;
    let angle = 0, posX = x + w/2, posY = y + h/2;

    if (player.direction === "right") { posX = x + w + 30; angle = 0; }
    else if (player.direction === "left") { posX = x - 30; angle = Math.PI; }
    else if (player.direction === "up") { posY = y - 30; angle = -Math.PI / 2; }
    else if (player.direction === "down") { posY = y + h + 30; angle = Math.PI / 2; }

    return { posX, posY, angle };
}

// --- [5] 강화 시스템 (UI 및 로직) ---
function updateForgeUI() {
    const item = selectedItemForEnhance;
    document.getElementById("enhanceLevelText").textContent = `+${item.level}`;
    document.getElementById("swordStatusText").textContent = `공격력: ${item.power}`;
    document.getElementById("successRateText").textContent = `성공 확률: ${Math.max(0, 100 - item.level * 10)}%`;
    document.getElementById("swordImage").src = `sword_${item.level < 10 ? '0'+item.level : item.level}.png`;
}

document.getElementById("enhanceButton").onclick = () => {
    const item = selectedItemForEnhance;
    if (player.gold < 50 || item.level >= 10) return;
    player.gold -= 50;
    if (Math.random() < (1 - item.level * 0.1)) {
        item.level++; item.power += 3;
        document.getElementById("swordFrame").className = "success";
    } else {
        if (item.level > 0) { item.level--; item.power = Math.max(1, item.power - 2); }
        document.getElementById("swordFrame").className = "fail";
    }
    updateForgeUI();
    setTimeout(() => document.getElementById("swordFrame").className = "", 500);
};

// --- [6] 게임 루프 (Update & Draw) ---
function update() {
    if (isGameOver) { if (keys["r"] || keys["R"]) initGame(); return; }
    if (modal.style.display === "block") return;

    if (keys["w"]) { player.y -= player.speed; player.direction = "up"; }
    else if (keys["s"]) { player.y += player.speed; player.direction = "down"; }
    if (keys["a"]) { player.x -= player.speed; player.direction = "left"; }
    else if (keys["d"]) { player.x += player.speed; player.direction = "right"; }

    player.x = Math.max(0, Math.min(player.x, world.width - player.width));
    player.y = Math.max(0, Math.min(player.y, world.height - player.height));

    if (isAttacking) {
        attackTimer--;
        const t = getSwordTransform();
        monsters.forEach(m => {
            let dist = Math.hypot(t.posX - (m.x + m.width/2), t.posY - (m.y + m.height/2));
            if (m.alive && !m.hasBeenHit && dist < 70) {
                m.hp -= inventory[equippedIndex].power; m.hasBeenHit = true;
                damageTexts.push({ x: m.x, y: m.y, val: inventory[equippedIndex].power, life: 30 });
                if (m.hp <= 0) { player.gold += 30; m.alive = false; }
            }
        });
        if (attackTimer <= 0) { isAttacking = false; monsters.forEach(m => m.hasBeenHit = false); }
    }

    monsters.forEach((m, i) => {
        if (!m.alive) { monsters.splice(i, 1); spawnMonster(); return; }
        let dist = Math.hypot(player.x - m.x, player.y - m.y);
        if (dist < 350) {
            let angle = Math.atan2(player.y - m.y, player.x - m.x);
            m.x += Math.cos(angle) * 1.5; m.y += Math.sin(angle) * 1.5;
        }
        if (m.attackCooldown > 0) m.attackCooldown--;
        if (dist < 40 && m.attackCooldown <= 0) {
            player.hp--; m.attackCooldown = 80;
            if(player.hp <= 0) isGameOver = true;
        }
    });

    camera.x += (player.x - canvas.width / 2 - camera.x) * 0.1;
    camera.y += (player.y - canvas.height / 2 - camera.y) * 0.1;
}

function draw() {
    ctx.fillStyle = "#111"; ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.save(); ctx.translate(-camera.x, -camera.y);
    ctx.fillStyle = "#2d4a2d"; ctx.fillRect(0, 0, world.width, world.height);

    monsters.forEach(m => {
        if (monsterImg.complete) ctx.drawImage(monsterImg, m.x, m.y, m.width, m.height);
        ctx.fillStyle = "red"; ctx.fillRect(m.x, m.y-8, (m.hp/6)*m.width, 4);
    });

    if (knightImg.complete) ctx.drawImage(knightImg, player.x, player.y, player.width, player.height);

    if (isAttacking) {
        const t = getSwordTransform();
        const swordImg = swordImages[inventory[equippedIndex].level];
        if (swordImg && swordImg.complete) {
            ctx.save(); ctx.translate(t.posX, t.posY); ctx.rotate(t.angle);
            ctx.drawImage(swordImg, -swordSize.w/2, -swordSize.h/2, swordSize.w, swordSize.h);
            ctx.restore();
        }
    }
    damageTexts.forEach((t, i) => {
        ctx.fillStyle = `rgba(255,255,255,${t.life/30})`; ctx.fillText(`-${t.val}`, t.x, t.y);
        t.y--; t.life--; if(t.life <= 0) damageTexts.splice(i, 1);
    });
    ctx.restore();
    drawUI();
}

function drawUI() {
    ctx.fillStyle = "white"; ctx.font = "bold 20px Arial";
    ctx.fillText(`HP: ${player.hp} | GOLD: ${player.gold}`, 25, 40);
    
    // 미니맵 (몬스터 포함)
    const mx = canvas.width - 170, my = 20, ms = 150;
    ctx.fillStyle = "rgba(0,0,0,0.7)"; ctx.fillRect(mx, my, ms, ms);
    ctx.fillStyle = "red"; monsters.forEach(m => ctx.fillRect(mx + (m.x/world.width)*ms, my + (m.y/world.height)*ms, 2, 2));
    ctx.fillStyle = "yellow"; ctx.fillRect(mx + (player.x/world.width)*ms, my + (player.y/world.height)*ms, 4, 4);

    // 인벤토리 (이미지 포함)
    for (let i = 0; i < 5; i++) {
        const x = 25 + i * 85, y = canvas.height - 95;
        ctx.fillStyle = "rgba(0,0,0,0.8)";
        ctx.strokeStyle = (i === equippedIndex) ? "#00ffcc" : "#666";
        ctx.strokeRect(x, y, 75, 75); ctx.fillRect(x, y, 75, 75);
        if (inventory[i]) {
            const swordImg = swordImages[inventory[i].level];
            if (swordImg.complete) ctx.drawImage(swordImg, x + 10, y + 10, 55, 55);
            ctx.fillStyle = "white"; ctx.fillText(`+${inventory[i].level}`, x+5, y+20);
        }
    }

    if (isGameOver) {
        ctx.fillStyle = "rgba(0,0,0,0.8)"; ctx.fillRect(0,0,canvas.width,canvas.height);
        ctx.fillStyle = "red"; ctx.font = "bold 50px Arial"; ctx.textAlign = "center";
        ctx.fillText("GAME OVER", canvas.width/2, canvas.height/2);
        ctx.fillStyle = "white"; ctx.font = "20px Arial"; ctx.fillText("Press 'R' to Restart", canvas.width/2, canvas.height/2 + 50);
        ctx.textAlign = "left";
    }
}

// --- [7] 이벤트 핸들러 ---
window.onkeydown = (e) => {
    keys[e.key] = true;
    if (e.code === "Space" && !isAttacking && !isGameOver) { isAttacking = true; attackTimer = 15; }
    const n = parseInt(e.key); if (n >= 1 && n <= 5 && inventory[n-1]) equippedIndex = n-1;
};
window.onkeyup = (e) => keys[e.key] = false;
window.onmousedown = (e) => {
    if (isGameOver) return;
    for (let i = 0; i < 5; i++) {
        const x = 25 + i * 85, y = canvas.height - 95;
        if (e.clientX > x && e.clientX < x + 75 && e.clientY > y && e.clientY < y + 75) {
            if (inventory[i]) { selectedItemForEnhance = inventory[i]; updateForgeUI(); modal.style.display = "block"; }
        }
    }
};
document.getElementById("closeModal").onclick = () => modal.style.display = "none";

function gameLoop() { update(); draw(); requestAnimationFrame(gameLoop); }
initGame();
gameLoop();