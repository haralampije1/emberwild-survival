export class Game {
    constructor() {
        this.canvas = document.getElementById('world-canvas');
        this.entityCanvas = document.getElementById('entity-canvas');
        this.uiCanvas = document.getElementById('ui-canvas');
        this.ctx = this.canvas.getContext('2d');
        this.entityCtx = this.entityCanvas.getContext('2d');
        this.uiCtx = this.uiCanvas.getContext('2d');

        this.tileSize = 32;
        this.worldWidth = 120;
        this.worldHeight = 120;
        this.viewWidth = 0;
        this.viewHeight = 0;
        this.cameraX = 0;
        this.cameraY = 0;

        this.player = null;
        this.entities = [];
        this.resources = [];
        this.structures = [];
        this.particles = [];
        this.messages = [];

        this.dayCycle = 0;
        this.dayLength = 24000;
        this.currentDay = 1;
        this.isNight = false;

        this.keys = {};
        this.mouse = { x: 0, y: 0, down: false };
        this.selectedSlot = 0;
        this.craftingOpen = false;
        this.gameState = 'title';
        this.lastTime = 0;
        this.running = false;

        this.inventory = Array(8).fill(null);
        this.inventory[0] = { id: 'hand', name: 'Hand', icon: 'hand', count: 1, type: 'tool', damage: 1, durability: Infinity };
        this.inventory[1] = { id: 'stone_pickaxe', name: 'Stone Pickaxe', icon: 'pickaxe', count: 1, type: 'tool', damage: 3, mining: 2, durability: 100, maxDurability: 100 };

        this.recipes = this.initRecipes();
        this.world = null;
        this.minimapCache = null;
        this.minimapDirty = true;

        this.spriteCache = {};
        this.generateSprites();

        this.bindEvents();
    }

    initRecipes() {
        return {
            tools: [
                { id: 'stone_axe', name: 'Stone Axe', icon: 'axe', type: 'tool', damage: 4, chopping: 3, durability: 150, maxDurability: 150, costs: { wood: 10, stone: 5 } },
                { id: 'stone_pickaxe', name: 'Stone Pickaxe', icon: 'pickaxe', type: 'tool', damage: 3, mining: 2, durability: 100, maxDurability: 100, costs: { wood: 5, stone: 10 } },
                { id: 'stone_sword', name: 'Stone Sword', icon: 'sword', type: 'tool', damage: 8, durability: 120, maxDurability: 120, costs: { wood: 5, stone: 8 } },
                { id: 'bow', name: 'Bow', icon: 'bow', type: 'tool', damage: 10, ranged: true, durability: 80, maxDurability: 80, costs: { wood: 15, string: 3 } },
            ],
            structures: [
                { id: 'campfire', name: 'Campfire', icon: 'campfire', type: 'structure', health: 100, provides: { warmth: 30, light: 50, cook: true }, costs: { wood: 20, stone: 10 } },
                { id: 'wall', name: 'Stone Wall', icon: 'wall', type: 'structure', health: 200, solid: true, costs: { stone: 15 } },
                { id: 'door', name: 'Wooden Door', icon: 'door', type: 'structure', health: 100, solid: true, interactive: true, costs: { wood: 10, iron: 2 } },
                { id: 'chest', name: 'Storage Chest', icon: 'chest', type: 'structure', health: 80, storage: 16, costs: { wood: 15 } },
                { id: 'workbench', name: 'Workbench', icon: 'workbench', type: 'structure', health: 100, crafting: true, costs: { wood: 20, stone: 10 } },
            ],
            consumables: [
                { id: 'cooked_meat', name: 'Cooked Meat', icon: 'meat_cooked', type: 'consumable', hunger: 30, health: 5, costs: { raw_meat: 1 }, requires: 'campfire' },
                { id: 'bandage', name: 'Bandage', icon: 'bandage', type: 'consumable', health: 20, costs: { cloth: 2 } },
                { id: 'torch', name: 'Torch', icon: 'torch', type: 'consumable', light: 30, duration: 300, costs: { wood: 3, cloth: 1 } },
            ]
        };
    }

    generateSprites() {
        const createSprite = (name, drawFn, size = 32) => {
            const canvas = document.createElement('canvas');
            canvas.width = size;
            canvas.height = size;
            const ctx = canvas.getContext('2d');
            drawFn(ctx, size);
            this.spriteCache[name] = canvas;
        };

        createSprite('player', (ctx, s) => {
            ctx.fillStyle = '#4a90d9';
            ctx.beginPath();
            ctx.ellipse(s/2, s/2 - 2, s/3, s/2.5, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#2a5a8a';
            ctx.beginPath();
            ctx.ellipse(s/2, s/2 - 6, s/4, s/3.5, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#fff';
            ctx.beginPath();
            ctx.arc(s/2 - 4, s/2 - 8, 2, 0, Math.PI * 2);
            ctx.arc(s/2 + 4, s/2 - 8, 2, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#000';
            ctx.beginPath();
            ctx.arc(s/2 - 4, s/2 - 8, 1, 0, Math.PI * 2);
            ctx.arc(s/2 + 4, s/2 - 8, 1, 0, Math.PI * 2);
            ctx.fill();
        });

        createSprite('wolf', (ctx, s) => {
            ctx.fillStyle = '#5a5a5a';
            ctx.beginPath();
            ctx.ellipse(s/2, s/2 + 2, s/2.5, s/3, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#3a3a3a';
            ctx.beginPath();
            ctx.ellipse(s/2 - 8, s/2 - 6, s/5, s/4, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#ff0000';
            ctx.beginPath();
            ctx.arc(s/2 - 10, s/2 - 8, 1.5, 0, Math.PI * 2);
            ctx.arc(s/2 - 6, s/2 - 8, 1.5, 0, Math.PI * 2);
            ctx.fill();
        }, 40);

        createSprite('bear', (ctx, s) => {
            ctx.fillStyle = '#3d2b1f';
            ctx.beginPath();
            ctx.ellipse(s/2, s/2, s/2.2, s/2.5, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#2a1d14';
            ctx.beginPath();
            ctx.ellipse(s/2 - 10, s/2 - 8, s/4.5, s/4, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#ff0000';
            ctx.beginPath();
            ctx.arc(s/2 - 12, s/2 - 10, 2, 0, Math.PI * 2);
            ctx.arc(s/2 - 6, s/2 - 10, 2, 0, Math.PI * 2);
            ctx.fill();
        }, 56);

        createSprite('tree', (ctx, s) => {
            ctx.fillStyle = '#2d4a1e';
            ctx.fillRect(s/2 - 4, s/2, 8, s/2);
            ctx.fillStyle = '#1a6b2e';
            ctx.beginPath();
            ctx.moveTo(s/2, s/3);
            ctx.lineTo(s/2 - 14, s/2 + 4);
            ctx.lineTo(s/2 + 14, s/2 + 4);
            ctx.closePath();
            ctx.fill();
            ctx.beginPath();
            ctx.moveTo(s/2, s/5);
            ctx.lineTo(s/2 - 18, s/2);
            ctx.lineTo(s/2 + 18, s/2);
            ctx.closePath();
            ctx.fill();
        });

        createSprite('rock', (ctx, s) => {
            ctx.fillStyle = '#6b6b6b';
            ctx.beginPath();
            ctx.moveTo(s/2, 4);
            ctx.lineTo(s - 4, s/3);
            ctx.lineTo(s - 2, s - 4);
            ctx.lineTo(s/2 + 6, s - 2);
            ctx.lineTo(6, s - 4);
            ctx.lineTo(2, s/3);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = '#555';
            ctx.fillRect(s/2 - 2, s/2 - 2, 4, 4);
        });

        createSprite('bush', (ctx, s) => {
            ctx.fillStyle = '#2d5a1a';
            ctx.beginPath();
            ctx.arc(s/2, s/2 + 4, s/2.8, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#e8a020';
            for (let i = 0; i < 5; i++) {
                const angle = (i / 5) * Math.PI * 2;
                ctx.beginPath();
                ctx.arc(s/2 + Math.cos(angle) * 8, s/2 + 4 + Math.sin(angle) * 8, 3, 0, Math.PI * 2);
                ctx.fill();
            }
        });

        createSprite('grass', (ctx, s) => {
            ctx.fillStyle = '#1a4a1e';
            ctx.fillRect(0, 0, s, s);
            ctx.fillStyle = '#2a5a2e';
            for (let i = 0; i < 20; i++) {
                const x = Math.random() * s;
                const y = Math.random() * s;
                const h = 3 + Math.random() * 6;
                ctx.fillRect(x, y, 1, h);
            }
        });

        createSprite('dirt', (ctx, s) => {
            ctx.fillStyle = '#4a3a2a';
            ctx.fillRect(0, 0, s, s);
            ctx.fillStyle = '#5a4a3a';
            for (let i = 0; i < 15; i++) {
                ctx.fillRect(Math.random() * s, Math.random() * s, 2, 2);
            }
        });

        createSprite('water', (ctx, s) => {
            const grad = ctx.createLinearGradient(0, 0, 0, s);
            grad.addColorStop(0, '#1a3a6a');
            grad.addColorStop(1, '#0a2a4a');
            ctx.fillStyle = grad;
            ctx.fillRect(0, 0, s, s);
            ctx.fillStyle = 'rgba(255,255,255,0.1)';
            for (let i = 0; i < 5; i++) {
                ctx.fillRect(0, i * 6 + (Date.now() / 100) % 6, s, 1);
            }
        });

        createSprite('campfire', (ctx, s) => {
            ctx.fillStyle = '#3a2a1a';
            for (let i = 0; i < 6; i++) {
                const angle = (i / 6) * Math.PI * 2;
                ctx.fillRect(s/2 + Math.cos(angle) * 10 - 2, s/2 + Math.sin(angle) * 10 - 2, 4, 8);
            }
            ctx.fillStyle = '#ff4400';
            for (let i = 0; i < 8; i++) {
                const x = s/2 + (Math.random() - 0.5) * 10;
                const y = s/2 + (Math.random() - 0.5) * 10 - 4;
                const h = 6 + Math.random() * 8;
                ctx.fillRect(x, y, 2, h);
            }
            ctx.fillStyle = '#ffaa00';
            for (let i = 0; i < 5; i++) {
                const x = s/2 + (Math.random() - 0.5) * 8;
                const y = s/2 + (Math.random() - 0.5) * 8 - 8;
                const h = 4 + Math.random() * 6;
                ctx.fillRect(x, y, 2, h);
            }
        });

        createSprite('wall', (ctx, s) => {
            ctx.fillStyle = '#5a5a5a';
            ctx.fillRect(0, 0, s, s);
            ctx.fillStyle = '#4a4a4a';
            for (let y = 0; y < s; y += 8) {
                for (let x = (y / 8) % 2 * 8; x < s; x += 16) {
                    ctx.fillRect(x, y, 14, 6);
                }
            }
            ctx.strokeStyle = '#3a3a3a';
            ctx.lineWidth = 2;
            ctx.strokeRect(1, 1, s - 2, s - 2);
        });

        createSprite('door', (ctx, s) => {
            ctx.fillStyle = '#4a3a2a';
            ctx.fillRect(0, 0, s, s);
            ctx.fillStyle = '#3a2a1a';
            ctx.fillRect(4, 4, s - 8, s - 8);
            ctx.fillStyle = '#c9a040';
            ctx.beginPath();
            ctx.arc(s/2, s/2 - 4, 3, 0, Math.PI * 2);
            ctx.fill();
        });

        createSprite('chest', (ctx, s) => {
            ctx.fillStyle = '#4a3a2a';
            ctx.fillRect(2, 4, s - 4, s - 8);
            ctx.fillStyle = '#5a4a3a';
            ctx.fillRect(4, 2, s - 8, 6);
            ctx.fillStyle = '#c9a040';
            ctx.fillRect(s/2 - 2, 4, 4, 6);
        });

        createSprite('workbench', (ctx, s) => {
            ctx.fillStyle = '#3a2a1a';
            ctx.fillRect(0, s - 6, s, 6);
            ctx.fillRect(0, 0, 6, s);
            ctx.fillRect(s - 6, 0, 6, s);
            ctx.fillStyle = '#4a3a2a';
            ctx.fillRect(6, 6, s - 12, s - 12);
            ctx.strokeStyle = '#2a1a10';
            ctx.lineWidth = 1;
            for (let i = 0; i < 4; i++) {
                ctx.beginPath();
                ctx.moveTo(8, 8 + i * 6);
                ctx.lineTo(s - 8, 8 + i * 6);
                ctx.stroke();
            }
        });

        createSprite('hand', (ctx, s) => {
            ctx.fillStyle = '#d4a574';
            ctx.beginPath();
            ctx.moveTo(s/2, s - 4);
            ctx.lineTo(s/2 - 8, s/2);
            ctx.lineTo(s/2 - 4, s/2);
            ctx.lineTo(s/2 - 4, 4);
            ctx.lineTo(s/2 + 4, 4);
            ctx.lineTo(s/2 + 4, s/2);
            ctx.lineTo(s/2 + 8, s/2);
            ctx.closePath();
            ctx.fill();
        });

        createSprite('axe', (ctx, s) => {
            ctx.fillStyle = '#3a3a3a';
            ctx.fillRect(s/2 - 1, 4, 2, 20);
            ctx.fillStyle = '#6a5a4a';
            ctx.beginPath();
            ctx.moveTo(s/2 - 8, 8);
            ctx.lineTo(s/2, 4);
            ctx.lineTo(s/2 + 8, 8);
            ctx.lineTo(s/2 + 4, 16);
            ctx.lineTo(s/2 - 4, 16);
            ctx.closePath();
            ctx.fill();
        });

        createSprite('pickaxe', (ctx, s) => {
            ctx.fillStyle = '#3a3a3a';
            ctx.fillRect(s/2 - 1, 4, 2, 20);
            ctx.fillStyle = '#5a5a5a';
            ctx.beginPath();
            ctx.moveTo(s/2 - 8, 6);
            ctx.lineTo(s/2, 2);
            ctx.lineTo(s/2 + 8, 6);
            ctx.lineTo(s/2 + 2, 14);
            ctx.lineTo(s/2 - 2, 14);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = '#4a4a4a';
            ctx.beginPath();
            ctx.moveTo(s/2 - 2, 10);
            ctx.lineTo(s/2 + 8, 16);
            ctx.lineTo(s/2 + 10, 14);
            ctx.lineTo(s/2, 8);
            ctx.closePath();
            ctx.fill();
        });

        createSprite('sword', (ctx, s) => {
            ctx.fillStyle = '#3a2a1a';
            ctx.fillRect(s/2 - 2, 18, 4, 10);
            ctx.fillStyle = '#c9c9c9';
            ctx.beginPath();
            ctx.moveTo(s/2, 4);
            ctx.lineTo(s/2 - 6, 18);
            ctx.lineTo(s/2 - 2, 18);
            ctx.lineTo(s/2 - 2, 28);
            ctx.lineTo(s/2 + 2, 28);
            ctx.lineTo(s/2 + 2, 18);
            ctx.lineTo(s/2 + 6, 18);
            ctx.closePath();
            ctx.fill();
        });

        createSprite('bow', (ctx, s) => {
            ctx.strokeStyle = '#4a3a2a';
            ctx.lineWidth = 3;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.arc(s/2, s/2, s/2.5, Math.PI * 0.3, Math.PI * 1.7);
            ctx.stroke();
            ctx.strokeStyle = '#aaa';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(s/2 + 12, s/2 - 12);
            ctx.lineTo(s/2 + 12, s/2 + 12);
            ctx.stroke();
        });

        createSprite('meat_raw', (ctx, s) => {
            ctx.fillStyle = '#aa3333';
            ctx.beginPath();
            ctx.ellipse(s/2, s/2, s/3, s/4, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#cc4444';
            ctx.fillRect(s/2 - 4, s/2 - 2, 8, 2);
        });

        createSprite('meat_cooked', (ctx, s) => {
            ctx.fillStyle = '#8a3a1a';
            ctx.beginPath();
            ctx.ellipse(s/2, s/2, s/3, s/4, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#aa5533';
            ctx.fillRect(s/2 - 6, s/2 - 2, 12, 2);
            ctx.fillRect(s/2 - 4, s/2 + 1, 8, 1);
        });

        createSprite('bandage', (ctx, s) => {
            ctx.fillStyle = '#fff';
            ctx.fillRect(s/2 - 8, s/2 - 5, 16, 10);
            ctx.fillStyle = '#c00';
            ctx.fillRect(s/2 - 2, s/2 - 5, 4, 10);
            ctx.fillRect(s/2 - 8, s/2 - 1, 16, 2);
        });

        createSprite('torch', (ctx, s) => {
            ctx.fillStyle = '#3a2a1a';
            ctx.fillRect(s/2 - 1, s/2, 2, s/2 - 2);
            ctx.fillStyle = '#ff4400';
            ctx.beginPath();
            ctx.moveTo(s/2 - 6, s/2);
            ctx.lineTo(s/2, s/2 - 10);
            ctx.lineTo(s/2 + 6, s/2);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = '#ffaa00';
            ctx.beginPath();
            ctx.moveTo(s/2 - 4, s/2);
            ctx.lineTo(s/2, s/2 - 6);
            ctx.lineTo(s/2 + 4, s/2);
            ctx.closePath();
            ctx.fill();
        });

        createSprite('string', (ctx, s) => {
            ctx.strokeStyle = '#aaa';
            ctx.lineWidth = 2;
            ctx.lineCap = 'round';
            for (let i = 0; i < 4; i++) {
                ctx.beginPath();
                ctx.moveTo(s/2 - 8, s/2 - 6 + i * 4);
                ctx.lineTo(s/2 + 8, s/2 - 6 + i * 4);
                ctx.stroke();
            }
        });

        createSprite('cloth', (ctx, s) => {
            ctx.fillStyle = '#eee';
            ctx.fillRect(4, 4, s - 8, s - 8);
            ctx.strokeStyle = '#ccc';
            ctx.lineWidth = 1;
            for (let i = 0; i < 4; i++) {
                ctx.beginPath();
                ctx.moveTo(4, 4 + i * 6);
                ctx.lineTo(s - 4, 4 + i * 6);
                ctx.stroke();
                ctx.beginPath();
                ctx.moveTo(4 + i * 6, 4);
                ctx.lineTo(4 + i * 6, s - 4);
                ctx.stroke();
            }
        });

        createSprite('iron', (ctx, s) => {
            ctx.fillStyle = '#aaa';
            ctx.fillRect(4, 4, s - 8, s - 8);
            const grad = ctx.createLinearGradient(0, 0, s, s);
            grad.addColorStop(0, '#fff');
            grad.addColorStop(1, '#888');
            ctx.fillStyle = grad;
            ctx.fillRect(6, 6, s - 12, s - 12);
        });

        console.log('Sprites generated:', Object.keys(this.spriteCache).length);
    }

    bindEvents() {
        window.addEventListener('keydown', (e) => {
            this.keys[e.code] = true;
            if (e.code === 'KeyE') this.toggleInventory();
            if (e.code === 'KeyC') this.toggleCrafting();
            if (e.code === 'Space') { e.preventDefault(); this.interact(); }
            if (e.code >= 'Digit1' && e.code <= 'Digit8') {
                this.selectedSlot = parseInt(e.code[5]) - 1;
                this.updateInventoryUI();
            }
            if (e.code === 'Escape') {
                if (this.craftingOpen) this.closeCrafting();
            }
        });

        window.addEventListener('keyup', (e) => {
            this.keys[e.code] = false;
        });

        this.entityCanvas.addEventListener('mousemove', (e) => {
            const rect = this.entityCanvas.getBoundingClientRect();
            this.mouse.x = e.clientX - rect.left;
            this.mouse.y = e.clientY - rect.top;
        });

        this.entityCanvas.addEventListener('mousedown', () => this.mouse.down = true);
        this.entityCanvas.addEventListener('mouseup', () => this.mouse.down = false);
        this.entityCanvas.addEventListener('contextmenu', (e) => e.preventDefault());

        document.getElementById('start-btn').addEventListener('click', () => this.startGame());
        document.getElementById('restart-btn').addEventListener('click', () => this.startGame());
        document.getElementById('close-crafting').addEventListener('click', () => this.closeCrafting());

        window.addEventListener('resize', () => this.resize());
    }

    resize() {
        this.viewWidth = window.innerWidth;
        this.viewHeight = window.innerHeight;
        this.canvas.width = this.viewWidth;
        this.canvas.height = this.viewHeight;
        this.entityCanvas.width = this.viewWidth;
        this.entityCanvas.height = this.viewHeight;
        this.uiCanvas.width = this.viewWidth;
        this.uiCanvas.height = this.viewHeight;
    }

    init() {
        this.resize();
        this.createWorld();
        this.spawnPlayer();
        this.spawnEntities();
        this.buildInventoryUI();
        this.buildCraftingUI();
        this.lastTime = performance.now();
        this.running = true;
        requestAnimationFrame((t) => this.loop(t));
    }

    createWorld() {
        this.world = new Array(this.worldHeight).fill(null).map(() => new Array(this.worldWidth).fill(null).map(() => ({ type: 'grass', resources: {} })));

        const noise = (x, y, scale) => {
            const n = Math.sin(x * scale + 100) * Math.cos(y * scale + 200) + Math.sin(x * scale * 2.3 + 300) * Math.cos(y * scale * 2.1 + 400);
            return (n + 1) / 2;
        };

        for (let y = 0; y < this.worldHeight; y++) {
            for (let x = 0; x < this.worldWidth; x++) {
                const n1 = noise(x, y, 0.05);
                const n2 = noise(x, y, 0.1);
                const n3 = noise(x, y, 0.02);

                if (n3 > 0.7) {
                    this.world[y][x] = { type: 'water', resources: {} };
                } else if (n1 > 0.65) {
                    this.world[y][x] = { type: 'dirt', resources: { stone: Math.floor(n2 * 3) + 1 } };
                } else if (n1 > 0.45) {
                    this.world[y][x] = { type: 'grass', resources: {} };
                } else {
                    this.world[y][x] = { type: 'grass', resources: { wood: 1 } };
                }
            }
        }

        for (let i = 0; i < 150; i++) {
            const x = Math.floor(Math.random() * this.worldWidth);
            const y = Math.floor(Math.random() * this.worldHeight);
            if (this.world[y][x].type === 'grass' && Math.random() < 0.7) {
                this.resources.push({ type: 'tree', x: x * this.tileSize + this.tileSize/2, y: y * this.tileSize + this.tileSize/2, health: 50, maxHealth: 50, drops: { wood: 3 } });
            }
        }

        for (let i = 0; i < 80; i++) {
            const x = Math.floor(Math.random() * this.worldWidth);
            const y = Math.floor(Math.random() * this.worldHeight);
            if (this.world[y][x].type === 'dirt' && Math.random() < 0.6) {
                this.resources.push({ type: 'rock', x: x * this.tileSize + this.tileSize/2, y: y * this.tileSize + this.tileSize/2, health: 80, maxHealth: 80, drops: { stone: 4 } });
            }
        }

        for (let i = 0; i < 60; i++) {
            const x = Math.floor(Math.random() * this.worldWidth);
            const y = Math.floor(Math.random() * this.worldHeight);
            if (this.world[y][x].type === 'grass' && Math.random() < 0.5) {
                this.resources.push({ type: 'bush', x: x * this.tileSize + this.tileSize/2, y: y * this.tileSize + this.tileSize/2, health: 20, maxHealth: 20, drops: { berries: 2, string: 1 } });
            }
        }
    }

    spawnPlayer() {
        let spawnX = this.worldWidth / 2 * this.tileSize;
        let spawnY = this.worldHeight / 2 * this.tileSize;

        for (let r = 0; r < 50; r++) {
            for (let angle = 0; angle < Math.PI * 2; angle += 0.2) {
                const x = Math.floor((this.worldWidth / 2 + Math.cos(angle) * r) * this.tileSize);
                const y = Math.floor((this.worldHeight / 2 + Math.sin(angle) * r) * this.tileSize);
                const tx = Math.floor(x / this.tileSize);
                const ty = Math.floor(y / this.tileSize);
                if (tx >= 0 && tx < this.worldWidth && ty >= 0 && ty < this.worldHeight && this.world[ty][tx].type === 'grass') {
                    spawnX = x;
                    spawnY = y;
                    r = 100;
                    break;
                }
            }
        }

        this.player = {
            x: spawnX,
            y: spawnY,
            width: 24,
            height: 24,
            speed: 180,
            sprintSpeed: 280,
            health: 100,
            maxHealth: 100,
            hunger: 100,
            maxHunger: 100,
            stamina: 100,
            maxStamina: 100,
            warmth: 100,
            maxWarmth: 100,
            attackCooldown: 0,
            invulnerable: 0,
            facing: 1,
            animFrame: 0,
            animTime: 0
        };
        this.cameraX = this.player.x - this.viewWidth / 2;
        this.cameraY = this.player.y - this.viewHeight / 2;
        this.clampCamera();
    }

    spawnEntities() {
        for (let i = 0; i < 12; i++) {
            this.spawnWolf();
        }
        for (let i = 0; i < 3; i++) {
            this.spawnBear();
        }
    }

    spawnWolf() {
        let x, y;
        for (let attempt = 0; attempt < 50; attempt++) {
            x = Math.random() * this.worldWidth * this.tileSize;
            y = Math.random() * this.worldHeight * this.tileSize;
            const dist = Math.hypot(x - this.player.x, y - this.player.y);
            if (dist > 400) break;
        }
        this.entities.push({
            type: 'wolf',
            x, y,
            width: 32,
            height: 24,
            speed: 120,
            health: 30,
            maxHealth: 30,
            damage: 8,
            attackRange: 30,
            attackCooldown: 0,
            aiState: 'wander',
            aiTimer: Math.random() * 5,
            target: null,
            facing: Math.random() > 0.5 ? 1 : -1,
            animFrame: 0,
            animTime: 0
        });
    }

    spawnBear() {
        let x, y;
        for (let attempt = 0; attempt < 50; attempt++) {
            x = Math.random() * this.worldWidth * this.tileSize;
            y = Math.random() * this.worldHeight * this.tileSize;
            const dist = Math.hypot(x - this.player.x, y - this.player.y);
            if (dist > 600) break;
        }
        this.entities.push({
            type: 'bear',
            x, y,
            width: 48,
            height: 36,
            speed: 90,
            health: 120,
            maxHealth: 120,
            damage: 20,
            attackRange: 45,
            attackCooldown: 0,
            aiState: 'wander',
            aiTimer: Math.random() * 5,
            target: null,
            facing: Math.random() > 0.5 ? 1 : -1,
            animFrame: 0,
            animTime: 0
        });
    }

    startGame() {
        this.gameState = 'playing';
        document.getElementById('title-screen').style.display = 'none';
        document.getElementById('death-screen').classList.remove('open');
        this.player.health = this.player.maxHealth;
        this.player.hunger = this.player.maxHunger;
        this.player.stamina = this.player.maxStamina;
        this.player.warmth = this.player.maxWarmth;
        this.currentDay = 1;
        this.dayCycle = 0;
        this.entities = [];
        this.structures = [];
        this.particles = [];
        this.messages = [];
        this.spawnEntities();
        this.updateStatsUI();
    }

    toggleInventory() {
        if (this.craftingOpen) this.closeCrafting();
    }

    toggleCrafting() {
        if (this.craftingOpen) {
            this.closeCrafting();
        } else {
            this.openCrafting();
        }
    }

    openCrafting() {
        this.craftingOpen = true;
        document.getElementById('crafting-menu').classList.add('open');
        this.renderCraftingUI();
    }

    closeCrafting() {
        this.craftingOpen = false;
        document.getElementById('crafting-menu').classList.remove('open');
    }

    interact() {
        if (this.gameState !== 'playing') return;

        const tool = this.inventory[this.selectedSlot];
        const px = this.player.x + this.player.width / 2;
        const py = this.player.y + this.player.height / 2;

        for (const res of this.resources) {
            const dist = Math.hypot(res.x - px, res.y - py);
            if (dist < 40) {
                this.gatherResource(res, tool);
                return;
            }
        }

        for (const struct of this.structures) {
            const sx = struct.x * this.tileSize + this.tileSize / 2;
            const sy = struct.y * this.tileSize + this.tileSize / 2;
            const dist = Math.hypot(sx - px, sy - py);
            if (dist < 50) {
                this.interactStructure(struct);
                return;
            }
        }

        for (const entity of this.entities) {
            if (entity.health <= 0) continue;
            const dist = Math.hypot(entity.x - px, entity.y - py);
            if (dist < (tool?.ranged ? 200 : 50)) {
                this.attackEntity(entity, tool);
                return;
            }
        }

        if (tool && tool.type === 'structure') {
            this.placeStructure(tool);
        }
    }

    gatherResource(resource, tool) {
        const efficiency = tool && (tool.chopping || tool.mining) ? (tool.chopping || tool.mining) : 1;
        const damage = (tool?.damage || 1) * efficiency;
        resource.health -= damage;

        this.addParticle(resource.x, resource.y, resource.type === 'tree' ? '#8f4' : '#aaa', 5);

        if (tool && tool.durability !== Infinity) {
            tool.durability = Math.max(0, tool.durability - 1);
            if (tool.durability <= 0) {
                this.addMessage(`${tool.name} broke!`);
                this.inventory[this.selectedSlot] = null;
                this.updateInventoryUI();
            }
        }

        this.player.stamina = Math.max(0, this.player.stamina - 2);

        if (resource.health <= 0) {
            for (const [item, count] of Object.entries(resource.drops)) {
                this.addItem(item, count);
            }
            this.addMessage(`Gathered ${Object.keys(resource.drops).join(', ')}`);
            const idx = this.resources.indexOf(resource);
            if (idx >= 0) this.resources.splice(idx, 1);
        }
    }

    attackEntity(entity, tool) {
        if (this.player.attackCooldown > 0) return;
        const damage = tool?.damage || 1;
        entity.health -= damage;
        this.player.attackCooldown = tool?.ranged ? 60 : 30;

        this.addParticle(entity.x, entity.y, '#f44', 8);

        if (entity.health <= 0) {
            this.addMessage(`Defeated ${entity.type}!`);
            if (entity.type === 'wolf') {
                this.addItem('raw_meat', 2);
                this.addItem('cloth', 1);
            } else if (entity.type === 'bear') {
                this.addItem('raw_meat', 5);
                this.addItem('cloth', 3);
                this.addItem('iron', 1);
            }
            entity.health = 0;
        } else {
            entity.aiState = 'chase';
            entity.target = this.player;
        }
    }

    placeStructure(structItem) {
        const tx = Math.floor((this.player.x + Math.cos(this.player.facing > 0 ? 0 : Math.PI) * 40) / this.tileSize);
        const ty = Math.floor((this.player.y + Math.sin(this.player.facing > 0 ? 0 : Math.PI) * 40) / this.tileSize);

        if (tx < 0 || tx >= this.worldWidth || ty < 0 || ty >= this.worldHeight) return;
        if (this.world[ty][tx].type === 'water') return;

        for (const s of this.structures) {
            if (s.x === tx && s.y === ty) return;
        }

        for (const [item, count] of Object.entries(structItem.costs)) {
            if (!this.hasItem(item, count)) {
                this.addMessage(`Need ${count} ${item}!`);
                return;
            }
        }

        for (const [item, count] of Object.entries(structItem.costs)) {
            this.removeItem(item, count);
        }

        const structure = { ...structItem, x: tx, y: ty, health: structItem.health, maxHealth: structItem.health };
        if (structItem.storage) structure.storage = Array(structItem.storage).fill(null);
        this.structures.push(structure);
        this.addMessage(`Built ${structItem.name}!`);
        this.minimapDirty = true;
        this.updateInventoryUI();
    }

    interactStructure(struct) {
        if (struct.provides?.cook) {
            this.openCooking(struct);
        } else if (struct.storage !== undefined) {
            this.openStorage(struct);
        } else if (struct.crafting) {
            this.openCrafting();
        } else if (struct.interactive) {
            struct.open = !struct.open;
            this.addMessage(struct.open ? 'Door opened' : 'Door closed');
        }
    }

    openCooking(struct) {
        const hasRawMeat = this.inventory.some(s => s && s.id === 'raw_meat');
        if (hasRawMeat) {
            this.removeItem('raw_meat', 1);
            this.addItem('cooked_meat', 1);
            this.addMessage('Cooked raw meat!');
            this.addParticle(struct.x * this.tileSize + this.tileSize/2, struct.y * this.tileSize + this.tileSize/2, '#f80', 10);
        } else {
            this.addMessage('No raw meat to cook');
        }
    }

    openStorage(struct) {
        console.log('Open storage', struct);
        this.addMessage('Storage opened (TODO: UI)');
    }

    addItem(id, count = 1) {
        const itemDef = this.getItemDef(id);
        if (!itemDef) return false;

        for (const slot of this.inventory) {
            if (slot && slot.id === id && slot.count < 99) {
                slot.count += count;
                this.updateInventoryUI();
                return true;
            }
        }

        for (let i = 0; i < this.inventory.length; i++) {
            if (!this.inventory[i]) {
                this.inventory[i] = { ...itemDef, count };
                this.updateInventoryUI();
                return true;
            }
        }

        this.addMessage('Inventory full!');
        return false;
    }

    removeItem(id, count = 1) {
        for (const slot of this.inventory) {
            if (slot && slot.id === id) {
                slot.count -= count;
                if (slot.count <= 0) {
                    const idx = this.inventory.indexOf(slot);
                    this.inventory[idx] = null;
                }
                this.updateInventoryUI();
                return true;
            }
        }
        return false;
    }

    hasItem(id, count = 1) {
        let total = 0;
        for (const slot of this.inventory) {
            if (slot && slot.id === id) total += slot.count;
        }
        return total >= count;
    }

    getItemDef(id) {
        for (const cat of Object.values(this.recipes)) {
            for (const item of cat) {
                if (item.id === id) return item;
            }
        }
        const basic = {
            wood: { id: 'wood', name: 'Wood', icon: 'wood', type: 'resource', count: 1 },
            stone: { id: 'stone', name: 'Stone', icon: 'stone', type: 'resource', count: 1 },
            berries: { id: 'berries', name: 'Berries', icon: 'berries', type: 'consumable', hunger: 10, count: 1 },
            raw_meat: { id: 'raw_meat', name: 'Raw Meat', icon: 'meat_raw', type: 'resource', count: 1 },
            string: { id: 'string', name: 'String', icon: 'string', type: 'resource', count: 1 },
            cloth: { id: 'cloth', name: 'Cloth', icon: 'cloth', type: 'resource', count: 1 },
            iron: { id: 'iron', name: 'Iron', icon: 'iron', type: 'resource', count: 1 },
        };
        return basic[id] || null;
    }

    buildInventoryUI() {
        const container = document.getElementById('inventory');
        container.innerHTML = '';
        for (let i = 0; i < 8; i++) {
            const slot = document.createElement('div');
            slot.className = 'inv-slot' + (i === this.selectedSlot ? ' selected' : '');
            slot.dataset.index = i;
            slot.addEventListener('click', () => {
                this.selectedSlot = i;
                this.updateInventoryUI();
            });
            const icon = document.createElement('canvas');
            icon.className = 'inv-icon';
            icon.width = 32;
            icon.height = 32;
            const ctx = icon.getContext('2d');
            const item = this.inventory[i];
            if (item && this.spriteCache[item.icon]) {
                ctx.drawImage(this.spriteCache[item.icon], 0, 0, 32, 32);
            }
            slot.appendChild(icon);
            if (item && item.count > 1) {
                const count = document.createElement('span');
                count.className = 'inv-count';
                count.textContent = item.count;
                slot.appendChild(count);
            }
            if (item && item.durability !== undefined && item.durability !== Infinity) {
                const dur = document.createElement('div');
                dur.style.cssText = 'position:absolute;bottom:0;left:0;right:0;height:3px;background:#4caf50;transform:scaleX(' + (item.durability / item.maxDurability) + ');transform-origin:left;';
                slot.appendChild(dur);
            }
            container.appendChild(slot);
        }
    }

    updateInventoryUI() {
        const slots = document.querySelectorAll('.inv-slot');
        slots.forEach((slot, i) => {
            slot.classList.toggle('selected', i === this.selectedSlot);
            const icon = slot.querySelector('.inv-icon');
            const ctx = icon.getContext('2d');
            ctx.clearRect(0, 0, 32, 32);
            const item = this.inventory[i];
            if (item && this.spriteCache[item.icon]) {
                ctx.drawImage(this.spriteCache[item.icon], 0, 0, 32, 32);
            }
            let countEl = slot.querySelector('.inv-count');
            if (item && item.count > 1) {
                if (!countEl) {
                    countEl = document.createElement('span');
                    countEl.className = 'inv-count';
                    slot.appendChild(countEl);
                }
                countEl.textContent = item.count;
            } else if (countEl) {
                countEl.remove();
            }
            let durEl = slot.querySelector('div[style*="transform:scaleX"]');
            if (item && item.durability !== undefined && item.durability !== Infinity) {
                if (!durEl) {
                    durEl = document.createElement('div');
                    durEl.style.cssText = 'position:absolute;bottom:0;left:0;right:0;height:3px;background:#4caf50;transform-origin:left;';
                    slot.appendChild(durEl);
                }
                durEl.style.transform = 'scaleX(' + (item.durability / item.maxDurability) + ')';
            } else if (durEl) {
                durEl.remove();
            }
        });
    }

    buildCraftingUI() {
        this.renderCraftingUI();
    }

    renderCraftingUI() {
        const categories = ['tools', 'structures', 'consumables'];
        categories.forEach((cat, ci) => {
            const container = document.querySelectorAll('.craft-category')[ci];
            if (!container) return;
            container.innerHTML = '<h4>' + cat.charAt(0).toUpperCase() + cat.slice(1) + '</h4>';
            this.recipes[cat].forEach(recipe => {
                const canCraft = this.canCraft(recipe);
                const hasReq = !recipe.requires || this.hasStructure(recipe.requires);
                const item = document.createElement('div');
                item.className = 'craft-item' + (canCraft && hasReq ? '' : ' disabled');
                item.innerHTML = `
                    <canvas class="craft-icon" width="36" height="36"></canvas>
                    <div class="craft-info">
                        <div class="craft-name">${recipe.name}</div>
                        <div class="craft-cost">${Object.entries(recipe.costs).map(([k,v]) => `${k}: ${v}`).join(', ')}</div>
                    </div>
                    <button class="craft-btn" ${!canCraft || !hasReq ? 'disabled' : ''}>Craft</button>
                `;
                const icon = item.querySelector('.craft-icon');
                const ctx = icon.getContext('2d');
                if (this.spriteCache[recipe.icon]) {
                    ctx.drawImage(this.spriteCache[recipe.icon], 0, 0, 36, 36);
                }
                item.querySelector('.craft-btn').addEventListener('click', () => this.craftItem(recipe));
                container.appendChild(item);
            });
        });
    }

    canCraft(recipe) {
        for (const [item, count] of Object.entries(recipe.costs)) {
            if (!this.hasItem(item, count)) return false;
        }
        return true;
    }

    hasStructure(type) {
        return this.structures.some(s => s.id === type && s.health > 0);
    }

    craftItem(recipe) {
        if (!this.canCraft(recipe)) return;
        if (recipe.requires && !this.hasStructure(recipe.requires)) {
            this.addMessage(`Requires ${recipe.requires}!`);
            return;
        }
        for (const [item, count] of Object.entries(recipe.costs)) {
            this.removeItem(item, count);
        }
        this.addItem(recipe.id, 1);
        this.addMessage(`Crafted ${recipe.name}!`);
        this.renderCraftingUI();
        this.updateInventoryUI();
    }

    updateStatsUI() {
        document.querySelector('#health-bar .bar-fill').style.width = (this.player.health / this.player.maxHealth * 100) + '%';
        document.querySelector('#hunger-bar .bar-fill').style.width = (this.player.hunger / this.player.maxHunger * 100) + '%';
        document.querySelector('#stamina-bar .bar-fill').style.width = (this.player.stamina / this.player.maxStamina * 100) + '%';
    }

    addMessage(text) {
        const container = document.getElementById('messages');
        const msg = document.createElement('div');
        msg.className = 'message';
        msg.textContent = text;
        container.appendChild(msg);
        setTimeout(() => msg.remove(), 3000);
    }

    addParticle(x, y, color, count) {
        for (let i = 0; i < count; i++) {
            this.particles.push({
                x, y,
                vx: (Math.random() - 0.5) * 100,
                vy: (Math.random() - 0.5) * 100 - 50,
                life: 0.5 + Math.random() * 0.5,
                maxLife: 1,
                color,
                size: 2 + Math.random() * 3
            });
        }
    }

    updateDayNight(dt) {
        this.dayCycle += dt * 1000;
        if (this.dayCycle >= this.dayLength) {
            this.dayCycle = 0;
            this.currentDay++;
        }
        const progress = this.dayCycle / this.dayLength;
        this.isNight = progress > 0.55 && progress < 0.85;
        const hour = Math.floor(progress * 24);
        const minute = Math.floor((progress * 24 % 1) * 60);
        const icon = this.isNight ? '🌙' : '☀';
        document.getElementById('day-night-indicator').textContent = `${icon} Day ${this.currentDay} • ${hour.toString().padStart(2,'0')}:${minute.toString().padStart(2,'0')}`;
    }

    updatePlayer(dt) {
        if (this.gameState !== 'playing') return;

        let dx = 0, dy = 0;
        if (this.keys['KeyW'] || this.keys['ArrowUp']) dy -= 1;
        if (this.keys['KeyS'] || this.keys['ArrowDown']) dy += 1;
        if (this.keys['KeyA'] || this.keys['KeyA'] || this.keys['ArrowLeft']) dx -= 1;
        if (this.keys['KeyD'] || this.keys['ArrowRight']) dx += 1;

        const sprinting = this.keys['ShiftLeft'] || this.keys['ShiftRight'];
        const speed = sprinting && this.player.stamina > 10 ? this.player.sprintSpeed : this.player.speed;

        if (dx !== 0 || dy !== 0) {
            const len = Math.hypot(dx, dy);
            dx /= len; dy /= len;
            this.player.facing = dx > 0 ? 1 : dx < 0 ? -1 : this.player.facing;

            const newX = this.player.x + dx * speed * dt;
            const newY = this.player.y + dy * speed * dt;

            if (!this.checkCollision(newX, this.player.y)) this.player.x = newX;
            if (!this.checkCollision(this.player.x, newY)) this.player.y = newY;

            this.player.animTime += dt * 10;
            this.player.animFrame = Math.floor(this.player.animTime) % 4;

            if (sprinting) this.player.stamina = Math.max(0, this.player.stamina - dt * 15);
        } else {
            this.player.animFrame = 0;
            this.player.animTime = 0;
            this.player.stamina = Math.min(this.player.maxStamina, this.player.stamina + dt * 10);
        }

        this.player.hunger = Math.max(0, this.player.hunger - dt * 0.8);
        if (this.player.hunger <= 0) {
            this.player.health = Math.max(0, this.player.health - dt * 5);
        } else if (this.player.hunger > 70 && this.player.health < this.player.maxHealth) {
            this.player.health = Math.min(this.player.maxHealth, this.player.health + dt * 2);
        }

        const nearFire = this.structures.some(s => s.id === 'campfire' && s.health > 0 && Math.hypot(s.x * this.tileSize - this.player.x, s.y * this.tileSize - this.player.y) < 150);
        if (this.isNight && !nearFire) {
            this.player.warmth = Math.max(0, this.player.warmth - dt * 3);
            if (this.player.warmth <= 0) this.player.health = Math.max(0, this.player.health - dt * 3);
        } else if (nearFire) {
            this.player.warmth = Math.min(this.player.maxWarmth, this.player.warmth + dt * 10);
        } else {
            this.player.warmth = Math.min(this.player.maxWarmth, this.player.warmth + dt * 2);
        }

        if (this.player.attackCooldown > 0) this.player.attackCooldown--;
        if (this.player.invulnerable > 0) this.player.invulnerable--;

        this.cameraX = this.player.x - this.viewWidth / 2;
        this.cameraY = this.player.y - this.viewHeight / 2;
        this.clampCamera();

        this.updateStatsUI();
    }

    checkCollision(x, y) {
        const tx1 = Math.floor((x) / this.tileSize);
        const ty1 = Math.floor((y) / this.tileSize);
        const tx2 = Math.floor((x + this.player.width - 1) / this.tileSize);
        const ty2 = Math.floor((y + this.player.height - 1) / this.tileSize);

        for (let ty = ty1; ty <= ty2; ty++) {
            for (let tx = tx1; tx <= tx2; tx++) {
                if (tx < 0 || tx >= this.worldWidth || ty < 0 || ty >= this.worldHeight) return true;
                if (this.world[ty][tx].type === 'water') return true;
            }
        }

        for (const s of this.structures) {
            if (s.solid && s.health > 0) {
                const sx = s.x * this.tileSize;
                const sy = s.y * this.tileSize;
                if (x < sx + this.tileSize && x + this.player.width > sx &&
                    y < sy + this.tileSize && y + this.player.height > sy) {
                    return true;
                }
            }
        }

        return false;
    }

    clampCamera() {
        this.cameraX = Math.max(0, Math.min(this.cameraX, this.worldWidth * this.tileSize - this.viewWidth));
        this.cameraY = Math.max(0, Math.min(this.cameraY, this.worldHeight * this.tileSize - this.viewHeight));
    }

    updateEntities(dt) {
        for (const entity of this.entities) {
            if (entity.health <= 0) continue;

            const distToPlayer = Math.hypot(entity.x - this.player.x, entity.y - this.player.y);

            if (entity.aiState === 'wander') {
                entity.aiTimer -= dt;
                if (entity.aiTimer <= 0) {
                    entity.aiTimer = 2 + Math.random() * 4;
                    entity.facing = Math.random() > 0.5 ? 1 : -1;
                    const angle = Math.random() * Math.PI * 2;
                    entity.vx = Math.cos(angle) * entity.speed * 0.3;
                    entity.vy = Math.sin(angle) * entity.speed * 0.3;
                }
                if (distToPlayer < (entity.type === 'bear' ? 200 : 150)) {
                    entity.aiState = 'chase';
                    entity.target = this.player;
                }
            } else if (entity.aiState === 'chase') {
                const dx = this.player.x - entity.x;
                const dy = this.player.y - entity.y;
                const len = Math.hypot(dx, dy);
                if (len > 0) {
                    entity.vx = (dx / len) * entity.speed;
                    entity.vy = (dy / len) * entity.speed;
                    entity.facing = dx > 0 ? 1 : -1;
                }
                if (distToPlayer < entity.attackRange && entity.attackCooldown <= 0) {
                    entity.aiState = 'attack';
                }
                if (distToPlayer > (entity.type === 'bear' ? 300 : 250)) {
                    entity.aiState = 'wander';
                    entity.target = null;
                }
            } else if (entity.aiState === 'attack') {
                entity.vx = 0;
                entity.vy = 0;
                entity.attackCooldown = entity.type === 'bear' ? 90 : 60;
                if (this.player.invulnerable <= 0) {
                    this.player.health -= entity.damage;
                    this.player.invulnerable = 60;
                    this.addParticle(this.player.x + this.player.width/2, this.player.y + this.player.height/2, '#f44', 10);
                    this.addMessage(`${entity.type} attacks for ${entity.damage} damage!`);
                }
                entity.aiState = 'chase';
            }

            entity.x += entity.vx * dt;
            entity.y += entity.vy * dt;

            entity.animTime += dt * 8;
            entity.animFrame = Math.floor(entity.animTime) % 4;

            if (entity.attackCooldown > 0) entity.attackCooldown--;
        }

        this.entities = this.entities.filter(e => e.health > 0);

        if (this.entities.filter(e => e.type === 'wolf').length < 8 && Math.random() < 0.001) this.spawnWolf();
        if (this.entities.filter(e => e.type === 'bear').length < 2 && Math.random() < 0.0005) this.spawnBear();
    }

    updateParticles(dt) {
        for (const p of this.particles) {
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            p.vy += 200 * dt;
            p.life -= dt;
        }
        this.particles = this.particles.filter(p => p.life > 0);
    }

    update(dt) {
        if (this.gameState !== 'playing') return;

        this.updateDayNight(dt);
        this.updatePlayer(dt);
        this.updateEntities(dt);
        this.updateParticles(dt);

        if (this.player.health <= 0) {
            this.gameOver();
        }
    }

    gameOver() {
        this.gameState = 'dead';
        document.getElementById('death-screen').classList.add('open');
        document.getElementById('survival-days').textContent = this.currentDay;
    }

    render() {
        this.ctx.save();
        this.ctx.translate(-this.cameraX, -this.cameraY);

        const startTx = Math.floor(this.cameraX / this.tileSize);
        const startTy = Math.floor(this.cameraY / this.tileSize);
        const endTx = Math.min(this.worldWidth, Math.ceil((this.cameraX + this.viewWidth) / this.tileSize));
        const endTy = Math.min(this.worldHeight, Math.ceil((this.cameraY + this.viewHeight) / this.tileSize));

        for (let y = startTy; y < endTy; y++) {
            for (let x = startTx; x < endTx; x++) {
                const tile = this.world[y][x];
                const sprite = this.spriteCache[tile.type];
                if (sprite) {
                    this.ctx.drawImage(sprite, x * this.tileSize, y * this.tileSize, this.tileSize, this.tileSize);
                }
            }
        }

        for (const res of this.resources) {
            const sprite = this.spriteCache[res.type];
            if (sprite) {
                this.ctx.drawImage(sprite, res.x - sprite.width/2, res.y - sprite.height/2);
            }
            if (res.health < res.maxHealth) {
                this.ctx.fillStyle = '#333';
                this.ctx.fillRect(res.x - 16, res.y - sprite.height/2 - 6, 32, 4);
                this.ctx.fillStyle = '#4caf50';
                this.ctx.fillRect(res.x - 16, res.y - sprite.height/2 - 6, 32 * (res.health / res.maxHealth), 4);
            }
        }

        for (const struct of this.structures) {
            if (struct.health <= 0) continue;
            const sprite = this.spriteCache[struct.icon];
            if (sprite) {
                this.ctx.drawImage(sprite, struct.x * this.tileSize, struct.y * this.tileSize, this.tileSize, this.tileSize);
            }
            if (struct.health < struct.maxHealth) {
                this.ctx.fillStyle = '#333';
                this.ctx.fillRect(struct.x * this.tileSize, struct.y * this.tileSize - 6, this.tileSize, 4);
                this.ctx.fillStyle = '#f44';
                this.ctx.fillRect(struct.x * this.tileSize, struct.y * this.tileSize - 6, this.tileSize * (struct.health / struct.maxHealth), 4);
            }
        }

        this.ctx.restore();

        this.entityCtx.clearRect(0, 0, this.viewWidth, this.viewHeight);
        this.entityCtx.save();
        this.entityCtx.translate(-this.cameraX, -this.cameraY);

        for (const entity of this.entities) {
            if (entity.health <= 0) continue;
            const sprite = this.spriteCache[entity.type];
            if (sprite) {
                this.entityCtx.save();
                this.entityCtx.translate(entity.x, entity.y);
                if (entity.facing < 0) this.entityCtx.scale(-1, 1);
                this.entityCtx.drawImage(sprite, -sprite.width/2, -sprite.height/2);
                this.entityCtx.restore();
            }
            if (entity.health < entity.maxHealth) {
                this.entityCtx.fillStyle = '#333';
                this.entityCtx.fillRect(entity.x - 20, entity.y - sprite.height/2 - 10, 40, 4);
                this.entityCtx.fillStyle = '#f44';
                this.entityCtx.fillRect(entity.x - 20, entity.y - sprite.height/2 - 10, 40 * (entity.health / entity.maxHealth), 4);
            }
        }

        const px = this.player.x;
        const py = this.player.y;
        const playerSprite = this.spriteCache['player'];
        this.entityCtx.save();
        this.entityCtx.translate(px + this.player.width/2, py + this.player.height/2);
        if (this.player.facing < 0) this.entityCtx.scale(-1, 1);
        const bob = Math.sin(this.player.animTime) * 2;
        this.entityCtx.drawImage(playerSprite, -playerSprite.width/2, -playerSprite.height/2 + bob);
        this.entityCtx.restore();

        if (this.player.invulnerable > 0 && Math.floor(this.player.invulnerable / 4) % 2 === 0) {
            this.entityCtx.globalAlpha = 0.5;
            this.entityCtx.drawImage(playerSprite, px - this.cameraX + this.player.width/2 - playerSprite.width/2, py - this.cameraY + this.player.height/2 - playerSprite.height/2);
            this.entityCtx.globalAlpha = 1;
        }

        this.entityCtx.restore();

        this.uiCtx.clearRect(0, 0, this.viewWidth, this.viewHeight);

        for (const p of this.particles) {
            const alpha = p.life / p.maxLife;
            this.uiCtx.globalAlpha = alpha;
            this.uiCtx.fillStyle = p.color;
            this.uiCtx.beginPath();
            this.uiCtx.arc(p.x - this.cameraX, p.y - this.cameraY, p.size, 0, Math.PI * 2);
            this.uiCtx.fill();
        }
        this.uiCtx.globalAlpha = 1;

        if (this.isNight) {
            const darkness = 0.7 - (this.player.warmth / this.player.maxWarmth) * 0.3;
            const nearFire = this.structures.some(s => s.id === 'campfire' && s.health > 0 && Math.hypot(s.x * this.tileSize - this.player.x, s.y * this.tileSize - this.player.y) < 150);
            const gradient = this.uiCtx.createRadialGradient(this.viewWidth/2, this.viewHeight/2, 0, this.viewWidth/2, this.viewHeight/2, Math.max(this.viewWidth, this.viewHeight));
            gradient.addColorStop(0, `rgba(0,0,30,${nearFire ? 0.3 : darkness})`);
            gradient.addColorStop(1, `rgba(0,0,50,${darkness + 0.2})`);
            this.uiCtx.fillStyle = gradient;
            this.uiCtx.fillRect(0, 0, this.viewWidth, this.viewHeight);

            if (nearFire) {
                for (const s of this.structures) {
                    if (s.id === 'campfire' && s.health > 0) {
                        const fx = s.x * this.tileSize - this.cameraX + this.tileSize/2;
                        const fy = s.y * this.tileSize - this.cameraY + this.tileSize/2;
                        const grad = this.uiCtx.createRadialGradient(fx, fy, 0, fx, fy, 200);
                        grad.addColorStop(0, 'rgba(255,100,0,0.15)');
                        grad.addColorStop(1, 'rgba(255,50,0,0)');
                        this.uiCtx.fillStyle = grad;
                        this.uiCtx.fillRect(0, 0, this.viewWidth, this.viewHeight);
                    }
                }
            }
        }
    }

    loop(time) {
        if (!this.running) return;
        const dt = Math.min((time - this.lastTime) / 1000, 0.1);
        this.lastTime = time;

        this.update(dt);
        this.render();

        requestAnimationFrame((t) => this.loop(t));
    }
}