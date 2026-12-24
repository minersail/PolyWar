// The rules of a battle, with no drawing. Ported from the original battle.js.
export const SIZE = 6;
export const SLOTS = 12; // two rows of six, front row first
export const CIRCLE = 1, SQUARE = 2, TRIANGLE = 3;

const HEALTH = { [CIRCLE]: 150, [SQUARE]: 400, [TRIANGLE]: 100 };
const DAMAGE = { [CIRCLE]: 50, [SQUARE]: 50, [TRIANGLE]: 100 };
const MAX_TURNS = 600; // a battle that goes on this long is a tie

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

export class Battle {
  // Each squad is an array of 12 shape numbers, 0 for an empty spot.
  constructor(squad1, squad2) {
    const place = (squad, team) => squad
      .map((type, i) => ({ type, i }))
      .filter(s => s.type)
      .map(({ type, i }) => {
        const col = i % SIZE, row = Math.floor(i / SIZE);
        return {
          type, team, health: HEALTH[type], maxHealth: HEALTH[type],
          x: team === 0 ? col : SIZE - 1 - col,
          y: team === 0 ? SIZE - 2 + row : 1 - row,
        };
      });
    const a = place(squad1, 0), b = place(squad2, 1);

    // The teams take turns, one unit at a time.
    this.units = [];
    for (let i = 0; i < Math.max(a.length, b.length); i++) {
      if (a[i]) this.units.push(a[i]);
      if (b[i]) this.units.push(b[i]);
    }
    this.units.forEach((u, id) => { u.id = id; });
    this.next = 0;
    this.turns = 0;
    this.winner = null; // 0 or 1 for a team, -1 for a tie
    this.checkWin();
  }

  alive(team) {
    return this.units.filter(u => u.health > 0 && u.team === team);
  }

  at(x, y) {
    return this.units.find(u => u.health > 0 && u.x === x && u.y === y) || null;
  }

  checkWin() {
    const a = this.alive(0).length, b = this.alive(1).length;
    if (!a || !b) this.winner = a ? 0 : b ? 1 : -1;
    else if (this.turns >= MAX_TURNS) this.winner = -1;
  }

  // Plays one unit's turn and says what happened:
  // { unit, move: true | false, shots: [{ x, y, hit: unit | null }] }
  step() {
    if (this.winner !== null) return null;
    while (this.units[this.next].health <= 0) this.advance();
    const unit = this.units[this.next];
    this.advance();
    this.turns++;

    const targets = this.targets(unit);
    let move = false;
    const shots = [];
    if (targets.length) {
      for (const { x, y } of targets) {
        const found = this.at(x, y);
        const hit = found && found.team !== unit.team ? found : null;
        if (hit) hit.health = Math.max(0, hit.health - DAMAGE[unit.type]);
        shots.push({ x, y, hit });
      }
    } else {
      move = this.moveToward(unit);
    }
    this.checkWin();
    return { unit, move, shots };
  }

  advance() {
    this.next = (this.next + 1) % this.units.length;
  }

  enemies(unit) {
    return this.alive(1 - unit.team).sort((a, b) => a.y - b.y || a.x - b.x);
  }

  // The spots a unit fires at this turn. None means it moves instead.
  targets(unit) {
    const enemies = this.enemies(unit);
    if (unit.type === CIRCLE) { // anything close by
      const t = enemies.find(e => dist(unit, e) < 3);
      return t ? [t] : [];
    }
    if (unit.type === TRIANGLE) { // anything in the same row or column
      const t = enemies.find(e => e.y === unit.y) || enemies.find(e => e.x === unit.x);
      return t ? [t] : [];
    }
    // Squares hit all three spots on one side.
    const { x, y } = unit;
    const enemyAt = (dx, dy) => enemies.some(e => e.x === x + dx && e.y === y + dy);
    let side = [];
    if (enemyAt(0, -1)) side = [[-1, -1], [0, -1], [1, -1]];
    else if (enemyAt(1, 0) || enemyAt(1, -1)) side = [[1, -1], [1, 0], [1, 1]];
    else if (enemyAt(0, 1) || enemyAt(1, 1)) side = [[-1, 1], [0, 1], [1, 1]];
    else if (enemyAt(-1, -1) || enemyAt(-1, 0) || enemyAt(-1, 1)) side = [[-1, -1], [-1, 0], [-1, 1]];
    return side
      .map(([dx, dy]) => ({ x: x + dx, y: y + dy }))
      .filter(s => s.x >= 0 && s.x < SIZE && s.y >= 0 && s.y < SIZE);
  }

  // One step toward the nearest enemy, in the closest of eight directions.
  moveToward(unit) {
    const closest = this.enemies(unit).reduce((a, b) => (dist(unit, b) < dist(unit, a) ? b : a));
    const eighth = Math.round(Math.atan2(closest.y - unit.y, closest.x - unit.x) / (Math.PI / 4));
    const x = unit.x + Math.round(Math.cos(eighth * Math.PI / 4));
    const y = unit.y + Math.round(Math.sin(eighth * Math.PI / 4));
    if (this.at(x, y)) return false;
    unit.x = x;
    unit.y = y;
    return true;
  }
}

// Squads travel in links as 12 digits, such as 222222131313.
export const encode = units => units.join('');
export function decode(text) {
  return /^[0-3]{12}$/.test(text || '') ? [...text].map(Number) : null;
}
