const canvas = document.getElementById('waterCanvas');
const ctx = canvas.getContext('2d');

// --- Game Configuration & Data ---

const FISH_SPECIES = [
    // Near Zone
    { id: 'bluegill', name: 'Bluegill', rarity: 'Common', zones: ['near'], minSize: 10, maxSize: 25, realTimeMin: 5, population: 100, basePop: 100, value: 5 },
    { id: 'minnow', name: 'Minnow', rarity: 'Common', zones: ['near'], minSize: 5, maxSize: 12, realTimeMin: 3, population: 150, basePop: 150, value: 3 },
    { id: 'crawfish', name: 'Crawfish', rarity: 'Uncommon', zones: ['near'], minSize: 8, maxSize: 15, realTimeMin: 10, population: 50, basePop: 50, value: 15 },

    // Mid Zone
    { id: 'bass', name: 'Largemouth Bass', rarity: 'Common', zones: ['mid'], minSize: 25, maxSize: 60, realTimeMin: 20, population: 80, basePop: 80, value: 25 },
    { id: 'trout', name: 'Rainbow Trout', rarity: 'Uncommon', zones: ['mid'], minSize: 30, maxSize: 70, realTimeMin: 25, population: 60, basePop: 60, value: 40 },
    { id: 'perch', name: 'Yellow Perch', rarity: 'Common', zones: ['mid'], minSize: 15, maxSize: 35, realTimeMin: 15, population: 90, basePop: 90, value: 20 },

    // Far Zone
    { id: 'carp', name: 'Common Carp', rarity: 'Uncommon', zones: ['far'], minSize: 40, maxSize: 90, realTimeMin: 40, population: 40, basePop: 40, value: 50 },
    { id: 'catfish', name: 'Catfish', rarity: 'Rare', zones: ['far', 'mid'], minSize: 50, maxSize: 120, realTimeMin: 60, population: 30, basePop: 30, value: 100 },
    { id: 'sturgeon', name: 'Sturgeon', rarity: 'Legendary', zones: ['far'], minSize: 100, maxSize: 250, realTimeMin: 120, population: 5, basePop: 5, value: 500 }
];

const RODS = [
    { id: 'starter_rod', name: 'Bamboo Pole', price: 0, power: 1, luck: 1, desc: 'A simple bamboo pole. Good for beginners.' },
    { id: 'fiberglass_rod', name: 'Fiberglass Rod', price: 500, power: 1.2, luck: 1.1, desc: 'Stronger and more flexible. Casts slightly further.' },
    { id: 'carbon_rod', name: 'Carbon Fiber Rod', price: 2000, power: 1.5, luck: 1.3, desc: 'Lightweight and powerful. Great for mid-range fishing.' },
    { id: 'pro_rod', name: 'Tournament Pro', price: 10000, power: 2.0, luck: 1.5, desc: 'The choice of champions. Maximizes catch rate.' }
];

const ACHIEVEMENTS = [
    { id: 'first_catch', name: 'First Cast', desc: 'Catch your first fish', condition: (stats) => stats.totalCaught >= 1, reward: 50 },
    { id: 'novice_angler', name: 'Novice Angler', desc: 'Catch 10 fish', condition: (stats) => stats.totalCaught >= 10, reward: 100 },
    { id: 'master_angler', name: 'Master Angler', desc: 'Catch 100 fish', condition: (stats) => stats.totalCaught >= 100, reward: 1000 },
    { id: 'rich_fisher', name: 'Rich Fisher', desc: 'Earn 1000 Zen Coins', condition: (stats) => stats.totalEarned >= 1000, reward: 500 },
    { id: 'legend_hunter', name: 'Legend Hunter', desc: 'Catch a Legendary fish', condition: (stats) => stats.legendariesCaught >= 1, reward: 2000 }
];

const GAME_CONFIG = {
    timeScale: 0.1, // 1/10th of real time
    dayLength: 24 * 60, // Game minutes per day cycle (visual only)
    castPowerSpeed: 2, // Speed of cast bar filling
};

// --- State Management ---

const STATE = {
    IDLE: 'idle',
    CASTING: 'casting',
    WAITING: 'waiting',
    BITING: 'biting',
    REELING: 'reeling', // Simplified for now (instant catch after bite for Zen feel)
    CAUGHT: 'caught'
};

let currentState = STATE.IDLE;
let castPower = 0;
let castDirection = 1;
let castZone = 'near';
let waitingTimer = null;
let currentFish = null;
let gameTime = 8 * 60; // 08:00 AM

// Persistence Data
let playerData = {
    currency: 0,
    rods: ['starter_rod'],
    equippedRod: 'starter_rod',
    achievements: [],
    stats: {
        totalCaught: 0,
        totalEarned: 0,
        legendariesCaught: 0
    }
};

// --- DOM Elements ---
const actionBtn = document.getElementById('action-btn');
const statusText = document.getElementById('status-text');
const castBarContainer = document.getElementById('cast-bar-container');
const castBarFill = document.getElementById('cast-bar-fill');
const catchModal = document.getElementById('catch-modal');
const timeDisplay = document.getElementById('time-display');
const skyLayer = document.getElementById('sky-layer');
const sunMoon = document.getElementById('sun-moon');
const coinCountEl = document.getElementById('coin-count');
const shopBtn = document.getElementById('shop-btn');
const shopModal = document.getElementById('shop-modal');
const shopItemsContainer = document.getElementById('shop-items');
const closeShopBtn = document.getElementById('close-shop-btn');
const achievementPopup = document.getElementById('achievement-popup');
const achNameEl = document.getElementById('ach-name');

// --- Persistence ---
const API_URL = 'http://localhost:3000/api/progress';
let userId = localStorage.getItem('zenFishingUserId');

if (!userId) {
    userId = 'user_' + Math.random().toString(36).substr(2, 9);
    localStorage.setItem('zenFishingUserId', userId);
}

async function saveGame() {
    try {
        await fetch(`${API_URL}/${userId}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(playerData)
        });
        updateUI();
    } catch (err) {
        console.error("Failed to save to server:", err);
    }
}

async function loadGame() {
    try {
        const res = await fetch(`${API_URL}/${userId}`);
        if (res.ok) {
            const data = await res.json();
            if (data) {
                // Merge with default to handle updates
                playerData = { ...playerData, ...data, stats: { ...playerData.stats, ...data.stats } };
            }
        }
    } catch (err) {
        console.error("Failed to load from server:", err);
    }
    updateUI();
}

function updateUI() {
    coinCountEl.innerText = playerData.currency;
}

function checkAchievements() {
    ACHIEVEMENTS.forEach(ach => {
        if (!playerData.achievements.includes(ach.id)) {
            if (ach.condition(playerData.stats)) {
                unlockAchievement(ach);
            }
        }
    });
}

function unlockAchievement(ach) {
    playerData.achievements.push(ach.id);
    playerData.currency += ach.reward;
    playerData.stats.totalEarned += ach.reward;

    // Show Popup
    achNameEl.innerText = ach.name;
    achievementPopup.classList.remove('hidden');
    setTimeout(() => {
        achievementPopup.classList.add('hidden');
    }, 4000);

    saveGame();
}

// --- Visuals (Water) ---
let waves = [];
function initWaves() {
    const count = 5;
    for (let i = 0; i < count; i++) {
        waves.push({
            y: canvas.height * (0.2 + i * 0.15),
            amplitude: 10 + i * 5,
            frequency: 0.01 + i * 0.005,
            phase: Math.random() * Math.PI * 2,
            speed: 0.02 + i * 0.01,
            color: `rgba(255, 255, 255, ${0.1 - i * 0.01})`
        });
    }
}

function drawWater() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Base Water Gradient
    const gradient = ctx.createLinearGradient(0, 0, 0, canvas.height);
    gradient.addColorStop(0, '#006994');
    gradient.addColorStop(1, '#00334e');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Draw Waves
    waves.forEach(wave => {
        ctx.beginPath();
        ctx.moveTo(0, wave.y);
        for (let x = 0; x < canvas.width; x += 10) {
            ctx.lineTo(x, wave.y + Math.sin(x * wave.frequency + wave.phase) * wave.amplitude);
        }
        ctx.lineTo(canvas.width, canvas.height);
        ctx.lineTo(0, canvas.height);
        ctx.fillStyle = wave.color;
        ctx.fill();
        wave.phase += wave.speed;
    });

    // Draw Bobber if waiting
    if (currentState === STATE.WAITING || currentState === STATE.BITING) {
        drawBobber();
    }
}

function drawBobber() {
    // Determine bobber X based on cast zone
    let bobberX = canvas.width * 0.5;
    let bobberY = canvas.height * 0.4; // Base Y
    let scale = 1;

    if (castZone === 'near') {
        bobberY = canvas.height * 0.7;
        scale = 1.2;
    } else if (castZone === 'mid') {
        bobberY = canvas.height * 0.5;
        scale = 1.0;
    } else {
        bobberY = canvas.height * 0.3;
        scale = 0.7;
    }

    // Bobbing animation
    bobberY += Math.sin(Date.now() / 300) * 5;

    ctx.save();
    ctx.translate(bobberX, bobberY);
    ctx.scale(scale, scale);

    // Float
    ctx.beginPath();
    ctx.arc(0, 0, 10, 0, Math.PI * 2);
    ctx.fillStyle = '#ff4444'; // Red top
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, 0, 10, 0, Math.PI, false);
    ctx.fillStyle = '#ffffff'; // White bottom
    ctx.fill();

    // Stick
    ctx.beginPath();
    ctx.moveTo(0, -15);
    ctx.lineTo(0, 15);
    ctx.strokeStyle = '#333';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.restore();
}

// --- Game Logic ---

function resizeCanvas() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight * 0.5;
    initWaves();
}

function updateTime() {
    gameTime += 1; // 1 minute per tick
    if (gameTime >= 24 * 60) gameTime = 0;

    const hours = Math.floor(gameTime / 60);
    const minutes = gameTime % 60;
    const ampm = hours >= 12 ? 'PM' : 'AM';
    const displayHours = hours % 12 || 12;
    const displayMinutes = minutes < 10 ? '0' + minutes : minutes;

    timeDisplay.innerText = `Day 1 - ${displayHours}:${displayMinutes} ${ampm}`;

    // Day/Night Cycle Visuals
    if (hours >= 6 && hours < 18) {
        // Day
        skyLayer.style.background = 'linear-gradient(to bottom, var(--sky-day-top), var(--sky-day-bottom))';
        sunMoon.style.background = '#ffd700';
        sunMoon.style.boxShadow = '0 0 40px #ffd700';
    } else if (hours >= 18 && hours < 20) {
        // Dusk
        skyLayer.style.background = 'linear-gradient(to bottom, var(--sky-dusk-top), var(--sky-dusk-bottom))';
    } else {
        // Night
        skyLayer.style.background = 'linear-gradient(to bottom, var(--sky-night-top), var(--sky-night-bottom))';
        sunMoon.style.background = '#f4f6f0'; // Moon
        sunMoon.style.boxShadow = '0 0 20px #f4f6f0';
    }
}

function getZoneFromPower(power) {
    // Rod power affects distance? For now, keep it simple
    if (power < 33) return 'near';
    if (power < 66) return 'mid';
    return 'far';
}

function selectFish(zone) {
    const availableFish = FISH_SPECIES.filter(f => f.zones.includes(zone) && f.population > 0);
    if (availableFish.length === 0) return null;

    // Weighted random based on population and rarity
    // Higher population = higher chance
    let totalWeight = 0;
    // Get current rod luck
    const currentRod = RODS.find(r => r.id === playerData.equippedRod) || RODS[0];

    availableFish.forEach(f => {
        // Rarity multiplier
        let rarityMult = 1;
        if (f.rarity === 'Uncommon') rarityMult = 0.6;
        if (f.rarity === 'Rare') rarityMult = 0.3;
        if (f.rarity === 'Legendary') rarityMult = 0.1;

        // Rod Luck increases chance of rarer fish
        rarityMult *= currentRod.luck;

        f.weight = f.population * rarityMult;
        totalWeight += f.weight;
    });

    let random = Math.random() * totalWeight;
    for (let f of availableFish) {
        if (random < f.weight) return f;
        random -= f.weight;
    }
    return availableFish[0];
}

function calculateWaitTime(fish) {
    // Formula: RealTime * 0.1 * (BasePop / CurrentPop)
    // If population is low, wait time increases significantly
    const populationFactor = fish.basePop / Math.max(1, fish.population);
    const baseWaitSeconds = (fish.realTimeMin * 60) * GAME_CONFIG.timeScale;

    // Rod Power reduces wait time? Let's say Power reduces fight time, but for now wait time
    const currentRod = RODS.find(r => r.id === playerData.equippedRod) || RODS[0];
    const rodFactor = 1 / currentRod.power; // Higher power = less wait

    // Add some randomness (+/- 20%)
    const variance = 0.8 + Math.random() * 0.4;

    return baseWaitSeconds * populationFactor * rodFactor * variance * 1000; // ms
}

function generateFishSize(fish) {
    // Gaussian-ish distribution
    const u = Math.random() + Math.random() - 1; // -1 to 1 (approx)
    // Center around average
    const range = fish.maxSize - fish.minSize;
    let size = fish.minSize + (range / 2) + (u * range / 3);

    // Clamp
    size = Math.max(fish.minSize, Math.min(fish.maxSize, size));
    return parseFloat(size.toFixed(1));
}

function handleAction() {
    if (currentState === STATE.IDLE) {
        // Start Casting
        currentState = STATE.CASTING;
        castPower = 0;
        castDirection = 1;
        castBarContainer.classList.remove('hidden');
        actionBtn.innerText = "RELEASE";
        statusText.innerText = "Charging cast...";
        audio.playClick();
        requestAnimationFrame(updateCastBar);
    } else if (currentState === STATE.CASTING) {
        // Release Cast
        currentState = STATE.WAITING;
        castBarContainer.classList.add('hidden');
        castZone = getZoneFromPower(castPower);
        actionBtn.innerText = "WAITING...";
        actionBtn.disabled = true;
        statusText.innerText = `Fishing in ${castZone.toUpperCase()} zone...`;

        audio.playCast();
        setTimeout(() => audio.playSplash(), 600); // Splash delay

        // Determine Fish and Wait Time
        currentFish = selectFish(castZone);

        if (currentFish) {
            const waitTime = calculateWaitTime(currentFish);
            console.log(`Target: ${currentFish.name}, Wait: ${waitTime / 1000}s`);

            waitingTimer = setTimeout(() => {
                triggerBite();
            }, waitTime);
        } else {
            statusText.innerText = "No fish here...";
            setTimeout(resetGame, 3000);
        }
    } else if (currentState === STATE.BITING) {
        // Catch!
        catchFish();
    }
}

function updateCastBar() {
    if (currentState !== STATE.CASTING) return;

    castPower += castDirection * GAME_CONFIG.castPowerSpeed;
    if (castPower >= 100) {
        castPower = 100;
        castDirection = -1;
    } else if (castPower <= 0) {
        castPower = 0;
        castDirection = 1;
    }

    castBarFill.style.width = `${castPower}%`;
    requestAnimationFrame(updateCastBar);
}

function triggerBite() {
    currentState = STATE.BITING;
    statusText.innerText = "FISH ON! CLICK NOW!";
    actionBtn.innerText = "PULL!";
    actionBtn.disabled = false;
    actionBtn.style.background = "rgba(255, 50, 50, 0.6)";

    audio.playBite();

    // Vibrate or visual cue
    canvas.style.transform = "translateY(5px)";
    setTimeout(() => canvas.style.transform = "none", 100);

    // 2 second window to catch
    waitingTimer = setTimeout(() => {
        if (currentState === STATE.BITING) {
            statusText.innerText = "It got away...";
            resetGame();
        }
    }, 2000);
}

function catchFish() {
    clearTimeout(waitingTimer);
    currentState = STATE.CAUGHT;
    audio.playSuccess();

    const size = generateFishSize(currentFish);
    const isSmall = size < currentFish.minSize + (currentFish.maxSize - currentFish.minSize) * 0.2;

    // Reduce population temporarily
    currentFish.population--;

    // Show Modal
    document.getElementById('catch-species').innerText = currentFish.name;
    document.getElementById('catch-size').innerText = size;
    document.getElementById('catch-rarity').innerText = currentFish.rarity;
    document.getElementById('catch-value').innerText = currentFish.value;

    const sizeRating = document.getElementById('size-rating');
    sizeRating.innerText = isSmall ? "(Small)" : "";
    sizeRating.style.color = isSmall ? "#aaa" : "#fff";

    const releaseBtn = document.getElementById('release-btn');
    if (isSmall) {
        releaseBtn.style.display = 'inline-block';
        releaseBtn.innerText = "Release (Too Small)";
    } else {
        releaseBtn.style.display = 'inline-block';
        releaseBtn.innerText = "Release";
    }

    catchModal.classList.remove('hidden');

    // Stats Update
    playerData.stats.totalCaught++;
    if (currentFish.rarity === 'Legendary') playerData.stats.legendariesCaught++;
    checkAchievements();
    saveGame();
}

function resetGame() {
    currentState = STATE.IDLE;
    actionBtn.innerText = "CAST";
    actionBtn.disabled = false;
    actionBtn.style.background = "";
    statusText.innerText = "Ready to fish...";
    currentFish = null;
}

// --- Shop Logic ---
function renderShop() {
    shopItemsContainer.innerHTML = '';
    RODS.forEach(rod => {
        const item = document.createElement('div');
        item.className = `shop-item ${playerData.rods.includes(rod.id) ? 'owned' : ''} ${playerData.equippedRod === rod.id ? 'equipped' : ''}`;

        let btnHtml = '';
        if (playerData.equippedRod === rod.id) {
            btnHtml = '<button disabled>Equipped</button>';
        } else if (playerData.rods.includes(rod.id)) {
            btnHtml = `<button onclick="equipRod('${rod.id}')">Equip</button>`;
        } else {
            btnHtml = `<button onclick="buyRod('${rod.id}')">Buy</button>`;
        }

        item.innerHTML = `
            <div class="item-name">${rod.name}</div>
            <div class="item-price">${rod.price > 0 ? rod.price + ' Coins' : 'Free'}</div>
            <div class="item-desc">${rod.desc}</div>
            <div class="item-stats">Power: ${rod.power} | Luck: ${rod.luck}</div>
            <div style="margin-top:10px">${btnHtml}</div>
        `;
        shopItemsContainer.appendChild(item);
    });
}

window.buyRod = function (rodId) {
    const rod = RODS.find(r => r.id === rodId);
    if (playerData.currency >= rod.price) {
        playerData.currency -= rod.price;
        playerData.rods.push(rodId);
        playerData.equippedRod = rodId; // Auto equip
        audio.playSuccess();
        saveGame();
        renderShop();
    } else {
        alert("Not enough coins!");
    }
};

window.equipRod = function (rodId) {
    playerData.equippedRod = rodId;
    audio.playClick();
    saveGame();
    renderShop();
};

// --- Event Listeners ---

actionBtn.addEventListener('mousedown', handleAction);
document.addEventListener('keydown', (e) => {
    if (e.code === 'Space') {
        // Prevent scrolling
        e.preventDefault();

        // If modal is open, spacebar can trigger the primary action (Keep)
        if (!catchModal.classList.contains('hidden')) {
            document.getElementById('keep-btn').click();
            return;
        }

        handleAction();
    }
});

document.getElementById('keep-btn').addEventListener('click', () => {
    // Sell Logic
    playerData.currency += currentFish.value;
    playerData.stats.totalEarned += currentFish.value;

    catchModal.classList.add('hidden');
    statusText.innerText = `Sold ${currentFish.name} for ${currentFish.value} Coins.`;

    checkAchievements();
    saveGame();
    resetGame();
});

document.getElementById('release-btn').addEventListener('click', () => {
    catchModal.classList.add('hidden');
    // Restore population
    currentFish.population++;
    // Small karma reward?
    playerData.currency += 1;
    statusText.innerText = `Released ${currentFish.name}. +1 Karma Coin.`;
    saveGame();
    resetGame();
});

shopBtn.addEventListener('click', () => {
    renderShop();
    shopModal.classList.remove('hidden');
});

closeShopBtn.addEventListener('click', () => {
    shopModal.classList.add('hidden');
});

// --- Audio System (Procedural) ---
class AudioManager {
    constructor() {
        this.ctx = null;
        this.masterGain = null;
        this.isMuted = false;
        this.ambientOscs = [];
    }

    init() {
        if (this.ctx) return;
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        this.ctx = new AudioContext();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = 0.3; // Master volume
        this.masterGain.connect(this.ctx.destination);

        this.startAmbient();
    }

    toggleMute() {
        this.isMuted = !this.isMuted;
        if (this.masterGain) {
            this.masterGain.gain.setTargetAtTime(this.isMuted ? 0 : 0.3, this.ctx.currentTime, 0.1);
        }
        return this.isMuted;
    }

    // Helper: Create Noise Buffer
    createNoiseBuffer() {
        const bufferSize = this.ctx.sampleRate * 2; // 2 seconds
        const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
            data[i] = Math.random() * 2 - 1;
        }
        return buffer;
    }

    startAmbient() {
        // Pink Noise for Water/Wind
        const buffer = this.createNoiseBuffer();
        const noise = this.ctx.createBufferSource();
        noise.buffer = buffer;
        noise.loop = true;

        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 400;

        // LFO to modulate filter (simulating waves)
        const lfo = this.ctx.createOscillator();
        lfo.type = 'sine';
        lfo.frequency.value = 0.1; // Slow wave
        const lfoGain = this.ctx.createGain();
        lfoGain.gain.value = 300; // Modulation depth

        lfo.connect(lfoGain);
        lfoGain.connect(filter.frequency);

        const gain = this.ctx.createGain();
        gain.gain.value = 0.1; // Quiet ambient

        noise.connect(filter);
        filter.connect(gain);
        gain.connect(this.masterGain);

        noise.start();
        lfo.start();

        this.ambientOscs.push(noise, lfo);
    }

    playCast() {
        if (!this.ctx) this.init();
        const t = this.ctx.currentTime;

        // Whoosh (White Noise + Filter Sweep)
        const buffer = this.createNoiseBuffer();
        const noise = this.ctx.createBufferSource();
        noise.buffer = buffer;

        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(200, t);
        filter.frequency.exponentialRampToValueAtTime(2000, t + 0.2);

        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(0.5, t);
        gain.gain.exponentialRampToValueAtTime(0.01, t + 0.3);

        noise.connect(filter);
        filter.connect(gain);
        gain.connect(this.masterGain);

        noise.start();
        noise.stop(t + 0.5);
    }

    playSplash() {
        if (!this.ctx) this.init();
        const t = this.ctx.currentTime;

        const buffer = this.createNoiseBuffer();
        const noise = this.ctx.createBufferSource();
        noise.buffer = buffer;

        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 800;

        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(0.8, t);
        gain.gain.exponentialRampToValueAtTime(0.01, t + 0.5);

        noise.connect(filter);
        filter.connect(gain);
        gain.connect(this.masterGain);

        noise.start();
        noise.stop(t + 0.5);
    }

    playBite() {
        if (!this.ctx) this.init();
        const t = this.ctx.currentTime;

        const osc = this.ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(400, t);
        osc.frequency.exponentialRampToValueAtTime(600, t + 0.1);

        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(0, t);
        gain.gain.linearRampToValueAtTime(0.5, t + 0.05);
        gain.gain.exponentialRampToValueAtTime(0.01, t + 0.5);

        osc.connect(gain);
        gain.connect(this.masterGain);

        osc.start();
        osc.stop(t + 0.5);
    }

    playSuccess() {
        if (!this.ctx) this.init();
        const t = this.ctx.currentTime;

        // Pentatonic Arpeggio
        const notes = [523.25, 659.25, 783.99, 1046.50]; // C Major Pentatonic
        notes.forEach((freq, i) => {
            const osc = this.ctx.createOscillator();
            osc.type = 'triangle';
            osc.frequency.value = freq;

            const gain = this.ctx.createGain();
            gain.gain.setValueAtTime(0, t + i * 0.1);
            gain.gain.linearRampToValueAtTime(0.2, t + i * 0.1 + 0.05);
            gain.gain.exponentialRampToValueAtTime(0.01, t + i * 0.1 + 1.5);

            osc.connect(gain);
            gain.connect(this.masterGain);

            osc.start(t + i * 0.1);
            osc.stop(t + i * 0.1 + 2);
        });
    }

    playClick() {
        if (!this.ctx) this.init();
        const t = this.ctx.currentTime;

        const osc = this.ctx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(800, t);

        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(0.1, t);
        gain.gain.exponentialRampToValueAtTime(0.01, t + 0.05);

        osc.connect(gain);
        gain.connect(this.masterGain);

        osc.start();
        osc.stop(t + 0.1);
    }
}

const audio = new AudioManager();
const muteBtn = document.getElementById('mute-btn');

muteBtn.addEventListener('click', () => {
    const muted = audio.toggleMute();
    muteBtn.innerText = muted ? '🔇' : '🔊';
    audio.playClick();
});

// --- Initialization ---
window.addEventListener('resize', resizeCanvas);
resizeCanvas();
initWaves();
loadGame(); // Load save data

// Initialize audio on first interaction
document.body.addEventListener('click', () => {
    audio.init();
}, { once: true });

// Game Loop
function loop() {
    drawWater();
    requestAnimationFrame(loop);
}
loop();

// Time Loop
setInterval(updateTime, 1000); // Update time every second (1 real sec = 1 game min)
