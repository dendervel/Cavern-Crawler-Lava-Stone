/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export enum WeaponType {
  PISTOL = 'PISTOL',
  SHOTGUN = 'SHOTGUN',
  SMG = 'SMG',
  FLAMETHROWER = 'FLAMETHROWER',
  GRENADE_LAUNCHER = 'GRENADE_LAUNCHER',
}

export interface Weapon {
  type: WeaponType;
  name: string;
  damage: number;
  fireRate: number; // ms between shots
  projectileSpeed: number;
  projectileColor: string;
  projectileSize: number;
  cost: number;
  isUnlocked: boolean;
  ammoType: 'infinite' | 'limited';
  ammo?: number;
  spread?: number;
  isAreaOfEffect?: boolean;
  isFlame?: boolean;
  isExplosive?: boolean;
}

export interface Entity {
  x: number;
  y: number;
  width: number;
  height: number;
  health: number;
  maxHealth: number;
  speed: number;
}

export interface Player extends Entity {
  money: number;
  weapons: Weapon[];
  currentWeaponIndex: number;
  score: number;
}

export enum EnemyType {
  STONE = 'STONE',
  LAVA = 'LAVA',
}

export interface Enemy extends Entity {
  type: EnemyType;
  damage: number;
  lastAttackTime: number;
}

export interface Projectile {
  x: number;
  y: number;
  vx: number;
  vy: number;
  damage: number;
  color: string;
  size: number;
  owner: 'player' | 'enemy';
  isExplosive?: boolean;
  isFlame?: boolean;
  lifeTime?: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

export interface LootCrate {
  x: number;
  y: number;
  width: number;
  height: number;
  weaponType: WeaponType;
}

export enum GameState {
  START = 'START',
  PLAYING = 'PLAYING',
  PAUSED = 'PAUSED',
  SHOP = 'SHOP',
  GAMEOVER = 'GAMEOVER',
  LEVEL_COMPLETE = 'LEVEL_COMPLETE',
}

export interface Level {
  id: number;
  name: string;
  theme: 'CAVE' | 'DUNGEON' | 'LAVA_FOREST';
  enemyCount: number;
  spawnRate: number;
  targetScore: number;
}
