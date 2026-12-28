/**
 * ============================================================
 *  2D PLATFORMER ENGINE: MARIO x TERRARIA — MENUJU SEMPRO
 *  Edisi Spesial Bela Amelia Nuralfiani
 * ============================================================
 */

// Polyfill roundRect for older mobile browsers
if (typeof CanvasRenderingContext2D !== "undefined" && !CanvasRenderingContext2D.prototype.roundRect) {
  CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, r) {
    const rad = typeof r === "number" ? r : (Array.isArray(r) ? r[0] : 0);
    this.beginPath();
    this.moveTo(x + rad, y);
    this.arcTo(x + w, y, x + w, y + h, rad);
    this.arcTo(x + w, y + h, x, y + h, rad);
    this.arcTo(x, y + h, x, y, rad);
    this.arcTo(x, y, x + w, y, rad);
    this.closePath();
    return this;
  };
}

class SemproGame {
  constructor(canvas, config, audio, callbacks) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.config = config;
    this.audio = audio;
    this.cb = callbacks || {};

    // Logical canvas dimensions (16:9)
    this.W = 960;
    this.H = 540;
    this.TILE = 40;
    this.GROUND_Y = 440;
    this.WORLD_W = 6800;

    // Physics constants (Mario-tight + forgiving)
    this.GRAVITY = 1520;
    this.MOVE_SPEED = 285;
    this.ACCEL = 2200;
    this.FRICTION = 1900;
    this.JUMP_VY = -585;
    this.DOUBLE_JUMP_VY = -515;

    // Game state
    this.state = "title"; // 'title' | 'playing' | 'paused' | 'victory_anim' | 'ended'
    this.time = 0;
    this.cameraX = 0;
    this.currentZone = 1;
    this.score = 0;
    this.unlockedQuests = new Set();
    this.victoryTriggered = false;
    this.victoryTimer = 0;
    this.flagProgress = 0;
    this.exitFadeAlpha = 0;
    this.freeExploreAfterEnd = false;

    // Input state
    this.keys = { left: false, right: false, jump: false };
    this.jumpBufferTimer = 0;
    this.jumpHeld = false;

    // Entities
    this.player = null;
    this.solids = [];
    this.movingPlatforms = [];
    this.mysteryBlocks = [];
    this.springs = [];
    this.collectibles = [];
    this.enemies = [];
    this.chests = [];
    this.decor = [];
    this.particles = [];
    this.floatingTexts = [];
    this.raindrops = [];
    this.fireflies = [];
    this.stars = [];
    this.clouds = [];
    this.flagpole = null;

    this._initBackgroundProps();
    this._buildWorld();
    this._resetPlayer();
    this._bindEvents();

    // Animation loop
    this._lastTs = 0;
    this._rafId = null;
    this._loop = this._loop.bind(this);
    this._rafId = requestAnimationFrame(this._loop);
  }

  _initBackgroundProps() {
    // Twinkling stars for Zone 4 & evening sky
    for (let i = 0; i < 85; i++) {
      this.stars.push({
        x: Math.random() * this.W,
        y: 18 + Math.random() * 260,
        size: Math.random() < 0.35 ? 3 : 2,
        phase: Math.random() * Math.PI * 2
      });
    }
    // Fluffy parallax clouds
    for (let i = 0; i < 24; i++) {
      this.clouds.push({
        x: i * 310 + Math.random() * 140,
        y: 42 + (i % 4) * 34 + Math.random() * 15,
        w: 76 + (i % 3) * 28,
        speed: 8 + (i % 3) * 5
      });
    }
    // Rain for Zone 3
    for (let i = 0; i < 65; i++) {
      this.raindrops.push({
        x: Math.random() * this.W,
        y: Math.random() * this.H,
        len: 10 + Math.random() * 8,
        speed: 380 + Math.random() * 160
      });
    }
    // Fireflies for Zone 4
    for (let i = 0; i < 36; i++) {
      this.fireflies.push({
        x: 3960 + Math.random() * 1320,
        y: 160 + Math.random() * 240,
        phase: Math.random() * Math.PI * 2,
        r: 2 + Math.random() * 2
      });
    }
  }

  _resetPlayer() {
    this.player = {
      x: 90,
      y: this.GROUND_Y - 46,
      w: 30,
      h: 46,
      vx: 0,
      vy: 0,
      facing: 1,
      onGround: false,
      coyoteTimer: 0,
      canDoubleJump: true,
      invulnTimer: 0,
      walkPhase: 0,
      safeX: 90,
      safeY: this.GROUND_Y - 46,
      carryingBouquet: false
    };
  }

  _buildWorld() {
    this.solids = [];
    this.movingPlatforms = [];
    this.mysteryBlocks = [];
    this.springs = [];
    this.collectibles = [];
    this.enemies = [];
    this.chests = [];
    this.decor = [];

    const G = this.GROUND_Y;
    const T = this.TILE;

    // Helper: add ground segment with biome style
    const addGround = (xStart, xEnd, style) => {
      this.solids.push({
        x: xStart,
        y: G,
        w: xEnd - xStart,
        h: this.H - G + 60,
        kind: "ground",
        style
      });
    };

    // Helper: add platform
    const addPlat = (x, y, w, h, style) => {
      this.solids.push({ x, y, w, h, kind: "platform", style });
    };

    // Helper: add Mario ? mystery block
    const addMystery = (x, y, quoteIdx) => {
      this.mysteryBlocks.push({
        x, y, w: 38, h: 38,
        used: false,
        bumpOffset: 0,
        quoteIdx: quoteIdx ?? Math.floor(Math.random() * this.config.mysteryQuotes.length)
      });
    };

    // Helper: add spring bounce pad
    const addSpring = (x, y, label) => {
      this.springs.push({ x, y: y - 18, w: 46, h: 18, bounceAnim: 0, label: label || "BOING!" });
    };

    // Helper: add collectible
    const addItem = (x, y, zone, icon, label) => {
      this.collectibles.push({
        x, y, baseY: y, r: 15, zone, icon, label,
        collected: false, phase: Math.random() * Math.PI * 2
      });
    };

    // Helper: add enemy
    const addEnemy = (x, y, minX, maxX, type, label, stompText) => {
      this.enemies.push({
        x, y, w: 38, h: 34,
        vx: type === "cloud" || type === "ghost" ? 55 : 70,
        minX, maxX, type, label, stompText,
        alive: true, squashTimer: 0,
        baseY: y, phase: Math.random() * Math.PI * 2
      });
    };

    // Helper: add Quest Chest
    const addChest = (x, y, questIndex) => {
      this.chests.push({
        x, y: y - 44, w: 48, h: 44,
        questIndex,
        opened: false,
        glowPhase: Math.random() * Math.PI * 2
      });
    };

    // =====================================================
    // ZONE 1: 0 .. 1320 — QUEST 1: CARI JUDUL & ACC
    // =====================================================
    addGround(0, 620, "meadow");
    // Small forgiving gap 620..700 (80px)
    addGround(700, 1320, "meadow");

    // Signpost start
    this.decor.push({ type: "sign", x: 165, y: G, text: "AWAL SKRIPSI →" });
    this.decor.push({ type: "tree", x: 55, y: G, scale: 1.05 });
    this.decor.push({ type: "tree", x: 485, y: G, scale: 0.9 });
    this.decor.push({ type: "tree", x: 1040, y: G, scale: 1.15 });
    this.decor.push({ type: "flowers", x: 240, y: G });
    this.decor.push({ type: "flowers", x: 820, y: G });

    // Platforms & ? Blocks
    addPlat(260, 355, 130, 24, "wood");
    addMystery(305, 255, 0);
    addPlat(450, 290, 130, 24, "wood");
    addPlat(760, 350, 140, 24, "meadow_plat");
    addMystery(812, 248, 1);
    addPlat(950, 290, 140, 24, "wood");

    // Collectibles (Ide Judul)
    addItem(295, 320, 1, "💡", "+Ide");
    addItem(355, 320, 1, "💡", "+Ide");
    addItem(515, 255, 1, "💡", "+Ide");
    addItem(660, 345, 1, "💡", "+Ide");
    addItem(1020, 252, 1, "💡", "+Ide");

    // Enemies (Slime Buntu)
    addEnemy(380, G - 34, 240, 560, "slime", "Buntu?", "Ketemu Ide! 💡");
    addEnemy(880, G - 34, 740, 1110, "slime", "Judul?", "Judul Keren! ✨");

    // Quest 1 Chest
    addChest(1210, G, 0);

    // =====================================================
    // ZONE 2: 1320 .. 2640 — QUEST 2: BAB 1–3 & BEGADANG
    // =====================================================
    addGround(1320, 1950, "cafe");
    // Gap 1950..2045 (95px)
    addGround(2045, 2640, "cafe");

    this.decor.push({ type: "sign", x: 1380, y: G, text: "BAB 1–3 & KOPI" });
    this.decor.push({ type: "bookshelf", x: 1470, y: G });
    this.decor.push({ type: "lamp", x: 1680, y: G });
    this.decor.push({ type: "bookshelf", x: 2150, y: G });
    this.decor.push({ type: "lamp", x: 2380, y: G });

    // Platforms & Book Spring
    addPlat(1520, 355, 140, 24, "book");
    addMystery(1570, 252, 2);
    addSpring(1730, G, "KOPI BOOST!");
    addPlat(1785, 265, 150, 24, "book");
    addPlat(2090, 345, 140, 24, "cafe_wood");
    addMystery(2142, 244, 3);
    addPlat(2280, 290, 140, 24, "book");

    // Collectibles (Kopi & Jurnal)
    addItem(1590, 320, 2, "☕", "+Kopi");
    addItem(1835, 230, 2, "📄", "+Jurnal");
    addItem(1890, 230, 2, "☕", "+Kopi");
    addItem(2000, 320, 2, "📄", "+Jurnal");
    addItem(2350, 252, 2, "☕", "+Matcha");

    // Enemies (Hantu Ngantuk & Slime Typo)
    addEnemy(1660, 310, 1560, 1870, "ghost", "Zzz...", "Melek Lagi! ☕");
    addEnemy(2220, G - 34, 2080, 2440, "slime", "Typo!", "Rapi! ✓");

    // Quest 2 Chest
    addChest(2530, G, 1);

    // =====================================================
    // ZONE 3: 2640 .. 3960 — QUEST 3: BIMBINGAN & REVISI
    // =====================================================
    addGround(2640, 3140, "stone");
    // Gap 3140..3360 bridged by moving platform!
    addGround(3360, 3960, "stone");

    this.decor.push({ type: "sign", x: 2700, y: G, text: "BADAI REVISI ☔" });
    this.decor.push({ type: "lamp", x: 2860, y: G });
    this.decor.push({ type: "lamp", x: 3490, y: G });
    this.decor.push({ type: "lamp", x: 3740, y: G });

    // Platforms & Moving Platform
    addPlat(2800, 355, 130, 24, "stone_plat");
    addMystery(2848, 252, 4);
    addPlat(2975, 295, 120, 24, "stone_plat");

    this.movingPlatforms.push({
      x: 3165, y: 360, w: 110, h: 22,
      minX: 3155, maxX: 3255, speed: 68, dir: 1,
      style: "stone_plat"
    });

    addPlat(3440, 345, 130, 24, "stone_plat");
    addMystery(3488, 242, 5);
    addPlat(3615, 285, 135, 24, "stone_plat");

    // Collectibles (ACC Dosbing)
    addItem(2865, 320, 3, "✍️", "+Revisi");
    addItem(3035, 260, 3, "✍️", "+ACC");
    addItem(3250, 310, 3, "💖", "+Sabar");
    addItem(3505, 310, 3, "✍️", "+ACC");
    addItem(3682, 250, 3, "✍️", "+ACC!");

    // Enemies (Stempel REVISI!)
    addEnemy(2860, G - 34, 2740, 3090, "stamp", "REVISI!", "ACC! ✓");
    addEnemy(3520, G - 34, 3400, 3760, "stamp", "REVISI!", "ACC! ✓");

    // Quest 3 Chest
    addChest(3850, G, 2);

    // =====================================================
    // ZONE 4: 3960 .. 5280 — QUEST 4: H-1 PERSIAPAN SEMPRO
    // =====================================================
    addGround(3960, 4560, "starry");
    // Gap 4560..4780 with floating cloud platform!
    addGround(4780, 5280, "starry");

    this.decor.push({ type: "sign", x: 4020, y: G, text: "H-1 LATIHAN PPT 🌙" });
    this.decor.push({ type: "tree_night", x: 4160, y: G });
    this.decor.push({ type: "lamp", x: 4430, y: G });
    this.decor.push({ type: "tree_night", x: 4920, y: G });

    // Platforms, Spring & Moving Cloud
    addPlat(4140, 350, 140, 24, "cloud");
    addMystery(4192, 248, 6);
    addSpring(4360, G, "SEMANGAT!");
    addPlat(4415, 265, 130, 24, "cloud");

    this.movingPlatforms.push({
      x: 4590, y: 345, w: 115, h: 22,
      minX: 4575, maxX: 4665, speed: 62, dir: 1,
      style: "cloud"
    });

    addPlat(4845, 340, 140, 24, "cloud");
    addMystery(4896, 238, 7);
    addPlat(5015, 290, 115, 24, "cloud");

    // Collectibles (Slide PPT & Mental Kuat)
    addItem(4210, 315, 4, "📊", "+Slide");
    addItem(4480, 230, 4, "💖", "+PD!");
    addItem(4670, 290, 4, "📊", "+Slide");
    addItem(4915, 305, 4, "📊", "+Slide");
    addItem(5072, 255, 4, "🌟", "+Siap!");

    // Enemies (Awan Overthinking)
    addEnemy(4260, 315, 4120, 4490, "cloud", "Deg2an", "Tenang! 💖");
    addEnemy(4920, 275, 4800, 5110, "cloud", "Gugup?", "Pasti Bisa! ✨");

    // Quest 4 Chest
    addChest(5170, G, 3);

    // =====================================================
    // ZONE 5: 5280 .. 6800 — QUEST 5: HARI H SIDANG SEMPRO!
    // =====================================================
    addGround(5280, 7600, "celebration");

    this.decor.push({ type: "sign", x: 5340, y: G, text: "HARI H: SEMPRO! 🎓" });
    this.decor.push({ type: "arch", x: 5470, y: G });
    this.decor.push({ type: "bunting", x: 5520, y: 170, w: 480 });
    this.decor.push({ type: "bunting", x: 6080, y: 150, w: 720 });

    // Celebratory collectibles along red carpet
    addItem(5560, 370, 5, "⭐", "+Lancar");
    addItem(5690, 325, 5, "⭐", "+Jelas");
    addItem(5830, 325, 5, "⭐", "+Mantap");
    addItem(5930, 370, 5, "💐", "+Sempro");

    // 3 "Pertanyaan Penguji" bubbles (super fun to stomp into "Dijawab Lancar!")
    addEnemy(5620, 365, 5540, 5710, "question", "Tanya 1?", "Dijawab Lancar! ✨");
    addEnemy(5775, 365, 5715, 5855, "question", "Tanya 2?", "Mantap Banget! ✨");
    addEnemy(5905, 365, 5860, 5955, "question", "Tanya 3?", "Penguji Kagum! 🎓");

    // Quest 5 Chest right before the Golden Staircase
    addChest(5990, G, 4);

    // Classic Mario Golden Staircase up to Sempro Podium!
    const stairBaseX = 6090;
    for (let step = 0; step < 5; step++) {
      const sw = 44;
      const sh = (step + 1) * 32;
      this.solids.push({
        x: stairBaseX + step * sw,
        y: G - sh,
        w: sw,
        h: sh,
        kind: "stair",
        style: "gold"
      });
    }

    // Grand Golden Flagpole & Sempro Podium
    this.flagpole = {
      x: 6440,
      baseY: G,
      topY: 130,
      podiumX: 6505
    };
  }

  // ---- Input & Controls ----
  _bindEvents() {
    window.addEventListener("keydown", (e) => {
      if (["ArrowLeft", "ArrowRight", "ArrowUp", "Space", " "].includes(e.key)) {
        if (this.state === "playing") e.preventDefault();
      }
      if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") this.keys.left = true;
      if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") this.keys.right = true;
      if (e.key === "ArrowUp" || e.key === "w" || e.key === "W" || e.key === " ") {
        if (!this.jumpHeld) {
          this.jumpBufferTimer = 0.14;
        }
        this.jumpHeld = true;
        this.keys.jump = true;
      }
    });

    window.addEventListener("keyup", (e) => {
      if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") this.keys.left = false;
      if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") this.keys.right = false;
      if (e.key === "ArrowUp" || e.key === "w" || e.key === "W" || e.key === " ") {
        this.jumpHeld = false;
        this.keys.jump = false;
      }
    });

    window.addEventListener("blur", () => {
      this.keys.left = false;
      this.keys.right = false;
      this.keys.jump = false;
      this.jumpHeld = false;
    });
  }

  setVirtualInput(action, pressed) {
    if (action === "left") this.keys.left = pressed;
    if (action === "right") this.keys.right = pressed;
    if (action === "jump") {
      if (pressed && !this.jumpHeld) {
        this.jumpBufferTimer = 0.14;
      }
      this.jumpHeld = pressed;
      this.keys.jump = pressed;
    }
  }

  start() {
    this.state = "playing";
    this.audio.startBgm();
    this._emitHud();
  }

  pause() {
    if (this.state === "playing") {
      this.state = "paused";
      this.keys.left = false;
      this.keys.right = false;
      this.keys.jump = false;
      this.jumpHeld = false;
    }
  }

  resume() {
    if (this.state === "paused" || this.state === "ended") {
      this.state = "playing";
    }
  }

  restart() {
    this.score = 0;
    this.unlockedQuests.clear();
    this.victoryTriggered = false;
    this.victoryTimer = 0;
    this.flagProgress = 0;
    this.exitFadeAlpha = 0;
    this.freeExploreAfterEnd = false;
    this.particles = [];
    this.floatingTexts = [];
    this._buildWorld();
    this._resetPlayer();
    this.cameraX = 0;
    this.currentZone = 1;
    this.state = "playing";
    this.audio.startBgm();
    this._emitHud();
    if (!this._rafId) {
      this._lastTs = 0;
      this._rafId = requestAnimationFrame(this._loop);
    }
  }

  close() {
    this.state = "closed";
    if (this._rafId) {
      cancelAnimationFrame(this._rafId);
      this._rafId = null;
    }
  }

  warpToZone(zoneNumber) {
    const starts = { 1: 90, 2: 1360, 3: 2680, 4: 4000, 5: 5320 };
    const x = starts[zoneNumber] || 90;
    this.player.x = x;
    this.player.y = this.GROUND_Y - this.player.h - 4;
    this.player.vx = 0;
    this.player.vy = 0;
    this.player.safeX = x;
    this.player.safeY = this.GROUND_Y - this.player.h;
    this._spawnSparkles(x + 15, this.player.y + 20, "#38bdf8", 16);
    this._emitHud();
  }

  // ---- Main Loop ----
  _loop(ts) {
    if (this.state === "closed") {
      this._rafId = null;
      return;
    }
    const dt = Math.min(0.033, (ts - (this._lastTs || ts)) / 1000);
    this._lastTs = ts;
    this.time += dt;

    if (this.state === "playing") {
      this._updatePlaying(dt);
    } else if (this.state === "victory_anim") {
      this._updateVictoryAnim(dt);
    } else if (this.state === "title") {
      // Gentle attract-mode cloud drift & idle animation
      this._updateAmbient(dt);
    }

    this._render();
    if (this.state !== "closed") {
      this._rafId = requestAnimationFrame(this._loop);
    }
  }

  _updateAmbient(dt) {
    for (const c of this.clouds) {
      c.x -= c.speed * dt;
      if (c.x + c.w < -100) c.x = this.WORLD_W + 100;
    }
    this._updateParticles(dt);
  }

  _updatePlaying(dt) {
    this._updateAmbient(dt);

    const p = this.player;
    if (p.invulnTimer > 0) p.invulnTimer -= dt;
    if (this.jumpBufferTimer > 0) this.jumpBufferTimer -= dt;

    // Update moving platforms first
    for (const mp of this.movingPlatforms) {
      const prevX = mp.x;
      mp.x += mp.speed * mp.dir * dt;
      if (mp.x <= mp.minX) { mp.x = mp.minX; mp.dir = 1; }
      if (mp.x >= mp.maxX) { mp.x = mp.maxX; mp.dir = -1; }
      mp.dx = mp.x - prevX;
    }

    // Horizontal movement
    const dir = (this.keys.right ? 1 : 0) - (this.keys.left ? 1 : 0);
    if (dir !== 0) {
      p.facing = dir;
      p.vx += dir * this.ACCEL * dt;
      if (Math.abs(p.vx) > this.MOVE_SPEED) {
        p.vx = Math.sign(p.vx) * this.MOVE_SPEED;
      }
      if (p.onGround) p.walkPhase += dt * 11;
    } else {
      const decel = this.FRICTION * dt;
      if (Math.abs(p.vx) <= decel) p.vx = 0;
      else p.vx -= Math.sign(p.vx) * decel;
    }

    // Coyote time
    if (p.onGround) {
      p.coyoteTimer = 0.11;
      p.canDoubleJump = true;
    } else {
      p.coyoteTimer -= dt;
    }

    // Jumping (with coyote + double jump)
    if (this.jumpBufferTimer > 0) {
      if (p.coyoteTimer > 0) {
        p.vy = this.JUMP_VY;
        p.onGround = false;
        p.coyoteTimer = 0;
        this.jumpBufferTimer = 0;
        this.audio.playJump(false);
        this._spawnDust(p.x + p.w / 2, p.y + p.h, 6);
      } else if (p.canDoubleJump) {
        p.vy = this.DOUBLE_JUMP_VY;
        p.canDoubleJump = false;
        this.jumpBufferTimer = 0;
        this.audio.playJump(true);
        this._spawnSparkles(p.x + p.w / 2, p.y + p.h, "#fde047", 10);
      }
    }

    // Variable jump height when releasing jump early
    if (!this.jumpHeld && p.vy < -240) {
      p.vy += this.GRAVITY * 1.15 * dt;
    }

    // Gravity
    p.vy += this.GRAVITY * dt;
    if (p.vy > 860) p.vy = 860;

    // Collect all solid colliders (static + moving + mystery blocks)
    const allSolids = [...this.solids, ...this.movingPlatforms, ...this.mysteryBlocks];

    // Move X & resolve collisions
    p.x += p.vx * dt;
    if (p.x < 12) { p.x = 12; p.vx = 0; }
    if (p.x + p.w > this.WORLD_W - 20) { p.x = this.WORLD_W - 20 - p.w; p.vx = 0; }

    for (const s of allSolids) {
      if (this._aabb(p, s)) {
        if (p.vx > 0) {
          p.x = s.x - p.w;
          p.vx = 0;
        } else if (p.vx < 0) {
          p.x = s.x + s.w;
          p.vx = 0;
        }
      }
    }

    // Move Y & resolve collisions
    p.y += p.vy * dt;
    p.onGround = false;

    for (const s of allSolids) {
      if (this._aabb(p, s)) {
        if (p.vy > 0) {
          p.y = s.y - p.h;
          p.vy = 0;
          p.onGround = true;
          // Ride moving platform
          if (s.dx) p.x += s.dx;
          // Save safe respawn ground
          if (s.kind === "ground" || s.kind === "stair") {
            p.safeX = p.x;
            p.safeY = p.y;
          }
        } else if (p.vy < 0) {
          p.y = s.y + s.h;
          p.vy = 0;
          // Check Mario ? Mystery Block bump!
          if ("bumpOffset" in s && !s.used) {
            this._hitMysteryBlock(s);
          } else if ("bumpOffset" in s) {
            s.bumpOffset = -6;
          }
        }
      }
    }

    // Animate mystery block bumps
    for (const mb of this.mysteryBlocks) {
      if (mb.bumpOffset < 0) {
        mb.bumpOffset = Math.min(0, mb.bumpOffset + 65 * dt);
      }
    }

    // Check springs
    for (const sp of this.springs) {
      if (sp.bounceAnim > 0) sp.bounceAnim = Math.max(0, sp.bounceAnim - dt * 4);
      if (this._aabb(p, sp) && p.vy >= 0) {
        p.vy = -790;
        p.onGround = false;
        p.canDoubleJump = true;
        sp.bounceAnim = 1;
        this.audio.playBounce();
        this._spawnSparkles(sp.x + sp.w / 2, sp.y, "#f472b6", 12);
        this._addFloatingText(sp.x + sp.w / 2, sp.y - 16, sp.label, "#ec4899");
      }
    }

    // Gentle fall recovery (zero rage-quit!)
    if (p.y > this.H + 80) {
      p.x = Math.max(40, p.safeX - 30);
      p.y = p.safeY - 24;
      p.vx = 0;
      p.vy = -120;
      p.invulnTimer = 1.2;
      this.audio.playOopsy();
      this._spawnSparkles(p.x + p.w / 2, p.y + p.h / 2, "#38bdf8", 14);
      this._addFloatingText(p.x + p.w / 2, p.y - 18, "Hati-hati Bela! 💙", "#0284c7");
    }

    // Collectibles
    for (const item of this.collectibles) {
      if (item.collected) continue;
      item.phase += dt * 3.5;
      item.y = item.baseY + Math.sin(item.phase) * 5;
      const dx = (p.x + p.w / 2) - item.x;
      const dy = (p.y + p.h / 2) - item.y;
      if (dx * dx + dy * dy < 32 * 32) {
        item.collected = true;
        this.score += 10;
        this.audio.playCollect();
        this._spawnSparkles(item.x, item.y, "#fde047", 10);
        this._addFloatingText(item.x, item.y - 14, item.label, "#f59e0b");
        this._emitHud();
      }
    }

    // Enemies (Mario stomp-friendly!)
    for (const en of this.enemies) {
      if (!en.alive) {
        if (en.squashTimer > 0) en.squashTimer -= dt;
        continue;
      }
      en.phase += dt * 3;
      en.x += en.vx * dt;
      if (en.x <= en.minX) { en.x = en.minX; en.vx = Math.abs(en.vx); }
      if (en.x + en.w >= en.maxX) { en.x = en.maxX - en.w; en.vx = -Math.abs(en.vx); }
      if (en.type === "ghost" || en.type === "cloud" || en.type === "question") {
        en.y = en.baseY + Math.sin(en.phase) * 14;
      }

      if (this._aabb(p, en)) {
        const playerBottom = p.y + p.h;
        const stompThreshold = en.y + en.h * 0.58;
        if (p.vy > 0 && playerBottom - p.vy * dt <= stompThreshold + 14) {
          // Stomped!
          en.alive = false;
          en.squashTimer = 0.5;
          p.vy = -440;
          p.canDoubleJump = true;
          this.score += 25;
          this.audio.playStomp();
          this._spawnSparkles(en.x + en.w / 2, en.y + en.h / 2, "#4ade80", 16);
          this._addFloatingText(en.x + en.w / 2, en.y - 16, en.stompText, "#16a34a");
          this._emitHud();
        } else if (en.type === "question") {
          // Question bubbles in Zone 5 are ALWAYS friendly confidence boosts even from the side!
          en.alive = false;
          en.squashTimer = 0.4;
          this.score += 25;
          this.audio.playStomp();
          this._spawnSparkles(en.x + en.w / 2, en.y + en.h / 2, "#fbbf24", 18);
          this._addFloatingText(en.x + en.w / 2, en.y - 18, en.stompText, "#d97706");
          this._emitHud();
        } else if (p.invulnTimer <= 0) {
          // Cute gentle bounce-back (never frustrating)
          p.invulnTimer = 1.1;
          p.vy = -310;
          p.vx = (p.x < en.x ? -1 : 1) * 210;
          this.audio.playOopsy();
          this._addFloatingText(p.x + p.w / 2, p.y - 16, "Revisi tipis! Injak aja 💪", "#ef4444");
        }
      }
    }

    // Quest Chests (Photo Memories!)
    for (const ch of this.chests) {
      ch.glowPhase += dt * 4;
      if (!ch.opened && this._aabb(p, { x: ch.x - 10, y: ch.y - 10, w: ch.w + 20, h: ch.h + 15 })) {
        ch.opened = true;
        this.unlockedQuests.add(ch.questIndex + 1);
        this.score += 50;
        this.audio.playQuestUnlock();
        this._spawnSparkles(ch.x + ch.w / 2, ch.y, "#fde047", 28);
        this._addFloatingText(ch.x + ch.w / 2, ch.y - 24, "📸 Kenangan Terbuka!", "#0284c7");
        this.pause();
        this._emitHud();
        if (this.cb.onQuestUnlock) {
          this.cb.onQuestUnlock(ch.questIndex);
        }
        return;
      }
    }

    // Check Grand Sempro Flagpole!
    if (!this.victoryTriggered && this.flagpole) {
      if (p.x + p.w >= this.flagpole.x - 10) {
        this.victoryTriggered = true;
        this.unlockedQuests.add(5);
        this.score += 100;
        this.state = "victory_anim";
        this.victoryTimer = 0;
        this.flagProgress = 0;
        p.vx = 0;
        p.carryingBouquet = true;
        this.audio.startVictoryMusic();
        this._emitHud();
        // Initial burst of celebratory fireworks
        this._spawnFirework(this.flagpole.x - 60, 150);
        this._spawnFirework(this.flagpole.x + 80, 130);
        this._addFloatingText(this.flagpole.x, 120, "🎓 SELAMAT SEMPRO BELA! 🎉", "#eab308");
      }
    }

    // Update current zone (1..5)
    const newZone = Math.min(5, Math.max(1, Math.floor(p.x / 1320) + 1));
    if (newZone !== this.currentZone) {
      this.currentZone = newZone;
      const q = this.config.quests[newZone - 1];
      if (q) {
        this._addFloatingText(p.x + p.w / 2, p.y - 36, `✨ ${q.zoneName}`, "#38bdf8");
      }
      this._emitHud();
    }

    // Smooth camera follow
    const targetCam = Math.max(0, Math.min(this.WORLD_W - this.W, p.x - this.W * 0.36));
    this.cameraX += (targetCam - this.cameraX) * Math.min(1, dt * 8);

    // Rain update
    for (const r of this.raindrops) {
      r.y += r.speed * dt;
      r.x -= 65 * dt;
      if (r.y > this.H) { r.y = -15; r.x = Math.random() * (this.W + 100); }
    }
  }

  _updateVictoryAnim(dt) {
    this._updateAmbient(dt);
    this.victoryTimer += dt;
    this.flagProgress = Math.min(1, this.victoryTimer / 1.15);

    const p = this.player;
    p.facing = 1;

    // Gravity onto ground / golden podium
    const onPodium = p.x + p.w / 2 >= this.flagpole.podiumX - 24 && p.x + p.w / 2 <= this.flagpole.podiumX + 68;
    const floorY = onPodium ? this.GROUND_Y - 32 : this.GROUND_Y;
    p.vy += this.GRAVITY * dt;
    p.y += p.vy * dt;
    if (p.y + p.h >= floorY) {
      p.y = floorY - p.h;
      p.onGround = true;
      p.vy = 0;
    } else {
      p.onGround = false;
    }

    // Brief celebration pause (0.75s), then walk continuously to the right off-screen!
    if (this.victoryTimer < 0.75) {
      if (p.onGround && this.victoryTimer > 0.15 && this.victoryTimer < 0.25) {
        p.vy = -300;
        p.onGround = false;
      }
    } else {
      p.vx = 185;
      p.x += p.vx * dt;
      p.walkPhase += dt * 11;
      if (Math.random() < dt * 14) {
        this._spawnSparkles(p.x + 8, p.y + p.h - 8, "#fde047", 1);
      }
    }

    // Keep camera locked near the right end so Bela visibly walks out off the right edge
    const targetCam = this.WORLD_W - this.W;
    this.cameraX += (targetCam - this.cameraX) * Math.min(1, dt * 4.5);

    // Periodic fireworks!
    if (Math.random() < dt * 2.8) {
      const fx = this.cameraX + 140 + Math.random() * (this.W - 280);
      const fy = 80 + Math.random() * 170;
      this._spawnFirework(fx, fy);
      this.audio.playFirework();
    }

    // Smooth fade out as Bela crosses the right edge of the screen
    const rightEdge = this.cameraX + this.W;
    if (p.x > rightEdge - 90) {
      this.exitFadeAlpha = Math.min(1, (p.x - (rightEdge - 90)) / 145);
    } else {
      this.exitFadeAlpha = 0;
    }

    // Once Bela has walked completely off-screen to the right -> close game & open next page!
    if (p.x > rightEdge + 60) {
      this.close();
      if (this.cb.onGameComplete) {
        this.cb.onGameComplete();
      }
    }
  }

  _hitMysteryBlock(mb) {
    mb.used = true;
    mb.bumpOffset = -10;
    this.score += 15;
    this.audio.playBump();
    const quotes = this.config.mysteryQuotes || ["Semangat Bela! 💙"];
    const text = quotes[mb.quoteIdx % quotes.length];
    this._spawnSparkles(mb.x + mb.w / 2, mb.y, "#fde047", 14);
    this._addFloatingText(mb.x + mb.w / 2, mb.y - 16, text, "#f59e0b");
    this._emitHud();
  }

  _aabb(a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  }

  _emitHud() {
    if (this.cb.onHudUpdate) {
      this.cb.onHudUpdate({
        zone: this.currentZone,
        score: this.score,
        unlockedCount: this.unlockedQuests.size,
        unlockedSet: this.unlockedQuests,
        progress: Math.min(1, Math.max(0, this.player.x / (this.flagpole.x)))
      });
    }
  }

  // ---- Particles & Floating Texts ----
  _spawnDust(x, y, count) {
    for (let i = 0; i < count; i++) {
      this.particles.push({
        x, y,
        vx: (Math.random() - 0.5) * 90,
        vy: -20 - Math.random() * 55,
        size: 3 + Math.random() * 3,
        color: "#e2e8f0",
        life: 0.35 + Math.random() * 0.2,
        maxLife: 0.55,
        gravity: 90
      });
    }
  }

  _spawnSparkles(x, y, color, count) {
    const palette = [color, "#ffffff", "#fde047", "#7dd3fc"];
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 60 + Math.random() * 140;
      this.particles.push({
        x, y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 50,
        size: 3 + Math.random() * 4,
        color: palette[i % palette.length],
        life: 0.45 + Math.random() * 0.35,
        maxLife: 0.8,
        gravity: 240
      });
    }
  }

  _spawnFirework(x, y) {
    const colors = ["#f472b6", "#38bdf8", "#fde047", "#4ade80", "#c084fc", "#fb923c"];
    const mainColor = colors[Math.floor(Math.random() * colors.length)];
    for (let i = 0; i < 28; i++) {
      const ang = (Math.PI * 2 * i) / 28 + (Math.random() - 0.5) * 0.2;
      const spd = 70 + Math.random() * 145;
      this.particles.push({
        x, y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        size: 3.5 + Math.random() * 3,
        color: i % 3 === 0 ? "#ffffff" : mainColor,
        life: 0.75 + Math.random() * 0.45,
        maxLife: 1.2,
        gravity: 160
      });
    }
  }

  _addFloatingText(x, y, text, color) {
    this.floatingTexts.push({ x, y, text, color: color || "#0f172a", life: 1.45, maxLife: 1.45 });
  }

  _updateParticles(dt) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += pt.gravity * dt;
      pt.life -= dt;
      if (pt.life <= 0) this.particles.splice(i, 1);
    }
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.y -= 34 * dt;
      ft.life -= dt;
      if (ft.life <= 0) this.floatingTexts.splice(i, 1);
    }
  }

  // ============================================================
  //  RENDERER (Crisp Terraria x Mario Cozy Pixel Art)
  // ============================================================
  _render() {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.W, this.H);

    // 1. Dynamic Biome Sky Gradient smoothly blended by player/camera X
    this._drawSky(ctx);

    // 2. Parallax Hills / Campus Silhouette / Clouds
    this._drawParallaxBackground(ctx);

    // 3. World space
    ctx.save();
    ctx.translate(-Math.round(this.cameraX), 0);

    // Background decorations
    for (const d of this.decor) {
      if (d.x + (d.w || 200) < this.cameraX - 120 || d.x > this.cameraX + this.W + 120) continue;
      this._drawDecor(ctx, d);
    }

    // Ground & Platforms
    for (const s of this.solids) {
      if (s.x + s.w < this.cameraX - 40 || s.x > this.cameraX + this.W + 40) continue;
      this._drawSolid(ctx, s);
    }
    for (const mp of this.movingPlatforms) {
      this._drawSolid(ctx, mp);
    }

    // Mystery ? Blocks
    for (const mb of this.mysteryBlocks) {
      if (mb.x + mb.w < this.cameraX - 40 || mb.x > this.cameraX + this.W + 40) continue;
      this._drawMysteryBlock(ctx, mb);
    }

    // Springs
    for (const sp of this.springs) {
      this._drawSpring(ctx, sp);
    }

    // Quest Chests
    for (const ch of this.chests) {
      if (ch.x + ch.w < this.cameraX - 60 || ch.x > this.cameraX + this.W + 60) continue;
      this._drawChest(ctx, ch);
    }

    // Grand Sempro Flagpole & Podium
    if (this.flagpole && this.flagpole.x > this.cameraX - 200) {
      this._drawFlagpole(ctx);
    }

    // Collectibles
    for (const item of this.collectibles) {
      if (item.collected) continue;
      if (item.x < this.cameraX - 40 || item.x > this.cameraX + this.W + 40) continue;
      this._drawCollectible(ctx, item);
    }

    // Enemies
    for (const en of this.enemies) {
      if (!en.alive && en.squashTimer <= 0) continue;
      if (en.x + en.w < this.cameraX - 60 || en.x > this.cameraX + this.W + 60) continue;
      this._drawEnemy(ctx, en);
    }

    // Fireflies in Zone 4
    this._drawFireflies(ctx);

    // Player: Bela!
    this._drawBela(ctx);

    // Particles
    for (const pt of this.particles) {
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.fillRect(Math.round(pt.x), Math.round(pt.y), pt.size, pt.size);
    }
    ctx.globalAlpha = 1;

    // Floating texts
    for (const ft of this.floatingTexts) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, (ft.life / ft.maxLife) * 1.4);
      ctx.font = "700 14px 'Quicksand', sans-serif";
      ctx.textAlign = "center";
      ctx.lineWidth = 4;
      ctx.strokeStyle = "rgba(255,255,255,0.92)";
      ctx.strokeText(ft.text, ft.x, ft.y);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }

    ctx.restore();

    // 4. Zone 3 Soft Rain overlay
    const centerWorldX = this.cameraX + this.W * 0.5;
    if (centerWorldX > 2580 && centerWorldX < 4020) {
      const alpha = Math.min(
        1,
        Math.min((centerWorldX - 2580) / 220, (4020 - centerWorldX) / 220)
      );
      ctx.save();
      ctx.strokeStyle = `rgba(186, 230, 253, ${0.42 * alpha})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      for (const r of this.raindrops) {
        ctx.moveTo(r.x, r.y);
        ctx.lineTo(r.x - 3, r.y + r.len);
      }
      ctx.stroke();
      ctx.restore();
    }

    // 5. Smooth sky-white curtain fade when Bela walks off-screen at the end
    if (this.exitFadeAlpha > 0) {
      ctx.fillStyle = `rgba(240, 249, 255, ${this.exitFadeAlpha})`;
      ctx.fillRect(0, 0, this.W, this.H);
    }
  }

  _lerpColor(c1, c2, t) {
    const r = Math.round(c1[0] + (c2[0] - c1[0]) * t);
    const g = Math.round(c1[1] + (c2[1] - c1[1]) * t);
    const b = Math.round(c1[2] + (c2[2] - c1[2]) * t);
    return `rgb(${r},${g},${b})`;
  }

  _drawSky(ctx) {
    // 5 biome sky palettes [topRGB, bottomRGB]
    const palettes = [
      [[96, 185, 250], [219, 244, 255]],   // Zone 1: Fresh Morning Blue
      [[249, 148, 102], [254, 235, 195]],  // Zone 2: Warm Sunset Cafe
      [[88, 92, 152], [169, 174, 214]],    // Zone 3: Rainy Lavender Twilight
      [[22, 31, 74], [64, 72, 134]],       // Zone 4: Starry Midnight
      [[251, 191, 36], [254, 249, 195]]    // Zone 5: Golden Sempro Dawn!
    ];
    const centerWorldX = this.cameraX + this.W * 0.4;
    const rawIdx = Math.max(0, Math.min(4, (centerWorldX - 660) / 1320));
    const idx0 = Math.floor(rawIdx);
    const idx1 = Math.min(4, idx0 + 1);
    const t = rawIdx - idx0;

    const topCol = this._lerpColor(palettes[idx0][0], palettes[idx1][0], t);
    const botCol = this._lerpColor(palettes[idx0][1], palettes[idx1][1], t);

    const grad = ctx.createLinearGradient(0, 0, 0, this.H);
    grad.addColorStop(0, topCol);
    grad.addColorStop(1, botCol);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, this.W, this.H);

    // Sun or Moon depending on zone
    if (centerWorldX < 2800) {
      // Morning/Sunset Sun
      const sunY = 82 + Math.max(0, (centerWorldX - 1100) / 1700) * 80;
      ctx.fillStyle = "rgba(254, 240, 138, 0.35)";
      ctx.beginPath();
      ctx.arc(810, sunY, 54, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#fef08a";
      ctx.beginPath();
      ctx.arc(810, sunY, 34, 0, Math.PI * 2);
      ctx.fill();
    } else if (centerWorldX >= 3600 && centerWorldX <= 5500) {
      // Twinkling stars + Crescent Moon
      const nightAlpha = Math.min(1, Math.min((centerWorldX - 3600) / 400, (5500 - centerWorldX) / 400));
      for (const st of this.stars) {
        const twinkle = 0.5 + 0.5 * Math.sin(this.time * 3 + st.phase);
        ctx.fillStyle = `rgba(255, 255, 255, ${nightAlpha * twinkle})`;
        ctx.fillRect(st.x, st.y, st.size, st.size);
      }
      ctx.save();
      ctx.globalAlpha = nightAlpha;
      ctx.fillStyle = "#fef9c3";
      ctx.beginPath();
      ctx.arc(790, 88, 30, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = topCol;
      ctx.beginPath();
      ctx.arc(802, 82, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (centerWorldX > 5100) {
      // Radiant Sempro Sunburst
      ctx.fillStyle = "rgba(255, 251, 235, 0.45)";
      ctx.beginPath();
      ctx.arc(780, 95, 68, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#fffbeb";
      ctx.beginPath();
      ctx.arc(780, 95, 38, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  _drawParallaxBackground(ctx) {
    const cx = this.cameraX;
    // Clouds (0.2x parallax)
    const isNight = cx > 3500 && cx < 5100;
    ctx.fillStyle = isNight ? "rgba(199, 210, 254, 0.25)" : "rgba(255, 255, 255, 0.84)";
    for (const c of this.clouds) {
      const sx = c.x - cx * 0.22;
      if (sx + c.w < -60 || sx > this.W + 60) continue;
      ctx.beginPath();
      ctx.roundRect(sx, c.y, c.w, 26, 13);
      ctx.roundRect(sx + c.w * 0.18, c.y - 14, c.w * 0.55, 24, 12);
      ctx.fill();
    }

    // Far hills / Campus silhouette (0.3x parallax)
    ctx.fillStyle = isNight ? "rgba(49, 46, 129, 0.55)" : "rgba(125, 196, 156, 0.45)";
    ctx.beginPath();
    ctx.moveTo(0, this.H);
    for (let x = 0; x <= this.W + 60; x += 60) {
      const wx = x + cx * 0.28;
      const y = 345 + Math.sin(wx * 0.0045) * 42 + Math.cos(wx * 0.009) * 18;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(this.W, this.H);
    ctx.closePath();
    ctx.fill();

    // Closer hills (0.5x parallax)
    ctx.fillStyle = isNight ? "rgba(30, 41, 90, 0.65)" : "rgba(74, 168, 118, 0.42)";
    ctx.beginPath();
    ctx.moveTo(0, this.H);
    for (let x = 0; x <= this.W + 50; x += 50) {
      const wx = x + cx * 0.48;
      const y = 395 + Math.sin(wx * 0.007 + 1.4) * 28;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(this.W, this.H);
    ctx.closePath();
    ctx.fill();
  }

  _drawSolid(ctx, s) {
    if (s.kind === "ground") {
      // Terraria-style layered ground tiles
      const styles = {
        meadow:      { top: "#4ade80", trim: "#22c55e", body: "#92623c", speck: "#784c2b" },
        cafe:        { top: "#d97706", trim: "#b45309", body: "#78350f", speck: "#5c270b" },
        stone:       { top: "#94a3b8", trim: "#64748b", body: "#475569", speck: "#334155" },
        starry:      { top: "#818cf8", trim: "#6366f1", body: "#312e81", speck: "#1e1b4b" },
        celebration: { top: "#ef4444", trim: "#fbbf24", body: "#e2e8f0", speck: "#cbd5e1" }
      };
      const st = styles[s.style] || styles.meadow;

      // Body dirt/stone
      ctx.fillStyle = st.body;
      ctx.fillRect(s.x, s.y, s.w, s.h);

      // Pixel brick/soil texture
      ctx.fillStyle = st.speck;
      for (let gx = s.x + 8; gx < s.x + s.w - 8; gx += 32) {
        ctx.fillRect(gx, s.y + 24, 14, 8);
        ctx.fillRect(gx + 12, s.y + 48, 12, 8);
        ctx.fillRect(gx + 4, s.y + 72, 16, 8);
      }

      // Top grass / carpet / trim
      ctx.fillStyle = st.top;
      ctx.fillRect(s.x, s.y, s.w, 12);
      ctx.fillStyle = st.trim;
      ctx.fillRect(s.x, s.y + 12, s.w, 5);

      // Terraria grassy tufts for meadow & starry
      if (s.style === "meadow" || s.style === "starry") {
        ctx.fillStyle = st.top;
        for (let gx = s.x + 6; gx < s.x + s.w - 10; gx += 26) {
          ctx.fillRect(gx, s.y - 4, 4, 4);
          ctx.fillRect(gx + 6, s.y - 6, 3, 6);
        }
      }
      return;
    }

    if (s.kind === "stair") {
      ctx.fillStyle = "#f59e0b";
      ctx.fillRect(s.x, s.y, s.w, s.h);
      ctx.fillStyle = "#fde047";
      ctx.fillRect(s.x, s.y, s.w, 6);
      ctx.strokeStyle = "#b45309";
      ctx.lineWidth = 2;
      ctx.strokeRect(s.x + 1, s.y + 1, s.w - 2, s.h - 2);
      return;
    }

    // Floating platforms
    const pStyles = {
      wood:        { fill: "#b45309", top: "#f59e0b", border: "#78350f" },
      meadow_plat: { fill: "#92623c", top: "#4ade80", border: "#15803d" },
      book:        { fill: "#0284c7", top: "#f8fafc", border: "#0369a1" },
      cafe_wood:   { fill: "#92400e", top: "#fbbf24", border: "#78350f" },
      stone_plat:  { fill: "#64748b", top: "#cbd5e1", border: "#334155" },
      cloud:       { fill: "#e0e7ff", top: "#ffffff", border: "#818cf8" }
    };
    const ps = pStyles[s.style] || pStyles.wood;
    ctx.fillStyle = ps.fill;
    ctx.beginPath();
    ctx.roundRect(s.x, s.y, s.w, s.h, 6);
    ctx.fill();
    ctx.fillStyle = ps.top;
    ctx.beginPath();
    ctx.roundRect(s.x + 2, s.y + 2, s.w - 4, 7, 4);
    ctx.fill();
    ctx.strokeStyle = ps.border;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(s.x, s.y, s.w, s.h, 6);
    ctx.stroke();
  }

  _drawMysteryBlock(ctx, mb) {
    const y = mb.y + mb.bumpOffset;
    ctx.save();
    ctx.fillStyle = mb.used ? "#cbd5e1" : "#facc15";
    ctx.beginPath();
    ctx.roundRect(mb.x, y, mb.w, mb.h, 6);
    ctx.fill();
    ctx.strokeStyle = mb.used ? "#64748b" : "#b45309";
    ctx.lineWidth = 3;
    ctx.stroke();

    // Corner rivets
    ctx.fillStyle = mb.used ? "#94a3b8" : "#d97706";
    ctx.fillRect(mb.x + 4, y + 4, 4, 4);
    ctx.fillRect(mb.x + mb.w - 8, y + 4, 4, 4);
    ctx.fillRect(mb.x + 4, y + mb.h - 8, 4, 4);
    ctx.fillRect(mb.x + mb.w - 8, y + mb.h - 8, 4, 4);

    ctx.fillStyle = mb.used ? "#64748b" : "#78350f";
    ctx.font = "900 20px 'Quicksand', sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(mb.used ? "✓" : "?", mb.x + mb.w / 2, y + mb.h / 2 + 1);
    ctx.restore();
  }

  _drawSpring(ctx, sp) {
    const stretch = sp.bounceAnim * 10;
    ctx.fillStyle = "#64748b";
    ctx.fillRect(sp.x + 8, sp.y + 8 - stretch * 0.5, sp.w - 16, 10 + stretch * 0.5);
    ctx.fillStyle = "#ec4899";
    ctx.beginPath();
    ctx.roundRect(sp.x, sp.y - stretch, sp.w, 10, 4);
    ctx.fill();
    ctx.fillStyle = "#fbcfe8";
    ctx.fillRect(sp.x + 6, sp.y + 2 - stretch, sp.w - 12, 3);
  }

  _drawChest(ctx, ch) {
    const glow = 0.45 + 0.35 * Math.sin(ch.glowPhase);
    ctx.save();
    // Magical aura if unopened
    if (!ch.opened) {
      ctx.fillStyle = `rgba(253, 224, 71, ${glow * 0.45})`;
      ctx.beginPath();
      ctx.arc(ch.x + ch.w / 2, ch.y + ch.h / 2, 34, 0, Math.PI * 2);
      ctx.fill();
    }

    // Chest base
    ctx.fillStyle = "#92400e";
    ctx.beginPath();
    ctx.roundRect(ch.x, ch.y + 14, ch.w, ch.h - 14, 5);
    ctx.fill();
    ctx.strokeStyle = "#fde047";
    ctx.lineWidth = 3;
    ctx.stroke();

    // Chest lid
    ctx.fillStyle = ch.opened ? "#78350f" : "#b45309";
    const lidY = ch.opened ? ch.y - 6 : ch.y + 2;
    ctx.beginPath();
    ctx.roundRect(ch.x - 2, lidY, ch.w + 4, 16, 5);
    ctx.fill();
    ctx.strokeStyle = "#fde047";
    ctx.stroke();

    // Lock / Photo icon
    ctx.fillStyle = "#fde047";
    ctx.fillRect(ch.x + ch.w / 2 - 5, ch.y + 14, 10, 12);

    // Floating label above chest
    const bob = Math.sin(this.time * 4 + ch.questIndex) * 4;
    ctx.font = "700 12px 'Quicksand', sans-serif";
    ctx.textAlign = "center";
    const label = ch.opened ? `✓ Quest ${ch.questIndex + 1}` : `📸 Quest ${ch.questIndex + 1}`;
    ctx.fillStyle = "rgba(15, 23, 42, 0.78)";
    ctx.beginPath();
    ctx.roundRect(ch.x + ch.w / 2 - 44, ch.y - 32 + bob, 88, 22, 11);
    ctx.fill();
    ctx.fillStyle = "#fef08a";
    ctx.fillText(label, ch.x + ch.w / 2, ch.y - 17 + bob);
    ctx.restore();
  }

  _drawFlagpole(ctx) {
    const fp = this.flagpole;
    // Marble podium
    ctx.fillStyle = "#f8fafc";
    ctx.fillRect(fp.podiumX - 24, fp.baseY - 26, 92, 26);
    ctx.fillStyle = "#fbbf24";
    ctx.fillRect(fp.podiumX - 28, fp.baseY - 32, 100, 8);

    // Golden pole
    ctx.fillStyle = "#eab308";
    ctx.fillRect(fp.x - 4, fp.topY, 8, fp.baseY - fp.topY);
    // Pole finial star/orb
    ctx.fillStyle = "#fef08a";
    ctx.beginPath();
    ctx.arc(fp.x, fp.topY, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#ca8a04";
    ctx.lineWidth = 2;
    ctx.stroke();

    // Banner Flag (rises up on victory!)
    const flagY = this.victoryTriggered
      ? fp.baseY - 80 - (fp.baseY - fp.topY - 105) * this.flagProgress
      : fp.topY + 20;

    ctx.fillStyle = "#0284c7";
    ctx.beginPath();
    ctx.moveTo(fp.x + 4, flagY);
    ctx.lineTo(fp.x + 122, flagY + 20);
    ctx.lineTo(fp.x + 4, flagY + 42);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "#fde047";
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = "#ffffff";
    ctx.font = "700 11px 'Quicksand', sans-serif";
    ctx.textAlign = "left";
    ctx.fillText("SEMPRO! 🎓", fp.x + 14, flagY + 24);
  }

  _drawDecor(ctx, d) {
    if (d.type === "tree" || d.type === "tree_night") {
      const s = d.scale || 1;
      const trunkW = 18 * s;
      const trunkH = 68 * s;
      ctx.fillStyle = d.type === "tree_night" ? "#475569" : "#78350f";
      ctx.fillRect(d.x - trunkW / 2, d.y - trunkH, trunkW, trunkH);
      // Terraria-style blocky lush canopy
      ctx.fillStyle = d.type === "tree_night" ? "#4338ca" : "#16a34a";
      ctx.beginPath();
      ctx.arc(d.x, d.y - trunkH - 12 * s, 36 * s, 0, Math.PI * 2);
      ctx.arc(d.x - 24 * s, d.y - trunkH + 4 * s, 26 * s, 0, Math.PI * 2);
      ctx.arc(d.x + 24 * s, d.y - trunkH + 4 * s, 26 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = d.type === "tree_night" ? "#6366f1" : "#4ade80";
      ctx.beginPath();
      ctx.arc(d.x - 8 * s, d.y - trunkH - 22 * s, 18 * s, 0, Math.PI * 2);
      ctx.fill();
    } else if (d.type === "flowers") {
      const cols = ["#f472b6", "#fde047", "#38bdf8"];
      for (let i = 0; i < 3; i++) {
        const fx = d.x + i * 22;
        ctx.fillStyle = "#16a34a";
        ctx.fillRect(fx, d.y - 12, 3, 12);
        ctx.fillStyle = cols[i];
        ctx.beginPath();
        ctx.arc(fx + 1.5, d.y - 14, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (d.type === "sign") {
      ctx.fillStyle = "#78350f";
      ctx.fillRect(d.x - 4, d.y - 54, 8, 54);
      ctx.fillStyle = "#fef3c7";
      ctx.strokeStyle = "#92400e";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(d.x - 64, d.y - 74, 128, 30, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#78350f";
      ctx.font = "700 11px 'Quicksand', sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(d.text, d.x, d.y - 55);
    } else if (d.type === "bookshelf") {
      ctx.fillStyle = "#78350f";
      ctx.fillRect(d.x, d.y - 96, 66, 96);
      const bookCols = ["#ef4444", "#3b82f6", "#10b981", "#f59e0b", "#8b5cf6"];
      for (let row = 0; row < 3; row++) {
        ctx.fillStyle = "#451a03";
        ctx.fillRect(d.x + 5, d.y - 90 + row * 30, 56, 22);
        for (let b = 0; b < 5; b++) {
          ctx.fillStyle = bookCols[(row * 3 + b) % bookCols.length];
          ctx.fillRect(d.x + 8 + b * 10, d.y - 86 + row * 30, 7, 18);
        }
      }
    } else if (d.type === "lamp") {
      ctx.fillStyle = "#334155";
      ctx.fillRect(d.x - 3, d.y - 108, 6, 108);
      ctx.fillStyle = "rgba(254, 240, 138, 0.25)";
      ctx.beginPath();
      ctx.arc(d.x, d.y - 112, 32, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#fef08a";
      ctx.beginPath();
      ctx.arc(d.x, d.y - 112, 10, 0, Math.PI * 2);
      ctx.fill();
    } else if (d.type === "arch") {
      ctx.strokeStyle = "#f59e0b";
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.arc(d.x + 55, d.y, 68, Math.PI, 0);
      ctx.stroke();
      ctx.fillStyle = "#0284c7";
      ctx.beginPath();
      ctx.roundRect(d.x - 10, d.y - 84, 130, 26, 8);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.font = "700 12px 'Quicksand', sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("PANGGUNG SEMPRO", d.x + 55, d.y - 67);
    } else if (d.type === "bunting") {
      ctx.strokeStyle = "#94a3b8";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(d.x, d.y);
      ctx.quadraticCurveTo(d.x + d.w / 2, d.y + 38, d.x + d.w, d.y);
      ctx.stroke();
      const flags = ["#f472b6", "#38bdf8", "#facc15", "#4ade80", "#a78bfa"];
      for (let i = 0; i < 12; i++) {
        const t = (i + 0.5) / 12;
        const fx = d.x + d.w * t;
        const fy = d.y + Math.sin(t * Math.PI) * 19;
        ctx.fillStyle = flags[i % flags.length];
        ctx.beginPath();
        ctx.moveTo(fx - 9, fy);
        ctx.lineTo(fx + 9, fy);
        ctx.lineTo(fx, fy + 16);
        ctx.closePath();
        ctx.fill();
      }
    }
  }

  _drawCollectible(ctx, item) {
    ctx.save();
    ctx.fillStyle = "rgba(255, 255, 255, 0.72)";
    ctx.beginPath();
    ctx.arc(item.x, item.y, 17, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#fbbf24";
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.font = "18px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(item.icon, item.x, item.y + 1);
    ctx.restore();
  }

  _drawEnemy(ctx, en) {
    ctx.save();
    const cx = en.x + en.w / 2;
    const cy = en.y + en.h / 2;

    if (!en.alive) {
      // Squashed animation!
      ctx.globalAlpha = Math.max(0, en.squashTimer * 2);
      ctx.fillStyle = "#4ade80";
      ctx.beginPath();
      ctx.roundRect(en.x - 4, en.y + en.h - 10, en.w + 8, 10, 5);
      ctx.fill();
      ctx.restore();
      return;
    }

    if (en.type === "slime") {
      ctx.fillStyle = "#94a3b8";
      ctx.beginPath();
      ctx.roundRect(en.x, en.y + 4, en.w, en.h - 4, [16, 16, 6, 6]);
      ctx.fill();
      ctx.fillStyle = "#0f172a";
      ctx.fillRect(en.x + 10, en.y + 14, 4, 5);
      ctx.fillRect(en.x + 24, en.y + 14, 4, 5);
    } else if (en.type === "ghost") {
      ctx.fillStyle = "rgba(241, 245, 249, 0.92)";
      ctx.beginPath();
      ctx.roundRect(en.x, en.y, en.w, en.h, [18, 18, 4, 4]);
      ctx.fill();
      ctx.fillStyle = "#475569";
      ctx.fillRect(en.x + 9, en.y + 13, 6, 2);
      ctx.fillRect(en.x + 23, en.y + 13, 6, 2);
    } else if (en.type === "stamp") {
      ctx.fillStyle = "#ef4444";
      ctx.beginPath();
      ctx.roundRect(en.x, en.y + 4, en.w, en.h - 4, 6);
      ctx.fill();
      ctx.strokeStyle = "#991b1b";
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = "#ffffff";
      ctx.font = "800 9px 'Quicksand', sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("REVISI", cx, cy + 4);
    } else if (en.type === "cloud") {
      ctx.fillStyle = "#6366f1";
      ctx.beginPath();
      ctx.arc(en.x + 12, cy + 2, 12, 0, Math.PI * 2);
      ctx.arc(en.x + 26, cy + 2, 12, 0, Math.PI * 2);
      ctx.arc(cx, cy - 5, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(en.x + 12, cy - 2, 3, 4);
      ctx.fillRect(en.x + 23, cy - 2, 3, 4);
    } else if (en.type === "question") {
      ctx.fillStyle = "#fbbf24";
      ctx.beginPath();
      ctx.arc(cx, cy, 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#b45309";
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.fillStyle = "#78350f";
      ctx.font = "900 18px 'Quicksand', sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("?", cx, cy + 1);
    }

    // Floating mini-tag
    ctx.font = "700 10px 'Quicksand', sans-serif";
    ctx.textAlign = "center";
    ctx.fillStyle = "#ffffff";
    ctx.strokeStyle = "rgba(15,23,42,0.75)";
    ctx.lineWidth = 3;
    ctx.strokeText(en.label, cx, en.y - 6);
    ctx.fillText(en.label, cx, en.y - 6);
    ctx.restore();
  }

  _drawFireflies(ctx) {
    for (const f of this.fireflies) {
      if (f.x < this.cameraX - 20 || f.x > this.cameraX + this.W + 20) continue;
      const fx = f.x + Math.sin(this.time * 1.4 + f.phase) * 14;
      const fy = f.y + Math.cos(this.time * 1.8 + f.phase) * 10;
      const a = 0.35 + 0.65 * Math.abs(Math.sin(this.time * 2.5 + f.phase));
      ctx.fillStyle = `rgba(253, 224, 71, ${a})`;
      ctx.beginPath();
      ctx.arc(fx, fy, f.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  _drawBela(ctx) {
    const p = this.player;
    ctx.save();

    // Blink gently during brief invulnerability
    if (p.invulnTimer > 0 && Math.floor(p.invulnTimer * 14) % 2 === 0) {
      ctx.globalAlpha = 0.55;
    }

    const cx = Math.round(p.x + p.w / 2);
    const by = Math.round(p.y + p.h);
    const legSwing = p.onGround && Math.abs(p.vx) > 15 ? Math.sin(p.walkPhase) * 4 : 0;
    const bob = p.onGround && Math.abs(p.vx) > 15 ? Math.abs(Math.cos(p.walkPhase)) * 2 : 0;

    // Ground shadow
    if (p.onGround) {
      ctx.fillStyle = "rgba(15, 23, 42, 0.2)";
      ctx.beginPath();
      ctx.ellipse(cx, by, 14, 4, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.translate(cx, by - bob);
    ctx.scale(p.facing, 1);

    // Little sneakers & legs
    ctx.fillStyle = "#1e293b";
    ctx.fillRect(-8 + legSwing, -10, 6, 7);
    ctx.fillRect(2 - legSwing, -10, 6, 7);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(-9 + legSwing, -4, 8, 4);
    ctx.fillRect(1 - legSwing, -4, 8, 4);

    // Skirt / Outfit lower
    ctx.fillStyle = "#1d4ed8";
    ctx.beginPath();
    ctx.roundRect(-11, -21, 22, 13, 3);
    ctx.fill();

    // Cozy Sky-Blue Sweater / Cardigan
    ctx.fillStyle = "#38bdf8";
    ctx.beginPath();
    ctx.roundRect(-11, -33, 22, 14, 4);
    ctx.fill();
    // White collar accent
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(-4, -33, 8, 4);

    // Cute backpack (thesis bag!)
    ctx.fillStyle = "#f472b6";
    ctx.beginPath();
    ctx.roundRect(-15, -31, 6, 13, 3);
    ctx.fill();

    // Sempro Sash if victory!
    if (p.carryingBouquet) {
      ctx.strokeStyle = "#facc15";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-8, -32);
      ctx.lineTo(8, -19);
      ctx.stroke();
    }

    // Back hair
    ctx.fillStyle = "#3b2314";
    ctx.beginPath();
    ctx.roundRect(-13, -47, 26, 20, 8);
    ctx.fill();

    // Face
    ctx.fillStyle = "#fde2c8";
    ctx.beginPath();
    ctx.roundRect(-9, -45, 19, 15, 6);
    ctx.fill();

    // Bangs / Front hair
    ctx.fillStyle = "#3b2314";
    ctx.beginPath();
    ctx.roundRect(-11, -48, 22, 7, 4);
    ctx.fill();

    // Cute headband / ribbon
    ctx.fillStyle = "#f472b6";
    ctx.fillRect(-8, -48, 16, 3);
    ctx.beginPath();
    ctx.arc(-5, -49, 3.5, 0, Math.PI * 2);
    ctx.fill();

    // Eyes & blush
    ctx.fillStyle = "#0f172a";
    ctx.fillRect(0, -39, 3, 4);
    ctx.fillRect(6, -39, 3, 4);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(1, -39, 1.2, 1.5);
    ctx.fillRect(7, -39, 1.2, 1.5);
    ctx.fillStyle = "rgba(244, 114, 182, 0.55)";
    ctx.fillRect(-2, -35, 3, 2);
    ctx.fillRect(7, -35, 3, 2);

    // Holding a tiny thesis proposal or victory flower bouquet!
    if (p.carryingBouquet) {
      ctx.fillStyle = "#22c55e";
      ctx.fillRect(10, -29, 3, 10);
      ctx.fillStyle = "#f472b6";
      ctx.beginPath();
      ctx.arc(11, -31, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#fde047";
      ctx.beginPath();
      ctx.arc(15, -28, 3.5, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Cute notebook/proposal in hand
      ctx.fillStyle = "#f8fafc";
      ctx.fillRect(9, -27, 7, 9);
      ctx.fillStyle = "#0284c7";
      ctx.fillRect(9, -27, 2, 9);
    }

    ctx.restore();

    // Subtle floating name tag above Bela
    ctx.save();
    ctx.font = "700 11px 'Quicksand', sans-serif";
    ctx.textAlign = "center";
    const nameText = this.config.playerName || "Bela";
    ctx.fillStyle = "rgba(255, 255, 255, 0.85)";
    ctx.beginPath();
    ctx.roundRect(cx - 24, p.y - 22, 48, 17, 8);
    ctx.fill();
    ctx.fillStyle = "#0369a1";
    ctx.fillText(nameText, cx, p.y - 10);
    ctx.restore();
  }
}

window.SemproGame = SemproGame;
