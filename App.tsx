/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState, useCallback } from 'react';
import { 
  WeaponType, 
  GameState, 
  Player, 
  Enemy, 
  EnemyType, 
  Projectile, 
  Particle, 
  LootCrate 
} from './types';
import { WEAPONS, LEVELS } from './constants';
import { 
  Pause, 
  Play, 
  ShoppingCart, 
  RotateCcw, 
  ChevronRight, 
  Skull, 
  Coins, 
  Crosshair,
  Flame,
  Bomb,
  Zap,
  Sword
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

const CANVAS_WIDTH = 800;
const CANVAS_HEIGHT = 600;

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [gameState, setGameState] = useState<GameState>(GameState.START);
  const [currentLevelIndex, setCurrentLevelIndex] = useState(0);
  const [money, setMoney] = useState(0);
  const [score, setScore] = useState(0);
  const [unlockedWeapons, setUnlockedWeapons] = useState<WeaponType[]>([WeaponType.PISTOL]);
  
  // Game state refs for the loop
  const playerRef = useRef<Player>({
    x: CANVAS_WIDTH / 2,
    y: CANVAS_HEIGHT / 2,
    width: 32,
    height: 32,
    health: 100,
    maxHealth: 100,
    speed: 4,
    money: 0,
    weapons: [WEAPONS[WeaponType.PISTOL]],
    currentWeaponIndex: 0,
    score: 0
  });

  const enemiesRef = useRef<Enemy[]>([]);
  const projectilesRef = useRef<Projectile[]>([]);
  const particlesRef = useRef<Particle[]>([]);
  const lootCratesRef = useRef<LootCrate[]>([]);
  const keysRef = useRef<Record<string, boolean>>({});
  const mouseRef = useRef({ x: 0, y: 0, isDown: false });
  const lastShotTimeRef = useRef(0);
  const lastSpawnTimeRef = useRef(0);
  const frameIdRef = useRef<number>(0);

  const currentLevel = LEVELS[currentLevelIndex];

  // Initialize Game
  const initGame = useCallback((levelIndex: number) => {
    setCurrentLevelIndex(levelIndex);
    playerRef.current = {
      ...playerRef.current,
      x: CANVAS_WIDTH / 2,
      y: CANVAS_HEIGHT / 2,
      health: 100,
      weapons: unlockedWeapons.map(type => ({ ...WEAPONS[type], isUnlocked: true })),
      currentWeaponIndex: 0
    };
    enemiesRef.current = [];
    projectilesRef.current = [];
    particlesRef.current = [];
    lootCratesRef.current = [];
    setGameState(GameState.PLAYING);
  }, [unlockedWeapons]);

  // Input Handlers
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      keysRef.current[e.code] = true;
      if (e.code === 'KeyP' || e.code === 'Escape') {
        setGameState(prev => prev === GameState.PLAYING ? GameState.PAUSED : prev === GameState.PAUSED ? GameState.PLAYING : prev);
      }
      if (e.code === 'KeyE') {
        const p = playerRef.current;
        p.currentWeaponIndex = (p.currentWeaponIndex + 1) % p.weapons.length;
      }
      if (e.code === 'KeyQ') {
        const p = playerRef.current;
        p.currentWeaponIndex = (p.currentWeaponIndex - 1 + p.weapons.length) % p.weapons.length;
      }
    };
    const handleKeyUp = (e: KeyboardEvent) => keysRef.current[e.code] = false;
    
    const handleMouseMove = (e: MouseEvent) => {
      if (!canvasRef.current) return;
      const rect = canvasRef.current.getBoundingClientRect();
      mouseRef.current.x = e.clientX - rect.left;
      mouseRef.current.y = e.clientY - rect.top;
    };
    const handleMouseDown = () => mouseRef.current.isDown = true;
    const handleMouseUp = () => mouseRef.current.isDown = false;

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mousedown', handleMouseDown);
    window.addEventListener('mouseup', handleMouseUp);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mousedown', handleMouseDown);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, []);

  // Game Loop
  useEffect(() => {
    if (gameState !== GameState.PLAYING) return;

    const update = () => {
      const p = playerRef.current;
      const now = Date.now();

      // 1. Player Movement
      let dx = 0;
      let dy = 0;
      if (keysRef.current['KeyW'] || keysRef.current['ArrowUp']) dy -= 1;
      if (keysRef.current['KeyS'] || keysRef.current['ArrowDown']) dy += 1;
      if (keysRef.current['KeyA'] || keysRef.current['ArrowLeft']) dx -= 1;
      if (keysRef.current['KeyD'] || keysRef.current['ArrowRight']) dx += 1;

      if (dx !== 0 || dy !== 0) {
        const length = Math.sqrt(dx * dx + dy * dy);
        p.x += (dx / length) * p.speed;
        p.y += (dy / length) * p.speed;
      }

      p.x = Math.max(0, Math.min(CANVAS_WIDTH - p.width, p.x));
      p.y = Math.max(0, Math.min(CANVAS_HEIGHT - p.height, p.y));

      // 2. Shooting
      const currentWeapon = p.weapons[p.currentWeaponIndex];
      if (mouseRef.current.isDown && now - lastShotTimeRef.current > currentWeapon.fireRate) {
        const angle = Math.atan2(mouseRef.current.y - (p.y + p.height / 2), mouseRef.current.x - (p.x + p.width / 2));
        
        const shoot = (ang: number) => {
          projectilesRef.current.push({
            x: p.x + p.width / 2,
            y: p.y + p.height / 2,
            vx: Math.cos(ang) * currentWeapon.projectileSpeed,
            vy: Math.sin(ang) * currentWeapon.projectileSpeed,
            damage: currentWeapon.damage,
            color: currentWeapon.projectileColor,
            size: currentWeapon.projectileSize,
            owner: 'player',
            isExplosive: currentWeapon.type === WeaponType.GRENADE_LAUNCHER,
            isFlame: currentWeapon.type === WeaponType.FLAMETHROWER,
            lifeTime: currentWeapon.type === WeaponType.FLAMETHROWER ? 30 : 200
          });
        };

        if (currentWeapon.type === WeaponType.SHOTGUN) {
          for (let i = -2; i <= 2; i++) {
            shoot(angle + i * 0.15);
          }
        } else {
          shoot(angle);
        }

        lastShotTimeRef.current = now;
        
        if (currentWeapon.ammoType === 'limited' && currentWeapon.ammo !== undefined) {
          currentWeapon.ammo--;
          if (currentWeapon.ammo <= 0) {
            p.weapons = p.weapons.filter(w => w.type !== currentWeapon.type || w.ammoType === 'infinite');
            p.currentWeaponIndex = 0;
          }
        }
      }

      // 3. Spawning
      if (now - lastSpawnTimeRef.current > currentLevel.spawnRate && enemiesRef.current.length < 20) {
        const side = Math.floor(Math.random() * 4);
        let ex = 0, ey = 0;
        if (side === 0) { ex = Math.random() * CANVAS_WIDTH; ey = -50; }
        else if (side === 1) { ex = CANVAS_WIDTH + 50; ey = Math.random() * CANVAS_HEIGHT; }
        else if (side === 2) { ex = Math.random() * CANVAS_WIDTH; ey = CANVAS_HEIGHT + 50; }
        else { ex = -50; ey = Math.random() * CANVAS_HEIGHT; }

        const type = Math.random() > 0.7 ? EnemyType.LAVA : EnemyType.STONE;
        enemiesRef.current.push({
          x: ex,
          y: ey,
          width: type === EnemyType.STONE ? 40 : 30,
          height: type === EnemyType.STONE ? 40 : 30,
          health: type === EnemyType.STONE ? 50 : 30,
          maxHealth: type === EnemyType.STONE ? 50 : 30,
          speed: type === EnemyType.STONE ? 1.5 : 2.5,
          type,
          damage: type === EnemyType.STONE ? 10 : 15,
          lastAttackTime: 0
        });
        lastSpawnTimeRef.current = now;
      }

      // 4. Update Projectiles
      projectilesRef.current = projectilesRef.current.filter(proj => {
        proj.x += proj.vx;
        proj.y += proj.vy;
        if (proj.lifeTime !== undefined) proj.lifeTime--;
        
        if (proj.owner === 'player') {
          for (const enemy of enemiesRef.current) {
            if (proj.x > enemy.x && proj.x < enemy.x + enemy.width && proj.y > enemy.y && proj.y < enemy.y + enemy.height) {
              enemy.health -= proj.damage;
              for (let i = 0; i < 5; i++) {
                particlesRef.current.push({
                  x: proj.x,
                  y: proj.y,
                  vx: (Math.random() - 0.5) * 4,
                  vy: (Math.random() - 0.5) * 4,
                  life: 20,
                  maxLife: 20,
                  color: enemy.type === EnemyType.LAVA ? '#f97316' : '#78716c',
                  size: Math.random() * 3 + 1
                });
              }
              if (proj.isExplosive) {
                enemiesRef.current.forEach(e => {
                  const dist = Math.sqrt((e.x - proj.x)**2 + (e.y - proj.y)**2);
                  if (dist < 100) e.health -= proj.damage;
                });
                for (let i = 0; i < 20; i++) {
                  particlesRef.current.push({
                    x: proj.x,
                    y: proj.y,
                    vx: (Math.random() - 0.5) * 10,
                    vy: (Math.random() - 0.5) * 10,
                    life: 40,
                    maxLife: 40,
                    color: '#ef4444',
                    size: Math.random() * 6 + 2
                  });
                }
              }
              return false;
            }
          }
        }
        return proj.x > -100 && proj.x < CANVAS_WIDTH + 100 && proj.y > -100 && proj.y < CANVAS_HEIGHT + 100 && (proj.lifeTime === undefined || proj.lifeTime > 0);
      });

      // 5. Update Enemies
      enemiesRef.current = enemiesRef.current.filter(enemy => {
        const dx = (p.x + p.width / 2) - (enemy.x + enemy.width / 2);
        const dy = (p.y + p.height / 2) - (enemy.y + enemy.height / 2);
        const dist = Math.sqrt(dx * dx + dy * dy);
        
        if (dist > 5) {
          enemy.x += (dx / dist) * enemy.speed;
          enemy.y += (dy / dist) * enemy.speed;
        }

        if (dist < 30 && now - enemy.lastAttackTime > 1000) {
          p.health -= enemy.damage;
          enemy.lastAttackTime = now;
          for (let i = 0; i < 10; i++) {
            particlesRef.current.push({
              x: p.x + p.width / 2,
              y: p.y + p.height / 2,
              vx: (Math.random() - 0.5) * 6,
              vy: (Math.random() - 0.5) * 6,
              life: 30,
              maxLife: 30,
              color: '#ef4444',
              size: Math.random() * 4 + 1
            });
          }
        }

        if (enemy.health <= 0) {
          setMoney(m => m + (enemy.type === EnemyType.STONE ? 20 : 35));
          setScore(s => s + (enemy.type === EnemyType.STONE ? 100 : 200));
          if (Math.random() > 0.9) {
            const types = [WeaponType.SHOTGUN, WeaponType.SMG, WeaponType.FLAMETHROWER, WeaponType.GRENADE_LAUNCHER];
            lootCratesRef.current.push({
              x: enemy.x,
              y: enemy.y,
              width: 24,
              height: 24,
              weaponType: types[Math.floor(Math.random() * types.length)]
            });
          }
          return false;
        }
        return true;
      });

      // 6. Update Loot Crates
      lootCratesRef.current = lootCratesRef.current.filter(crate => {
        const dist = Math.sqrt((p.x - crate.x)**2 + (p.y - crate.y)**2);
        if (dist < 40) {
          const weapon = { ...WEAPONS[crate.weaponType], isUnlocked: true };
          const existing = p.weapons.find(w => w.type === weapon.type);
          if (existing) {
            if (existing.ammo !== undefined && weapon.ammo !== undefined) {
              existing.ammo += weapon.ammo;
            }
          } else {
            p.weapons.push(weapon);
          }
          return false;
        }
        return true;
      });

      // 7. Update Particles
      particlesRef.current = particlesRef.current.filter(part => {
        part.x += part.vx;
        part.y += part.vy;
        part.life--;
        return part.life > 0;
      });

      if (p.health <= 0) setGameState(GameState.GAMEOVER);
      if (score >= currentLevel.targetScore) setGameState(GameState.LEVEL_COMPLETE);

      draw();
      frameIdRef.current = requestAnimationFrame(update);
    };

    const draw = () => {
      const ctx = canvasRef.current?.getContext('2d');
      if (!ctx) return;

      ctx.fillStyle = currentLevel.theme === 'CAVE' ? '#1c1917' : currentLevel.theme === 'DUNGEON' ? '#0c0a09' : '#1c0a00';
      ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

      ctx.strokeStyle = 'rgba(255,255,255,0.03)';
      ctx.lineWidth = 1;
      for (let i = 0; i < CANVAS_WIDTH; i += 40) {
        ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, CANVAS_HEIGHT); ctx.stroke();
      }
      for (let i = 0; i < CANVAS_HEIGHT; i += 40) {
        ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(CANVAS_WIDTH, i); ctx.stroke();
      }

      // Random "rocks" or "debris" for detail
      ctx.fillStyle = 'rgba(0,0,0,0.2)';
      for (let i = 0; i < 50; i++) {
        const rx = (i * 137) % CANVAS_WIDTH;
        const ry = (i * 243) % CANVAS_HEIGHT;
        ctx.fillRect(rx, ry, 2, 2);
      }

      if (currentLevel.theme === 'LAVA_FOREST') {
        ctx.fillStyle = '#450a0a';
        ctx.beginPath(); ctx.ellipse(200, 200, 120, 60, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#7c2d12';
        ctx.beginPath(); ctx.ellipse(200, 200, 100, 50, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ea580c';
        ctx.beginPath(); ctx.ellipse(200, 200, 80, 30, 0, 0, Math.PI * 2); ctx.fill();
        
        // Lava sparks
        if (Math.random() > 0.9) {
          particlesRef.current.push({
            x: 150 + Math.random() * 100,
            y: 180 + Math.random() * 40,
            vx: (Math.random() - 0.5) * 2,
            vy: -Math.random() * 3,
            life: 40,
            maxLife: 40,
            color: '#fdba74',
            size: Math.random() * 2
          });
        }
      }

      lootCratesRef.current.forEach(crate => {
        ctx.fillStyle = '#854d0e'; ctx.fillRect(crate.x, crate.y, crate.width, crate.height);
        ctx.strokeStyle = '#facc15'; ctx.strokeRect(crate.x + 2, crate.y + 2, crate.width - 4, crate.height - 4);
        ctx.fillStyle = '#facc15'; ctx.font = '10px sans-serif'; ctx.fillText('?', crate.x + 8, crate.y + 16);
      });

      particlesRef.current.forEach(part => {
        ctx.globalAlpha = part.life / part.maxLife;
        ctx.fillStyle = part.color;
        ctx.beginPath(); ctx.arc(part.x, part.y, part.size, 0, Math.PI * 2); ctx.fill();
      });
      ctx.globalAlpha = 1;

      projectilesRef.current.forEach(proj => {
        ctx.fillStyle = proj.color;
        ctx.beginPath(); ctx.arc(proj.x, proj.y, proj.size, 0, Math.PI * 2); ctx.fill();
      });

      enemiesRef.current.forEach(enemy => {
        ctx.fillStyle = enemy.type === EnemyType.STONE ? '#57534e' : '#991b1b';
        ctx.fillRect(enemy.x, enemy.y, enemy.width, enemy.height);
        ctx.strokeStyle = enemy.type === EnemyType.STONE ? '#292524' : '#f97316';
        ctx.lineWidth = 2; ctx.strokeRect(enemy.x + 4, enemy.y + 4, enemy.width - 8, enemy.height - 8);
        ctx.fillStyle = enemy.type === EnemyType.STONE ? '#ef4444' : '#fde047';
        ctx.fillRect(enemy.x + 8, enemy.y + 10, 6, 6); ctx.fillRect(enemy.x + enemy.width - 14, enemy.y + 10, 6, 6);
        ctx.fillStyle = '#444'; ctx.fillRect(enemy.x, enemy.y - 10, enemy.width, 4);
        ctx.fillStyle = '#ef4444'; ctx.fillRect(enemy.x, enemy.y - 10, (enemy.health / enemy.maxHealth) * enemy.width, 4);
      });

      const p = playerRef.current;
      ctx.fillStyle = '#3b82f6'; ctx.fillRect(p.x, p.y, p.width, p.height);
      ctx.strokeStyle = '#1d4ed8'; ctx.strokeRect(p.x + 4, p.y + 4, p.width - 8, p.height - 8);
      ctx.fillStyle = 'white'; ctx.fillRect(p.x + 6, p.y + 8, 6, 6); ctx.fillRect(p.x + p.width - 12, p.y + 8, 6, 6);
      
      const angle = Math.atan2(mouseRef.current.y - (p.y + p.height / 2), mouseRef.current.x - (p.x + p.width / 2));
      ctx.save();
      ctx.translate(p.x + p.width / 2, p.y + p.height / 2); ctx.rotate(angle);
      ctx.fillStyle = '#475569'; ctx.fillRect(10, -4, 20, 8);
      ctx.restore();
    };

    frameIdRef.current = requestAnimationFrame(update);
    return () => cancelAnimationFrame(frameIdRef.current);
  }, [gameState, currentLevelIndex, score]);

  const buyWeapon = (type: WeaponType) => {
    const weapon = WEAPONS[type];
    if (money >= weapon.cost && !unlockedWeapons.includes(type)) {
      setMoney(m => m - weapon.cost);
      setUnlockedWeapons(prev => [...prev, type]);
      playerRef.current.weapons.push({ ...weapon, isUnlocked: true });
    }
  };

  return (
    <div className="min-h-screen bg-neutral-950 text-white font-sans flex flex-col items-center justify-center p-4">
      {gameState === GameState.PLAYING && (
        <div className="absolute top-4 left-4 right-4 flex justify-between items-start pointer-events-none z-10">
          <div className="space-y-2">
            <div className="flex items-center gap-3 bg-black/50 backdrop-blur-md p-3 rounded-xl border border-white/10">
              <div className="w-48 h-4 bg-neutral-800 rounded-full overflow-hidden">
                <motion.div className="h-full bg-red-500" initial={{ width: '100%' }} animate={{ width: `${playerRef.current.health}%` }} />
              </div>
              <span className="text-sm font-bold">{Math.max(0, Math.round(playerRef.current.health))}%</span>
            </div>
            <div className="flex items-center gap-2 bg-black/50 backdrop-blur-md px-3 py-2 rounded-xl border border-white/10 w-fit">
              <Coins className="w-4 h-4 text-yellow-500" /> <span className="text-sm font-mono">{money}</span>
            </div>
          </div>
          <div className="text-right space-y-2">
            <div className="bg-black/50 backdrop-blur-md px-4 py-2 rounded-xl border border-white/10">
              <div className="text-xs text-neutral-400 uppercase tracking-widest">Score</div>
              <div className="text-xl font-bold font-mono">{score}</div>
              <div className="text-[10px] text-neutral-500">Target: {currentLevel.targetScore}</div>
            </div>
            <div className="bg-black/50 backdrop-blur-md px-4 py-2 rounded-xl border border-white/10">
              <div className="text-xs text-neutral-400 uppercase tracking-widest">Weapon</div>
              <div className="text-sm font-bold flex items-center gap-2 justify-end">
                {playerRef.current.weapons[playerRef.current.currentWeaponIndex].name}
                {playerRef.current.weapons[playerRef.current.currentWeaponIndex].ammoType === 'limited' && (
                  <span className="text-blue-400">[{playerRef.current.weapons[playerRef.current.currentWeaponIndex].ammo}]</span>
                )}
              </div>
              <div className="text-[10px] text-neutral-500">[Q/E] to switch</div>
            </div>
          </div>
        </div>
      )}

      <div className="relative rounded-2xl overflow-hidden border-4 border-neutral-800 shadow-2xl shadow-black">
        <canvas ref={canvasRef} width={CANVAS_WIDTH} height={CANVAS_HEIGHT} className="cursor-crosshair" />
        <AnimatePresence>
          {gameState === GameState.START && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 bg-black/80 backdrop-blur-sm flex flex-col items-center justify-center p-8 text-center">
              <h1 className="text-6xl font-black mb-4 tracking-tighter italic text-transparent bg-clip-text bg-gradient-to-b from-orange-400 to-red-600">CAVERN CRAWLER</h1>
              <p className="text-neutral-400 max-w-md mb-8">Lava flows and stone giants await. Survive the depths, collect gold, and upgrade your arsenal.</p>
              <button onClick={() => initGame(0)} className="group relative px-8 py-4 bg-white text-black font-bold rounded-full overflow-hidden transition-transform hover:scale-105 active:scale-95">
                <div className="absolute inset-0 bg-gradient-to-r from-orange-500 to-red-500 opacity-0 group-hover:opacity-100 transition-opacity" />
                <span className="relative flex items-center gap-2">START MISSION <ChevronRight className="w-5 h-5" /></span>
              </button>
              <div className="mt-12 grid grid-cols-3 gap-8 text-xs text-neutral-500 uppercase tracking-widest">
                <div>[WASD] Move</div><div>[MOUSE] Aim & Shoot</div><div>[Q/E] Switch Weapon</div>
              </div>
            </motion.div>
          )}

          {gameState === GameState.PAUSED && (
            <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }} className="absolute inset-0 bg-black/60 backdrop-blur-md flex items-center justify-center p-8">
              <div className="bg-neutral-900 border border-white/10 rounded-3xl p-8 w-full max-w-2xl shadow-2xl">
                <div className="flex justify-between items-center mb-8">
                  <h2 className="text-3xl font-bold flex items-center gap-3 italic"><ShoppingCart className="w-8 h-8 text-orange-500" /> ARMORY SHOP</h2>
                  <div className="flex items-center gap-2 bg-black/50 px-4 py-2 rounded-full border border-white/5"><Coins className="w-5 h-5 text-yellow-500" /><span className="text-xl font-mono font-bold">{money}</span></div>
                </div>
                <div className="grid grid-cols-2 gap-4 mb-8">
                  {Object.values(WEAPONS).map((w) => {
                    const isUnlocked = unlockedWeapons.includes(w.type);
                    const canAfford = money >= w.cost;
                    return (
                      <div key={w.type} className={`p-4 rounded-2xl border transition-all ${isUnlocked ? 'bg-blue-500/10 border-blue-500/30' : 'bg-neutral-800/50 border-white/5'}`}>
                        <div className="flex justify-between items-start mb-2"><div className="font-bold">{w.name}</div>{isUnlocked ? <span className="text-[10px] bg-blue-500 text-white px-2 py-0.5 rounded-full uppercase">Owned</span> : <div className="flex items-center gap-1 text-yellow-500 font-mono text-sm"><Coins className="w-3 h-3" /> {w.cost}</div>}</div>
                        <div className="text-xs text-neutral-500 mb-4 h-8">{w.name === 'Shotgun' ? "Wide spread, high close-range damage." : w.name === 'SMG' ? "Rapid fire, low damage per shot." : w.name === 'Flamethrower' ? "Incinerate everything in your path." : w.name === 'Grenade Launcher' ? "Massive explosive area damage." : "Reliable sidearm with infinite ammo."}</div>
                        {!isUnlocked && <button disabled={!canAfford} onClick={() => buyWeapon(w.type)} className={`w-full py-2 rounded-xl font-bold text-sm transition-all ${canAfford ? 'bg-white text-black hover:bg-orange-500 hover:text-white' : 'bg-neutral-700 text-neutral-500 cursor-not-allowed'}`}>PURCHASE</button>}
                      </div>
                    );
                  })}
                </div>
                <button onClick={() => setGameState(GameState.PLAYING)} className="w-full py-4 bg-white text-black font-bold rounded-2xl hover:bg-orange-500 hover:text-white transition-colors flex items-center justify-center gap-2"><Play className="w-5 h-5 fill-current" /> RESUME BATTLE</button>
              </div>
            </motion.div>
          )}

          {gameState === GameState.GAMEOVER && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="absolute inset-0 bg-red-950/90 backdrop-blur-xl flex flex-col items-center justify-center p-8 text-center">
              <Skull className="w-24 h-24 text-red-500 mb-6" />
              <h2 className="text-6xl font-black mb-2 tracking-tighter italic">YOU FELL</h2>
              <p className="text-red-200/60 mb-8">The depths have claimed another soul.</p>
              <button onClick={() => { setScore(0); setMoney(0); setUnlockedWeapons([WeaponType.PISTOL]); initGame(0); }} className="px-8 py-4 bg-white text-black font-bold rounded-full flex items-center gap-2 hover:bg-red-500 hover:text-white transition-colors"><RotateCcw className="w-5 h-5" /> TRY AGAIN</button>
            </motion.div>
          )}

          {gameState === GameState.LEVEL_COMPLETE && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="absolute inset-0 bg-emerald-950/90 backdrop-blur-xl flex flex-col items-center justify-center p-8 text-center">
              <Zap className="w-24 h-24 text-emerald-400 mb-6" />
              <h2 className="text-6xl font-black mb-2 tracking-tighter italic">AREA CLEARED</h2>
              <p className="text-emerald-200/60 mb-8">You survived the {currentLevel.name}.</p>
              <button onClick={() => { if (currentLevelIndex < LEVELS.length - 1) { initGame(currentLevelIndex + 1); } else { setGameState(GameState.START); } }} className="px-8 py-4 bg-white text-black font-bold rounded-full flex items-center gap-2 hover:bg-emerald-500 hover:text-white transition-colors">{currentLevelIndex < LEVELS.length - 1 ? 'NEXT LEVEL' : 'VICTORY - BACK TO MENU'} <ChevronRight className="w-5 h-5" /></button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <div className="mt-8 flex gap-12 text-neutral-500 text-[10px] uppercase tracking-[0.2em]">
        <div className="flex items-center gap-2"><Crosshair className="w-3 h-3" /> Precise Aiming</div>
        <div className="flex items-center gap-2"><Flame className="w-3 h-3" /> Lava Hazards</div>
        <div className="flex items-center gap-2"><Sword className="w-3 h-3" /> Stone Giants</div>
        <div className="flex items-center gap-2"><Bomb className="w-3 h-3" /> Explosive Drops</div>
      </div>
    </div>
  );
}
