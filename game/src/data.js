// Emberline Tactics — static game data.
// Nine unit classes, twenty-four named skills, twelve hand-built
// campaign battlefields, sixteen feats. Everything the title screen
// counts is defined here and is really playable.

export const TILE = {
  '.': { name: 'Ember plain', cost: 1, def: 0, avoid: 0, glyph: '' },
  '=': { name: 'Old road', cost: 1, def: 0, avoid: 0, glyph: '' },
  f: { name: 'Pinewood', cost: 2, def: 2, avoid: 15, glyph: '♣' },
  h: { name: 'High ground', cost: 2, def: 1, avoid: 10, glyph: '▲' },
  w: { name: 'River', cost: 99, def: 0, avoid: 0, glyph: '≈' },
  b: { name: 'Bridge', cost: 1, def: 0, avoid: 0, glyph: '═' },
  r: { name: 'Cinder rock', cost: 99, def: 0, avoid: 0, glyph: '◆' },
  t: { name: 'Watch fort', cost: 2, def: 3, avoid: 20, glyph: '♜' },
  s: { name: 'Tide shrine', cost: 1, def: 2, avoid: 10, glyph: '✦' },
  l: { name: 'Lava flow', cost: 99, def: 0, avoid: 0, glyph: '🔥' },
  x: { name: 'Scorched earth', cost: 1, def: 0, avoid: 0, glyph: '·' },
};

// range is [min, max] in Manhattan tiles. spd drives the turn order.
export const CLASSES = {
  warden:    { name: 'Warden',     glyph: '🛡', weapon: 'Oathblade', hp: 30, atk: 11, def: 8, res: 4, spd: 6,  mov: 5, range: [1, 1], crit: 5,  hue: '#e8b34b', blurb: 'Shield of the line. Holds forts and shrines.' },
  lancer:    { name: 'Lancer',     glyph: '🔱', weapon: 'Ash spear', hp: 26, atk: 10, def: 6, res: 4, spd: 7,  mov: 5, range: [1, 2], crit: 8,  hue: '#7fc7a5', blurb: 'Strikes over the front rank at range 1–2.' },
  archer:    { name: 'Archer',     glyph: '🏹', weapon: 'Yew longbow', hp: 22, atk: 10, def: 4, res: 5, spd: 8, mov: 5, range: [2, 3], crit: 12, hue: '#a8d97c', blurb: 'Deadly at 2–3 tiles, helpless up close.' },
  pyromancer:{ name: 'Pyromancer', glyph: '🔥', weapon: 'Ember staff', hp: 21, atk: 12, def: 3, res: 8, spd: 7, mov: 5, range: [1, 2], crit: 6, hue: '#ff7a45', blurb: 'Sets the battlefield itself alight.' },
  frostcaller:{ name: 'Frostcaller', glyph: '❄️', weapon: 'Rime bell', hp: 22, atk: 10, def: 4, res: 9, spd: 6, mov: 5, range: [1, 2], crit: 4, hue: '#7cc7e8', blurb: 'Freezes feet and douses wildfire.' },
  cleric:    { name: 'Cleric',     glyph: '✚', weapon: 'Dawn mace', hp: 23, atk: 7,  def: 5, res: 9, spd: 7,  mov: 5, range: [1, 2], crit: 2,  hue: '#f2e3a1', blurb: 'Mends wounds; the fallen remember her.' },
  rogue:     { name: 'Rogue',      glyph: '🗡', weapon: 'Twin knives', hp: 23, atk: 10, def: 4, res: 5, spd: 11, mov: 6, range: [1, 1], crit: 22, hue: '#c79ce8', blurb: 'First in the turn order, crits from shadow.' },
  rider:     { name: 'Ember Rider', glyph: '🐎', weapon: 'Cavalry lance', hp: 27, atk: 11, def: 6, res: 4, spd: 9, mov: 7, range: [1, 1], crit: 8, hue: '#e88a5a', blurb: 'Seven tiles of charge across open ground.' },
  skyrider:  { name: 'Skyrider',   glyph: '🪽', weapon: 'Sky bow', hp: 23, atk: 10, def: 4, res: 6, spd: 10, mov: 6, range: [1, 2], crit: 10, hue: '#9ad1ff', blurb: 'Flies over river, lava and flood alike.', fly: true },
};

// kind: damage | aoe | heal | buff | debuff | self. power scales the effect.
export const SKILLS = [
  { id: 'oathwall',   cls: 'warden',     name: 'Oathwall',      cd: 3, range: [0, 0], kind: 'self',   power: 5,  desc: '+5 DEF until your next turn' },
  { id: 'shieldbash', cls: 'warden',     name: 'Shield Bash',   cd: 2, range: [1, 1], kind: 'damage', power: 0.7, stun: true, desc: '70% damage, target loses its turn' },
  { id: 'pierce',     cls: 'lancer',     name: 'Piercing Thrust', cd: 2, range: [1, 2], kind: 'damage', power: 1.0, pierce: true, desc: 'Ignores terrain defence' },
  { id: 'phalanx',    cls: 'lancer',     name: 'Phalanx Cry',   cd: 4, range: [0, 0], kind: 'buff',   power: 3, stat: 'def', desc: 'Allies within 2 tiles +3 DEF' },
  { id: 'volley',     cls: 'archer',     name: 'Rain of Arrows', cd: 3, range: [2, 3], kind: 'aoe',   power: 0.8, desc: '80% damage to a 3×3 patch' },
  { id: 'deadeye',    cls: 'archer',     name: 'Deadeye',       cd: 3, range: [2, 4], kind: 'damage', power: 1.3, sure: true, desc: '130% damage, never misses' },
  { id: 'wildfire',   cls: 'pyromancer', name: 'Wildfire',      cd: 3, range: [1, 3], kind: 'aoe',    power: 0.9, ignite: true, desc: '90% damage and sets tiles ablaze' },
  { id: 'embernova',  cls: 'pyromancer', name: 'Ember Nova',    cd: 4, range: [0, 0], kind: 'aoeSelf', power: 1.1, ignite: true, desc: '110% to every adjacent enemy, ignites' },
  { id: 'deepfreeze', cls: 'frostcaller', name: 'Deep Freeze',  cd: 3, range: [1, 2], kind: 'damage', power: 0.8, slow: 3, desc: '80% damage, −3 SPD and MOV' },
  { id: 'rimeward',   cls: 'frostcaller', name: 'Rime Ward',    cd: 3, range: [0, 0], kind: 'buff',   power: 4, stat: 'res', douse: true, desc: 'Allies +4 RES, douses nearby fire' },
  { id: 'dawnmend',   cls: 'cleric',     name: 'Dawn Mend',     cd: 1, range: [1, 2], kind: 'heal',   power: 14, desc: 'Restore 14 HP to an ally' },
  { id: 'revive-light', cls: 'cleric',   name: 'Kindle Ghost',  cd: 5, range: [0, 0], kind: 'self',   power: 0, ghost: true, desc: 'Call a fallen ally back as a ghost' },
  { id: 'backstab',   cls: 'rogue',      name: 'Backstab',      cd: 2, range: [1, 1], kind: 'damage', power: 1.2, critBonus: 35, desc: '120% damage, +35 crit' },
  { id: 'smokebomb',  cls: 'rogue',      name: 'Smoke Bomb',    cd: 3, range: [0, 0], kind: 'self',   power: 40, avoid: true, desc: '+40 avoid until your next turn' },
  { id: 'charge',     cls: 'rider',      name: 'Ember Charge',  cd: 2, range: [1, 1], kind: 'damage', power: 1.4, desc: '140% damage after a long ride' },
  { id: 'rally',      cls: 'rider',     name: 'Rally Horn',    cd: 4, range: [0, 0], kind: 'buff',   power: 3, stat: 'atk', desc: 'Allies within 2 tiles +3 ATK' },
  { id: 'divebomb',   cls: 'skyrider',   name: 'Dive Bomb',     cd: 3, range: [1, 1], kind: 'aoe',    power: 1.0, desc: '100% damage to a 3×3 patch below' },
  { id: 'tailwind',   cls: 'skyrider',   name: 'Tailwind',      cd: 3, range: [0, 0], kind: 'buff',   power: 2, stat: 'spd', desc: 'Allies within 2 tiles +2 SPD' },
  { id: 'secondwind', cls: 'warden',     name: 'Second Wind',   cd: 4, range: [0, 0], kind: 'self',   power: 10, healSelf: true, desc: 'Restore 10 HP to yourself' },
  { id: 'pinshot',    cls: 'archer',     name: 'Pinning Shot',  cd: 2, range: [2, 3], kind: 'damage', power: 0.8, slow: 4, desc: '80% damage, pins feet (−4 MOV)' },
  { id: 'cinderstorm', cls: 'pyromancer', name: 'Cinder Storm', cd: 5, range: [2, 4], kind: 'aoe',   power: 1.2, ignite: true, desc: '120% damage 3×3, ignites the ground' },
  { id: 'sanctuary',  cls: 'cleric',     name: 'Sanctuary',     cd: 4, range: [0, 0], kind: 'buff',   power: 6, stat: 'def', desc: 'Allies within 2 tiles +6 DEF' },
  { id: 'frostbite',  cls: 'frostcaller', name: 'Frostbite',    cd: 2, range: [1, 3], kind: 'damage', power: 1.1, desc: '110% damage at long range' },
  { id: 'ghostvolley', cls: 'skyrider',  name: 'Ghost Volley',  cd: 4, range: [1, 3], kind: 'damage', power: 1.0, pierce: true, desc: 'Spectral arrows ignore defence' },
];
export const skillById = (id) => SKILLS.find((s) => s.id === id);
export const skillsOf = (cls) => SKILLS.filter((s) => s.cls === cls).slice(0, 3);

// The player's named company. Fallen names return as ghosts next battle.
export const COMPANY = [
  { name: 'Mara', cls: 'warden' }, { name: 'Tobin', cls: 'lancer' },
  { name: 'Sef', cls: 'archer' }, { name: 'Ilya', cls: 'pyromancer' },
  { name: 'Noor', cls: 'frostcaller' }, { name: 'Pell', cls: 'cleric' },
  { name: 'Vex', cls: 'rogue' }, { name: 'Runa', cls: 'rider' },
  { name: 'Alto', cls: 'skyrider' },
];
export const ENEMY_NAMES = ['Ashfang', 'Cinder', 'Maw', 'Gloam', 'Rook', 'Sable', 'Thorn', 'Vandal', 'Pyre', 'Husk', 'Morvain', 'Kestrel'];

// 12 hand-built maps, 12×9. objective: rout | seize | survive | boss.
export const MAPS = [
  { name: '1 · Ashes at Dawn', objective: 'rout', par: 6, tide: false,
    intro: 'Raiders burned the tollhouse. Drive them off the plain.',
    grid: ['............','..ff....ff..','.f....hh...f','....f..h....','..t......t..','....f..f....','.f....hh...f','..ff....ff..','............'],
    deploy: [[1,4],[2,3],[2,5],[1,2],[1,6],[2,4]],
    foes: [['rogue',9,3],['lancer',10,4],['archer',10,2],['warden',9,5],['rider',10,6]] },
  { name: '2 · The Pinewood Ambush', objective: 'rout', par: 7, tide: false,
    intro: 'Pinewood hides blades. Forest grants +2 DEF and +15 avoid.',
    grid: ['..ff..ff..ff','f..f.ff.f..f','.ff......ff.','..f..tt..f..','....f..f....','..f..tt..f..','.ff......ff.','f..f.ff.f..f','..ff..ff..ff'],
    deploy: [[0,4],[1,3],[1,5],[0,2],[0,6],[1,4]],
    foes: [['rogue',8,2],['rogue',8,6],['archer',10,4],['lancer',9,3],['lancer',9,5],['warden',10,4]] },
  { name: '3 · River of Cinders', objective: 'seize', par: 8, tide: true,
    intro: 'Cross the bridge and seize the tide shrine. The river rises every 3 rounds.',
    grid: ['.....ww.....','..f..ww..f..','.....ww.....','..h..ww..h..','=====bb=====','..h..ww..s..','.....ww.....','..f..ww..f..','.....ww.....'],
    deploy: [[1,4],[2,3],[2,5],[1,2],[1,6],[2,4]],
    foes: [['lancer',8,3],['lancer',8,5],['archer',9,2],['archer',9,6],['warden',10,5],['pyromancer',10,3]] },
  { name: '4 · High Ground', objective: 'rout', par: 7, tide: false,
    intro: 'Archers on hills gain range. Take the heights from them.',
    grid: ['...hh...hh..','..hhhh.hhhh.','.hh..ff..hh.','....f..f....','..t......t..','....f..f....','.hh..ff..hh.','..hhhh.hhhh.','...hh...hh..'],
    deploy: [[1,4],[2,3],[2,5],[1,2],[1,6],[2,4]],
    foes: [['archer',9,1],['archer',9,7],['skyrider',8,4],['lancer',9,3],['lancer',9,5],['warden',10,4]] },
  { name: '5 · Hold the Watch Fort', objective: 'survive', par: 6, rounds: 6, tide: false,
    intro: 'Survive 6 rounds inside the fort walls. Reinforcements are coming.',
    grid: ['............','.ff......ff.','....tttt....','...t....t...','...t.ss.t...','...t....t...','....tttt....','.ff......ff.','............'],
    deploy: [[5,4],[6,4],[5,3],[6,5],[4,4],[7,4]],
    foes: [['rider',1,1],['rider',10,1],['rogue',1,7],['rogue',10,7],['lancer',5,0],['lancer',6,8],['pyromancer',0,4],['archer',11,4]] },
  { name: '6 · The Burning Steppe', objective: 'rout', par: 8, tide: false, weather: 'ember',
    intro: 'Dry grass, wildfire weather. Fire spreads through pinewood each round.',
    grid: ['..f..ll..f..','.f...ll...f.','.....ll.....','..f..ll..f..','.....bb.....','..f..ll..f..','.....ll.....','.f...ll...f.','..f..ll..f..'],
    deploy: [[1,4],[2,3],[2,5],[1,2],[1,6],[2,4]],
    foes: [['pyromancer',9,2],['pyromancer',9,6],['rider',8,4],['rogue',9,4],['archer',10,3],['warden',10,5]] },
  { name: '7 · Floodplain', objective: 'seize', par: 9, tide: true,
    intro: 'The tide floods low ground every 3 rounds. Skyriders do not care.',
    grid: ['.w....ww....','..w..f..w.f.','...w....w...','f...ww....f.','....w..s....','f...ww....f.','...w....w...','..w..f..w.f.','.w....ww....'],
    deploy: [[1,4],[2,3],[2,5],[1,2],[1,6],[2,4]],
    foes: [['frostcaller',9,2],['frostcaller',9,6],['lancer',8,4],['archer',10,4],['warden',10,5],['skyrider',9,4]] },
  { name: '8 · Cinder Rocks', objective: 'rout', par: 8, tide: false, weather: 'fog',
    intro: 'A maze of cinder rock. Rogues love a maze; so do ambushes.',
    grid: ['..r...r...r.','....r...r...','.r...r...r..','...r...r....','..r..tt..r..','...r...r....','.r...r...r..','....r...r...','..r...r...r.'],
    deploy: [[0,4],[1,3],[1,5],[0,2],[0,6],[1,4]],
    foes: [['rogue',8,2],['rogue',8,6],['rogue',10,4],['pyromancer',10,2],['frostcaller',10,6],['warden',9,4]] },
  { name: '9 · The Ember Road', objective: 'boss', par: 9, tide: false,
    intro: 'Morvain the Ashfang holds the road. Bring the boss down.',
    grid: ['............','..ff....ff..','....hhhh....','..f.h..h.f..','=====tt=====','..f.h..h.f..','....hhhh....','..ff....ff..','............'],
    deploy: [[1,4],[2,3],[2,5],[1,2],[1,6],[2,4]],
    foes: [['warden',9,4,'boss'],['lancer',8,3],['lancer',8,5],['archer',10,2],['archer',10,6],['cleric',10,4]] },
  { name: '10 · Twin Shrines', objective: 'seize', par: 9, tide: true,
    intro: 'Two shrines, one tide. Seize either shrine to break the rite.',
    grid: ['..s..ww..s..','.f...ww...f.','.....ww.....','..h..bb..h..','.....ww.....','..h..bb..h..','.....ww.....','.f...ww...f.','..s..ww..s..'],
    deploy: [[1,4],[2,3],[2,5],[1,2],[1,6],[2,4]],
    foes: [['frostcaller',9,1],['pyromancer',9,7],['warden',10,4],['lancer',8,3],['lancer',8,5],['skyrider',9,4],['archer',10,2]] },
  { name: '11 · Night of Ghosts', objective: 'survive', par: 7, rounds: 7, tide: false, weather: 'fog',
    intro: 'Survive 7 rounds. Your fallen fight beside you tonight.',
    grid: ['f..f....f..f','.f..f..f..f.','..f..tt..f..','....t..t....','f...tss t...'.replace(' ','.'),'....t..t....','..f..tt..f..','.f..f..f..f.','f..f....f..f'],
    deploy: [[5,4],[6,4],[5,3],[6,5],[4,4],[7,4]],
    foes: [['rogue',0,0],['rogue',11,0],['rogue',0,8],['rogue',11,8],['pyromancer',5,0],['frostcaller',6,8],['rider',0,4],['rider',11,4]] },
  { name: '12 · The Emberline', objective: 'boss', par: 10, tide: true, weather: 'ember',
    intro: 'Kestrel, Queen of Cinders, waits beyond fire and flood. End it.',
    grid: ['..f..ww..f..','.f...ww...f.','..h..bb..h..','.....ww.....','..t..ww..t..','.....ww.....','..h..bb..h..','.f...ww...f.','..f..ww..f..'],
    deploy: [[1,4],[2,3],[2,5],[1,2],[1,6],[2,4]],
    foes: [['skyrider',10,4,'boss'],['pyromancer',9,2],['frostcaller',9,6],['warden',8,4],['lancer',9,3],['lancer',9,5],['cleric',11,4],['archer',10,1]] },
];

export const FEATS = [
  ['first-blood', 'First Blood', 'Land the first kill of the campaign'],
  ['dawn', 'Ashes at Dawn', 'Win the first battle'],
  ['halfway', 'Half the Emberline', 'Win 6 battles'],
  ['emberline', 'The Emberline', 'Win all 12 battles'],
  ['untouched', 'Untouched', 'Win a battle losing nobody'],
  ['s-grade', 'S Grade', 'Earn an S grade on any map'],
  ['crit', 'From Shadow', 'Land a critical hit'],
  ['boss-slayer', 'Boss Slayer', 'Defeat a boss'],
  ['mender', 'Mender', 'Heal 40 HP in total'],
  ['wildfire', 'Wildfire', 'Ignite 8 tiles in total'],
  ['ghost', 'The Fallen Return', 'Field a ghost of a fallen ally'],
  ['level-up', 'Seasoned', 'Level a unit up'],
  ['seize', 'Shrinekeeper', 'Seize a tide shrine'],
  ['holdout', 'Holdout', 'Survive a defence map'],
  ['arsenal', 'Full Arsenal', 'Use 10 skills in total'],
  ['swift', 'Swift Victory', 'Win at or under par rounds'],
];

export const OBJECTIVE_TEXT = {
  rout: 'Rout every enemy on the map',
  seize: 'Seize the tide shrine ✦ (end a unit\'s turn on it)',
  survive: 'Survive until the last round',
  boss: 'Defeat the boss ★',
};
