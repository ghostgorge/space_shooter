/**
 * Space Shooter Game
 * 
 * Core game logic including loop, state management, and entity handling.
 */

class Game {
    constructor() {
        this.canvas = document.getElementById('gameCanvas');
        this.ctx = this.canvas.getContext('2d');
        this.width = this.canvas.width = 1280;
        this.height = this.canvas.height = 720;

        // Game State
        this.state = 'MENU'; // MENU, PLAYING, PAUSED, GAMEOVER, TRANSITION
        this.difficulty = 1;
        this.score = 0;
        this.level = 1;
        this.maxLevels = 3;

        // Level Progress
        this.enemiesDefeated = 0;
        this.enemiesToSpawn = 10; // Enemies per level before boss
        this.bossActive = false;

        // Entities
        this.player = null;
        this.enemies = [];
        this.bullets = [];
        this.particles = [];
        this.stars = [];
        this.powerUps = [];
        this.boss = null;

        // Input
        this.keys = {
            ArrowUp: false,
            ArrowDown: false,
            ArrowLeft: false,
            ArrowRight: false,
            Space: false
        };

        // Timings
        this.lastTime = 0;
        this.enemySpawnTimer = 0;

        this.init();
    }

    init() {
        this.resize();
        window.addEventListener('resize', () => this.resize());
        this.setupInput();
        this.createStars();

        // UI Elements
        this.ui = {
            start: document.getElementById('start-screen'),
            pause: document.getElementById('pause-screen'),
            gameOver: document.getElementById('game-over-screen'),
            hud: document.getElementById('hud'),
            score: document.getElementById('score'),
            level: document.getElementById('level'),
            hpFill: document.getElementById('hp-fill'),
            levelTransition: document.getElementById('level-transition'),
            levelTitle: document.getElementById('level-title')
        };

        // Bind UI buttons
        document.getElementById('start-btn').addEventListener('click', () => this.start());
        document.getElementById('resume-btn').addEventListener('click', () => this.togglePause());
        document.getElementById('quit-btn').addEventListener('click', () => this.quitToMenu());
        document.getElementById('restart-btn').addEventListener('click', () => this.start());
        document.getElementById('difficulty').addEventListener('change', (e) => {
            this.difficulty = parseInt(e.target.value);
        });

        // Start Loop
        requestAnimationFrame((t) => this.loop(t));
    }

    resize() {
        // Keep aspect ratio or fit window? For now fixed internal res, scaled with CSS
    }

    setupInput() {
        window.addEventListener('keydown', (e) => {
            if (this.keys.hasOwnProperty(e.code)) this.keys[e.code] = true;
            if (e.code === 'Space' && this.state === 'PLAYING') this.player?.shoot();
            if (e.code === 'Escape') {
                if (this.state === 'PLAYING') this.togglePause();
                else if (this.state === 'PAUSED') this.togglePause();
            }
        });

        window.addEventListener('keyup', (e) => {
            if (this.keys.hasOwnProperty(e.code)) this.keys[e.code] = false;
        });
    }

    createStars() {
        for (let i = 0; i < 100; i++) {
            this.stars.push({
                x: Math.random() * this.width,
                y: Math.random() * this.height,
                size: Math.random() * 2,
                speed: Math.random() * 2 + 0.5
            });
        }
    }

    start() {
        this.score = 0;
        this.level = 1;
        this.resetLevelState();
        this.player = new Player(this);
        this.state = 'PLAYING';

        this.updateUI();
        this.ui.start.classList.add('hidden');
        this.ui.gameOver.classList.add('hidden');
        this.ui.hud.classList.remove('hidden');
    }

    resetLevelState() {
        this.enemies = [];
        this.bullets = [];
        this.particles = [];
        this.powerUps = [];
        this.boss = null;
        this.bossActive = false;
        this.enemiesDefeated = 0;
        this.enemiesToSpawn = 10 + (this.level * 5); // Increase enemies per level
    }

    togglePause() {
        if (this.state === 'PLAYING') {
            this.state = 'PAUSED';
            this.ui.pause.classList.remove('hidden');
        } else if (this.state === 'PAUSED') {
            this.state = 'PLAYING';
            this.ui.pause.classList.add('hidden');
        }
    }

    quitToMenu() {
        this.state = 'MENU';
        this.ui.pause.classList.add('hidden');
        this.ui.hud.classList.add('hidden');
        this.ui.start.classList.remove('hidden');
    }

    gameOver() {
        this.state = 'GAMEOVER';
        document.getElementById('final-score').innerText = this.score;
        this.ui.gameOver.classList.remove('hidden');
        this.ui.hud.classList.add('hidden');
    }

    levelComplete() {
        if (this.level >= this.maxLevels) {
            // Victory
            this.gameOver();
            document.getElementById('game-over-title').innerText = "MISSION ACCOMPLISHED";
        } else {
            this.level++;
            this.state = 'TRANSITION';
            this.ui.levelTitle.innerText = `STAGE ${this.level}`;
            this.ui.levelTransition.classList.remove('hidden');
            this.ui.levelTransition.style.opacity = 1;

            setTimeout(() => {
                this.ui.levelTransition.classList.add('hidden');
                this.resetLevelState();
                this.player.hp = this.player.maxHp; // Heal on level up
                this.state = 'PLAYING';
                this.updateUI();
            }, 3000);
        }
    }

    update(dt) {
        // Background
        this.stars.forEach(star => {
            star.x -= star.speed * (this.state === 'PLAYING' ? 1 : 0.2);
            if (star.x < 0) {
                star.x = this.width;
                star.y = Math.random() * this.height;
            }
        });

        if (this.state !== 'PLAYING') return;

        // Player
        this.player.update(dt);

        // Level Logic
        if (!this.bossActive && this.enemiesDefeated >= this.enemiesToSpawn) {
            this.spawnBoss();
        }

        // Enemies Spawning
        this.enemySpawnTimer += dt;
        if (!this.bossActive && this.enemies.length < 5 && this.enemySpawnTimer > 2000 / (this.difficulty * 0.8)) {
            // Only spawn if we haven't reached the quota for boss
            if (this.enemiesDefeated + this.enemies.length < this.enemiesToSpawn) {
                this.spawnEnemy();
                this.enemySpawnTimer = 0;
            }
        }

        // Entities Update
        this.enemies.forEach((enemy, index) => {
            enemy.update(dt);
            if (enemy.markedForDeletion) this.enemies.splice(index, 1);
        });

        if (this.boss) {
            this.boss.update(dt);
            if (this.boss.markedForDeletion) {
                this.boss = null;
                this.levelComplete();
            }
        }

        this.bullets.forEach((bullet, index) => {
            bullet.update(dt);
            if (bullet.markedForDeletion) this.bullets.splice(index, 1);
        });

        this.particles.forEach((p, index) => {
            p.update(dt);
            if (p.markedForDeletion) this.particles.splice(index, 1);
        });

        this.powerUps.forEach((p, index) => {
            p.update(dt);
            if (p.markedForDeletion) this.powerUps.splice(index, 1);
        });

        this.checkCollisions();

        // UI Updates
        this.ui.score.innerText = this.score;
        this.ui.hpFill.style.width = `${(this.player.hp / this.player.maxHp) * 100}%`;
    }

    spawnEnemy() {
        const y = Math.random() * (this.height - 50);
        // Randomize enemy type based on level/difficulty?
        const type = Math.random() > 0.7 ? 'ADVANCED' : 'BASIC';
        this.enemies.push(new Enemy(this, this.width, y, type));
    }

    spawnBoss() {
        this.bossActive = true;
        this.boss = new Boss(this);
        // Clear existing enemies
        this.enemies.forEach(e => e.takeDamage(1000));
    }

    spawnPowerUp(x, y) {
        if (Math.random() < 0.3) { // 30% chance
            const types = ['L', 'S', 'P', 'H', 'B'];
            const type = types[Math.floor(Math.random() * types.length)];
            this.powerUps.push(new PowerUp(this, x, y, type));
        }
    }

    checkCollisions() {
        // Player Bullets
        this.bullets.filter(b => !b.isEnemy).forEach(bullet => {
            // Vs Enemies
            this.enemies.forEach(enemy => {
                if (this.checkRectCollision(bullet, enemy)) {
                    enemy.takeDamage(bullet.damage);
                    if (!bullet.piercing) bullet.markedForDeletion = true;
                    this.createExplosion(bullet.x, bullet.y, 5, '#fff');
                }
            });

            // Vs Boss
            if (this.boss && this.checkRectCollision(bullet, this.boss)) {
                this.boss.takeDamage(bullet.damage);
                if (!bullet.piercing) bullet.markedForDeletion = true;
                this.createExplosion(bullet.x, bullet.y, 5, '#fff');
            }
        });

        // Enemy/Boss Bullets vs Player
        this.bullets.filter(b => b.isEnemy).forEach(bullet => {
            if (this.checkRectCollision(bullet, this.player)) {
                this.player.takeDamage(bullet.damage);
                bullet.markedForDeletion = true;
                this.createExplosion(bullet.x, bullet.y, 5, '#f00');
            }
        });

        // Enemies vs Player (Crash)
        this.enemies.forEach(enemy => {
            if (this.checkRectCollision(enemy, this.player)) {
                enemy.takeDamage(100);
                this.player.takeDamage(20);
                this.createExplosion(enemy.x + enemy.width / 2, enemy.y + enemy.height / 2, 20, '#f00');
            }
        });

        // Boss vs Player
        if (this.boss && this.checkRectCollision(this.boss, this.player)) {
            this.player.takeDamage(1); // Continuous damage if touching boss
        }

        // PowerUps vs Player
        this.powerUps.forEach(p => {
            if (this.checkRectCollision(p, this.player)) {
                this.player.collectPowerUp(p.type);
                p.markedForDeletion = true;
            }
        });
    }

    clearScreen() {
        // Bomb effect: Kill all enemies, clear bullets
        this.enemies.forEach(e => {
            e.takeDamage(1000);
        });
        this.bullets.filter(b => b.isEnemy).forEach(b => b.markedForDeletion = true);
        this.createExplosion(this.width / 2, this.height / 2, 200, '#fff');
    }

    checkRectCollision(rect1, rect2) {
        return (
            rect1.x < rect2.x + rect2.width &&
            rect1.x + rect1.width > rect2.x &&
            rect1.y < rect2.y + rect2.height &&
            rect1.y + rect1.height > rect2.y
        );
    }

    createExplosion(x, y, count, color) {
        for (let i = 0; i < count; i++) {
            this.particles.push(new Particle(this, x, y, color));
        }
    }

    draw() {
        this.ctx.fillStyle = '#050510';
        this.ctx.fillRect(0, 0, this.width, this.height);

        // Stars
        this.ctx.fillStyle = '#fff';
        this.stars.forEach(star => {
            this.ctx.globalAlpha = Math.random() * 0.5 + 0.5;
            this.ctx.fillRect(star.x, star.y, star.size, star.size);
        });
        this.ctx.globalAlpha = 1;

        if (this.state === 'PLAYING' || this.state === 'PAUSED' || this.state === 'GAMEOVER' || this.state === 'TRANSITION') {
            this.player?.draw(this.ctx);
            this.enemies.forEach(e => e.draw(this.ctx));
            this.boss?.draw(this.ctx);
            this.powerUps.forEach(p => p.draw(this.ctx));
            this.bullets.forEach(b => b.draw(this.ctx));
            this.particles.forEach(p => p.draw(this.ctx));
        }
    }

    loop(timestamp) {
        const dt = timestamp - this.lastTime;
        this.lastTime = timestamp;

        this.update(dt);
        this.draw();

        requestAnimationFrame((t) => this.loop(t));
    }

    updateUI() {
        this.ui.level.innerText = this.level;
    }
}

class Player {
    constructor(game) {
        this.game = game;
        this.width = 60;
        this.height = 40;
        this.x = 100;
        this.y = game.height / 2;
        this.speed = 8;
        this.maxHp = 100;
        this.hp = this.maxHp;
        this.color = '#00f3ff';
        this.lastShot = 0;
        this.fireRate = 200;
        this.weapon = 'NORMAL'; // NORMAL, LASER, SHOTGUN, SNIPER
        this.weaponTimer = 0;
    }

    update(dt) {
        if (this.game.keys.ArrowUp) this.y -= this.speed;
        if (this.game.keys.ArrowDown) this.y += this.speed;
        if (this.game.keys.ArrowLeft) this.x -= this.speed;
        if (this.game.keys.ArrowRight) this.x += this.speed;

        this.y = Math.max(0, Math.min(this.game.height - this.height, this.y));
        this.x = Math.max(0, Math.min(this.game.width - this.width, this.x));

        if (this.weaponTimer > 0) {
            this.weaponTimer -= dt;
            if (this.weaponTimer <= 0) this.weapon = 'NORMAL';
        }
    }

    shoot() {
        const now = Date.now();
        if (now - this.lastShot > this.fireRate) {
            const x = this.x + this.width;
            const y = this.y + this.height / 2;

            switch (this.weapon) {
                case 'LASER':
                    this.game.bullets.push(new Bullet(this.game, x, y, 25, 0, false, 'LASER'));
                    break;
                case 'SHOTGUN':
                    for (let i = -2; i <= 2; i++) {
                        this.game.bullets.push(new Bullet(this.game, x, y, 15, i * 2, false, 'NORMAL'));
                    }
                    break;
                case 'SNIPER':
                    this.game.bullets.push(new Bullet(this.game, x, y, 40, 0, false, 'SNIPER'));
                    break;
                default:
                    this.game.bullets.push(new Bullet(this.game, x, y, 15, 0, false, 'NORMAL'));
            }
            this.lastShot = now;
        }
    }

    collectPowerUp(type) {
        switch (type) {
            case 'L':
                this.weapon = 'LASER';
                this.weaponTimer = 10000;
                break;
            case 'S':
                this.weapon = 'SHOTGUN';
                this.weaponTimer = 10000;
                break;
            case 'P':
                this.weapon = 'SNIPER';
                this.weaponTimer = 10000;
                break;
            case 'H':
                this.hp = Math.min(this.hp + 50, this.maxHp);
                break;
            case 'B':
                this.game.clearScreen();
                break;
        }
    }

    takeDamage(amount) {
        this.hp -= amount;
        if (this.hp <= 0) {
            this.game.createExplosion(this.x + this.width / 2, this.y + this.height / 2, 50, this.color);
            this.game.gameOver();
        }
    }

    draw(ctx) {
        ctx.fillStyle = this.color;
        ctx.beginPath();
        ctx.moveTo(this.x, this.y);
        ctx.lineTo(this.x + this.width, this.y + this.height / 2);
        ctx.lineTo(this.x, this.y + this.height);
        ctx.lineTo(this.x + 10, this.y + this.height / 2);
        ctx.closePath();
        ctx.fill();

        ctx.shadowBlur = 20;
        ctx.shadowColor = this.color;
        ctx.fill();
        ctx.shadowBlur = 0;
    }
}

class Enemy {
    constructor(game, x, y, type) {
        this.game = game;
        this.width = 40;
        this.height = 40;
        this.x = x;
        this.y = y;
        this.type = type; // BASIC, ADVANCED
        this.speedX = -3 - (game.difficulty * 0.5);
        this.hp = (type === 'ADVANCED' ? 40 : 20) * game.difficulty;
        this.color = type === 'ADVANCED' ? '#ff00ff' : '#ffaa00';
        this.markedForDeletion = false;

        this.canShoot = true;
        this.shootTimer = 0;
        this.shootInterval = (type === 'ADVANCED' ? 1500 : 2000) / game.difficulty;
    }

    update(dt) {
        this.x += this.speedX;
        if (this.x + this.width < 0) {
            this.markedForDeletion = true;
        }

        this.shootTimer += dt;
        if (this.shootTimer > this.shootInterval) {
            this.shoot();
            this.shootTimer = 0;
        }
    }

    shoot() {
        if (this.type === 'ADVANCED') {
            // Fan shot
            for (let i = -1; i <= 1; i++) {
                this.game.bullets.push(new Bullet(this.game, this.x, this.y + this.height / 2, -8, i * 2, true, 'ORB'));
            }
        } else {
            this.game.bullets.push(new Bullet(this.game, this.x, this.y + this.height / 2, -8, 0, true, 'NORMAL'));
        }
    }

    takeDamage(amount) {
        this.hp -= amount;
        if (this.hp <= 0) {
            this.markedForDeletion = true;
            this.game.score += (this.type === 'ADVANCED' ? 200 : 100) * this.game.difficulty;
            this.game.enemiesDefeated++;
            this.game.createExplosion(this.x + this.width / 2, this.y + this.height / 2, 10, this.color);
            this.game.spawnPowerUp(this.x, this.y);
        }
    }

    draw(ctx) {
        ctx.fillStyle = this.color;
        // Arrow shape
        ctx.beginPath();
        ctx.moveTo(this.x + this.width, this.y);
        ctx.lineTo(this.x, this.y + this.height / 2);
        ctx.lineTo(this.x + this.width, this.y + this.height);
        ctx.lineTo(this.x + this.width * 0.5, this.y + this.height / 2);
        ctx.closePath();
        ctx.fill();

        ctx.shadowBlur = 10;
        ctx.shadowColor = this.color;
        ctx.fill();
        ctx.shadowBlur = 0;
    }
}

class Boss {
    constructor(game) {
        this.game = game;
        this.width = 150;
        this.height = 150;
        this.x = game.width + 100;
        this.y = game.height / 2 - this.height / 2;
        this.targetX = game.width - 250;
        this.speedY = 2;
        this.hp = 1000 * game.difficulty * game.level;
        this.maxHp = this.hp;
        this.color = '#ff0000';
        this.markedForDeletion = false;
        this.state = 'ENTERING'; // ENTERING, FIGHTING, SWEEP

        this.shootTimer = 0;
        this.shootInterval = 1000 / game.difficulty;
        this.moveTimer = 0;
        this.stateTimer = 0;
    }

    update(dt) {
        if (this.state === 'ENTERING') {
            if (this.x > this.targetX) {
                this.x -= 2;
            } else {
                this.state = 'FIGHTING';
            }
        } else if (this.state === 'FIGHTING') {
            this.moveTimer += dt * 0.002;
            this.y = (this.game.height / 2 - this.height / 2) + Math.sin(this.moveTimer) * 200;

            this.shootTimer += dt;
            if (this.shootTimer > this.shootInterval) {
                this.shoot();
                this.shootTimer = 0;
            }

            // Switch to sweep attack occasionally
            this.stateTimer += dt;
            if (this.stateTimer > 5000) {
                this.state = 'SWEEP';
                this.stateTimer = 0;
                this.shootInterval = 100; // Rapid fire
            }
        } else if (this.state === 'SWEEP') {
            this.y += this.speedY * 4; // Move fast
            if (this.y < 0 || this.y > this.game.height - this.height) {
                this.speedY *= -1;
            }

            this.shootTimer += dt;
            if (this.shootTimer > this.shootInterval) {
                // Machine gun
                this.game.bullets.push(new Bullet(this.game, this.x, this.y + this.height / 2, -15, (Math.random() - 0.5) * 5, true, 'NORMAL'));
                this.shootTimer = 0;
            }

            this.stateTimer += dt;
            if (this.stateTimer > 3000) {
                this.state = 'FIGHTING';
                this.stateTimer = 0;
                this.shootInterval = 1000 / this.game.difficulty;
            }
        }
    }

    shoot() {
        // Spread shot
        for (let i = -2; i <= 2; i++) {
            this.game.bullets.push(new Bullet(this.game, this.x, this.y + this.height / 2, -10, i * 2, true, 'ORB'));
        }
    }

    takeDamage(amount) {
        this.hp -= amount;
        if (this.hp <= 0) {
            this.markedForDeletion = true;
            this.game.score += 5000 * this.game.difficulty;
            this.game.createExplosion(this.x + this.width / 2, this.y + this.height / 2, 100, this.color);
        }
    }

    draw(ctx) {
        ctx.fillStyle = this.color;
        ctx.beginPath();
        ctx.moveTo(this.x + this.width, this.y);
        ctx.lineTo(this.x, this.y + this.height / 2);
        ctx.lineTo(this.x + this.width, this.y + this.height);
        ctx.lineTo(this.x + this.width * 0.8, this.y + this.height / 2);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = 'red';
        ctx.fillRect(this.x, this.y - 20, this.width, 10);
        ctx.fillStyle = '#0f0';
        ctx.fillRect(this.x, this.y - 20, this.width * (this.hp / this.maxHp), 10);

        ctx.shadowBlur = 30;
        ctx.shadowColor = this.color;
        ctx.fill();
        ctx.shadowBlur = 0;
    }
}

class Bullet {
    constructor(game, x, y, speedX, speedY, isEnemy, type) {
        this.game = game;
        this.x = x;
        this.y = y;
        this.width = type === 'LASER' ? 40 : 10;
        this.height = 4;
        this.speedX = speedX;
        this.speedY = speedY;
        this.isEnemy = isEnemy;
        this.type = type; // NORMAL, LASER, SNIPER, ORB
        this.markedForDeletion = false;
        this.damage = type === 'SNIPER' ? 50 : (type === 'LASER' ? 5 : 10);
        this.piercing = type === 'LASER';

        if (isEnemy) {
            this.color = '#ff0000';
            if (type === 'ORB') {
                this.width = 10;
                this.height = 10;
            }
        } else {
            this.color = type === 'LASER' ? '#00ffff' : (type === 'SNIPER' ? '#ff00ff' : '#ffff00');
        }
    }

    update(dt) {
        this.x += this.speedX;
        this.y += this.speedY;

        if (this.x < 0 || this.x > this.game.width || this.y < 0 || this.y > this.game.height) {
            this.markedForDeletion = true;
        }
    }

    draw(ctx) {
        ctx.fillStyle = this.color;
        if (this.type === 'ORB') {
            ctx.beginPath();
            ctx.arc(this.x, this.y, 5, 0, Math.PI * 2);
            ctx.fill();
        } else {
            ctx.fillRect(this.x, this.y, this.width, this.height);
        }
    }
}

class PowerUp {
    constructor(game, x, y, type) {
        this.game = game;
        this.x = x;
        this.y = y;
        this.width = 30;
        this.height = 30;
        this.type = type; // L, S, P, H, B
        this.speedX = -2;
        this.markedForDeletion = false;
        this.color = '#fff';
        switch (type) {
            case 'L': this.color = '#00ffff'; break;
            case 'S': this.color = '#ffff00'; break;
            case 'P': this.color = '#ff00ff'; break;
            case 'H': this.color = '#00ff00'; break;
            case 'B': this.color = '#ff0000'; break;
        }
    }

    update(dt) {
        this.x += this.speedX;
        if (this.x < 0) this.markedForDeletion = true;
    }

    draw(ctx) {
        ctx.fillStyle = this.color;
        ctx.fillRect(this.x, this.y, this.width, this.height);
        ctx.fillStyle = '#000';
        ctx.font = '20px Orbitron';
        ctx.fillText(this.type, this.x + 8, this.y + 22);

        ctx.shadowBlur = 10;
        ctx.shadowColor = this.color;
        ctx.fillRect(this.x, this.y, this.width, this.height);
        ctx.shadowBlur = 0;
    }
}

class Particle {
    constructor(game, x, y, color) {
        this.game = game;
        this.x = x;
        this.y = y;
        this.size = Math.random() * 3 + 1;
        this.speedX = Math.random() * 6 - 3;
        this.speedY = Math.random() * 6 - 3;
        this.color = color;
        this.life = 1;
        this.decay = Math.random() * 0.05 + 0.02;
        this.markedForDeletion = false;
    }

    update(dt) {
        this.x += this.speedX;
        this.y += this.speedY;
        this.life -= this.decay;
        if (this.life <= 0) this.markedForDeletion = true;
    }

    draw(ctx) {
        ctx.save();
        ctx.globalAlpha = this.life;
        ctx.fillStyle = this.color;
        ctx.fillRect(this.x, this.y, this.size, this.size);
        ctx.restore();
    }
}

// Start Game
window.onload = () => {
    const game = new Game();
};
