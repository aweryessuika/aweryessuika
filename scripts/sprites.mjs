// Hand-placed pixel art. Every sprite is rows of palette keys from pixel.mjs; '.' is transparent.
import { checkSprite } from './pixel.mjs';

// ------------------------------------------------------------------ the player (24 x 32)
// Chibi creator: big wavy dark hair, white tee, dark jeans. Light comes from the top-left,
// so shadows (S, W, P) sit on the right and bottom; outline 'o' is shared everywhere.

const HEAD = [
  '.........oo..ooo........',
  '.......oohcooHhcoo......',
  '.....oohhHHhhhhhhcoo....',
  '....ohhHhhhhHHhhhhhco...',
  '...ohhHhhhhHhhhHHhhhco..',
  '...ohHhhhhHhhhhHhhhhhco.',
  '..ohHhhhhhhhhhHhhhhhhco.',
  '..ohhhhHhhhhhhhhhhhhhhco',
  '..ohhhhhhhhhhhhhhhhhhhco',
  '..ohhhhlhhhhhhhlhhhhhhco',
  '..ohhhlllshhhhlllsshhhco',
  '..ohhlllllssssllllsshhco',
  '..ohlllllllllllllsssshco',
];

const EYES_OPEN = [
  '..oSllowllllllowlsssSho.',
  '...oSlooslllllooSssSSo..',
  '...oslooslllllooSsssso..',
];

const EYES_SHUT = [
  '..oSlllllllllllllsssSho.',
  '...oSlooslllllooSssSSo..',
  '...osllllllllllllsssso..',
];

const FACE_LOW = [
  '...osrrllllllllrrssso...',
  '....oslllllmmlllssso....',
  '.....oossllllsssoo......',
  '.......ooSSSSSSoo.......',
];

const BODY_IDLE = [
  '......owwwwwwwwwwo......',
  '.....owwwwwwwwwwwWo.....',
  '....owwwwwwwwwwwwWWo....',
  '...olowwwwwwwwwwwWWoSo..',
  '...olowwwwwwwwwwwWWoSo..',
  '...olowwwwwwwwwwWWWoSo..',
  '...ooowWwwwwwwwWWWWooo..',
  '.....oqqqqqqqqqqqNo.....',
  '.....oqqqqNoqqqqqNo.....',
  '.....oqqqNo.oqqqqNo.....',
  '.....ooooo..oooooo......',
];

// Right hand up in a thumbs-up, the nod to the reference profile's waving GIF.
const BODY_THUMBS = [
  '......owwwwwwwwwwo...oo.',
  '.....owwwwwwwwwwwWo.olo.',
  '....owwwwwwwwwwwwWWoolo.',
  '...olowwwwwwwwwwwWWollso',
  '...olowwwwwwwwwwwWWWlsso',
  '...olowwwwwwwwwwWWWWoSo.',
  '...ooowWwwwwwwwWWWWWoo..',
  '.....oqqqqqqqqqqqNo.....',
  '.....oqqqqNoqqqqqNo.....',
  '.....oqqqNo.oqqqqNo.....',
  '.....ooooo..oooooo......',
];

const PAD = '........................';

export const PLAYER = {
  idle: [...HEAD, ...EYES_OPEN, ...FACE_LOW, ...BODY_IDLE, PAD],
  blink: [...HEAD, ...EYES_SHUT, ...FACE_LOW, ...BODY_IDLE, PAD],
  thumbs: [...HEAD, ...EYES_OPEN, ...FACE_LOW, ...BODY_THUMBS, PAD],
};

for (const [name, rows] of Object.entries(PLAYER)) checkSprite(`player.${name}`, rows, 24, 32);

// ------------------------------------------------------------------ mini runner (12 x 16), two run frames

const RUN_TOP = [
  '...oo.ooo...',
  '..ohhohHhoo.',
  '.ohhHhhhhhco',
  '.ohhhhhhhhco',
  '.ohllhhllhco',
  '.olowllowlo.',
  '.olllllllso.',
  '..ollmmlso..',
  '...oowwoo...',
];

export const RUNNER = {
  a: [
    ...RUN_TOP,
    '..owwwwwWo..',
    '.lowwwwwWol.',
    '..owwwwWWo..',
    '...oqqqNo...',
    '..oqNo.oqo..',
    '.oqo....oqo.',
    '.oo......oo.',
  ],
  b: [
    ...RUN_TOP,
    '..owwwwwWo..',
    '..lwwwwwWl..',
    '..owwwwWWo..',
    '...oqqqNo...',
    '...oqooqo...',
    '...oqooqo...',
    '...oo..oo...',
  ],
};
for (const [name, rows] of Object.entries(RUNNER)) checkSprite(`runner.${name}`, rows, 12, 16);

// ------------------------------------------------------------------ hand-drawn 16 x 16 tool icons
// Used where the auto-pixelated brand mark turned to mush at 16 px (pixel-art rule: if it's unclear
// at 1x, redraw it). Multi-colour, palette keys.

export const TOOL_ART = {
  python: [
    '................',
    '.....bbbbb......',
    '....bobbbbb.....',
    '....bbbbbbb.....',
    '.........bb.....',
    '..bbbbbbbbb.yy..',
    '.bbbbbbbbbb.yyy.',
    '.bbb........yyy.',
    '.bbb........yyy.',
    '.bbb.yyyyyyyyyy.',
    '..bb.yyyyyyyyy..',
    '.....yy.........',
    '.....yyyyyyy....',
    '.....yyyyyoy....',
    '......yyyyy.....',
    '................',
  ],
  gsap: [
    '................',
    '................',
    '................',
    '.vv.....vv......',
    '..vv.....vv.....',
    '...vv.....vv....',
    '....vv.....vv...',
    '.....vv.....vv..',
    '......vv.....vv.',
    '.....vv.....vv..',
    '....vv.....vv...',
    '...vv.....vv....',
    '..vv.....vv.....',
    '.vv.....vv......',
    '................',
    '................',
  ],
  threedotjs: [
    '................',
    '.w..............',
    '.ww.............',
    '.w.w............',
    '.w..w...........',
    '.w...w..........',
    '.wwwwww.........',
    '.w.w...ww.......',
    '.w..w..w.w......',
    '.w...w.w..w.....',
    '.w....ww...w....',
    '.wwwwwww....w...',
    '.w.....w...w.w..',
    '.w......w..w..w.',
    '.wwwwwwwwwwwwwww',
    '................',
  ],
  webgl: [
    '................',
    '.......ww.......',
    '.....wwwwww.....',
    '...wwwwwwwwww...',
    '.wwwwwwwwwwwwww.',
    '.rrwwwwwwwwwwRR.',
    '.rrrrwwwwwwRRRR.',
    '.rrrrrrwwRRRRRR.',
    '.rrrrrrrRRRRRRR.',
    '.rrrrrrrRRRRRRR.',
    '.rrrrrrrRRRRRRR.',
    '.rrrrrrrRRRRRRR.',
    '..rrrrrrRRRRRR..',
    '....rrrrRRRR....',
    '......rrRR......',
    '................',
  ],
  ffmpeg: [
    '................',
    '.vv.............',
    '.vvvv...........',
    '...vvvv.........',
    '.....vvvv.......',
    '.vv....vvvv.....',
    '.vvvv....vvvv...',
    '...vvvv....vvvv.',
    '.....vvvv....vv.',
    '.vv....vvvv.....',
    '.vvvv....vvvv...',
    '...vvvv....vvvv.',
    '.....vvvv....vv.',
    '.......vvvv.....',
    '.........vvvv...',
    '...........vv...',
  ],
  sqlite: [
    '................',
    '....cccccccc....',
    '..cccccccccccc..',
    '..bccccccccccb..',
    '..bbbccccccbbb..',
    '..bbbbbbbbbbbb..',
    '..cbbbbbbbbbbc..',
    '..bccbbbbbbccb..',
    '..bbbccccccbbb..',
    '..bbbbbbbbbbbb..',
    '..cbbbbbbbbbbc..',
    '..bccbbbbbbccb..',
    '..BbbccccccbbB..',
    '..BBbbbbbbbbBB..',
    '....BBBBBBBB....',
    '................',
  ],
  pm2: [
    '................',
    '................',
    '.gggggggggggggg.',
    '.grgygvgggggggg.',
    '.gggggggggggggg.',
    '.goooooooooooog.',
    '.govoooooooooog.',
    '.goovooooooooog.',
    '.gooovoooooooog.',
    '.goovooooooooog.',
    '.govoooovvvvoog.',
    '.goooooooooooog.',
    '.goooooooooooog.',
    '.gggggggggggggg.',
    '................',
    '................',
  ],
  githubactions: [
    '................',
    '.....bbbbbb.....',
    '...bbbbbbbbbb...',
    '..bbbbbbbbbbbb..',
    '.bbbbbwbbbbbbbb.',
    '.bbbbbwwbbbbbbb.',
    'bbbbbbwwwbbbbbbb',
    'bbbbbbwwwwbbbbbb',
    'bbbbbbwwwwbbbbbb',
    'bbbbbbwwwbbbbbbb',
    '.bbbbbwwbbbbbbb.',
    '.bbbbbwbbbbbbbb.',
    '..bbbbbbbbbbbb..',
    '...bbbbbbbbbb...',
    '.....bbbbbb.....',
    '................',
  ],
  davinciresolve: [
    '................',
    '................',
    '......aaaa......',
    '.....aaaaaa.....',
    '.....aaaaaa.....',
    '.....aaaaaa.....',
    '......aaaa......',
    '................',
    '..bbbb....vvvv..',
    '.bbbbbb..vvvvvv.',
    '.bbbbbb..vvvvvv.',
    '.bbbbbb..vvvvvv.',
    '..bbbb....vvvv..',
    '................',
    '................',
    '................',
  ],
  aws: [
    '................',
    '................',
    '......wwww......',
    '.....wwwwww.....',
    '...wwwwwwwwww...',
    '..wwwwwwwwwwww..',
    '.wwwwwwwwwwwwww.',
    '.wwwwwwwwwwwwww.',
    '..wwwwwwwwwwww..',
    '................',
    '..a..........a..',
    '...aa......aaa..',
    '.....aaaaaa..a..',
    '................',
    '................',
    '................',
  ],
  higgsfield: [
    '................',
    '................',
    '..ggg...ggg.....',
    '.gGGGg.gGGGg....',
    '.gGgGg.gGgGg....',
    '..ggg...ggg.....',
    '.gggggggggg.....',
    '.gggggggggg..bb.',
    '.ggrgggggggbbbb.',
    '.gggggggggggbbb.',
    '.gggggggggg..bb.',
    '.gggggggggg.....',
    '................',
    '................',
    '................',
    '................',
  ],
};
for (const [name, rows] of Object.entries(TOOL_ART)) checkSprite(`tool.${name}`, rows, 16, 16);

// ------------------------------------------------------------------ UI icons (12 x 12)

export const UI = {
  linkedin: [
    '.bbbbbbbbbb.',
    'bbbbbbbbbbbb',
    'bbwwbbbbbbbb',
    'bbwwbbbbbbbb',
    'bbbbbbbbbbbb',
    'bbwwbwwwwwbb',
    'bbwwbwwbbwwb',
    'bbwwbwwbbwwb',
    'bbwwbwwbbwwb',
    'bbwwbwwbbwwb',
    'bbbbbbbbbbbb',
    '.bbbbbbbbbb.',
  ],
  mail: [
    '............',
    '............',
    'cccccccccccc',
    'cwcccccccwwc',
    'cwwcccccwwwc',
    'cwwwcccwwwwc',
    'cwwwwcwwwwwc',
    'cwwwwwwwwwwc',
    'cwwwwwwwwwwc',
    'cccccccccccc',
    '............',
    '............',
  ],
  shield: [
    '.....vv.....',
    '...vvvvvv...',
    '.vvvvvvvvvv.',
    '.vvvvvvvvvv.',
    '.vvvvvvvvwv.',
    '.vvvvvvvwwv.',
    '.vvwvvvwwvv.',
    '.vvwwvwwvvv.',
    '..vvwwwvvv..',
    '...vvwvvv...',
    '....vvvv....',
    '.....vv.....',
  ],
};
for (const [name, rows] of Object.entries(UI)) checkSprite(`ui.${name}`, rows, 12, 12);

// ------------------------------------------------------------------ scene props

// Phone 16 x 28 frame; the screen (12 x 21 at offset 2,4) is drawn separately so it can animate.
export const PHONE = [
  '..oooooooooooo..',
  '.oggggggggggggo.',
  'oggGGGooooGGGggo',
  'ogGoooooooooooGo',
  ...Array.from({ length: 21 }, () => 'ogooooooooooooGo'),
  'ogGooooooooooGGo',
  '.oGGGGGGGGGGGGo.',
  '..oooooooooooo..',
];
checkSprite('phone', PHONE, 16, 28);

export const PHONE_HOME = [
  '............',
  '.ww.ww.ww.ww',
  '.ww.ww.ww.ww',
  '............',
  '.bb.vv.yy.rr',
  '.bb.vv.yy.rr',
  '............',
  '.cc.pp.aa.ww',
  '.cc.pp.aa.ww',
  '............',
  '.vv.bb.rr.yy',
  '.vv.bb.rr.yy',
  '............',
  '............',
  '............',
  '............',
  '............',
  '............',
  '.ww.ww.ww.ww',
  '.ww.ww.ww.ww',
  '............',
];
checkSprite('phoneHome', PHONE_HOME, 12, 21);

export const LOCK = {
  shackleShut: ['...vvvvvv...', '..vv....vv..', '..v......v..', '..v......v..'],
  shackleOpen: ['.......vvvvv', '......vv...v', '......v....v', '......v.....'],
  body: ['vvvvvvvvvvvv', 'vvvvvvvvvvvv', 'vvvvvoovvvvv', 'vvvvvoovvvvv', 'vvvvvvovvvvv', 'vvvvvvovvvvv', 'VVVVVVVVVVVV'],
};
for (const [name, rows] of Object.entries(LOCK)) checkSprite(`lock.${name}`, rows, 12, name === 'body' ? 7 : 4);

export const CAMERA = [
  '...ooo....ooo.......',
  '..oGGGo..oGGGo......',
  '..oGgGo..oGgGo......',
  '..oGGGo..oGGGo......',
  '...ooo....ooo.......',
  '.oooooooooooo.......',
  '.oggggggggggo...oooo',
  '.oggggggggggo.oobbbo',
  '.ogrgggggggggoobbcbo',
  '.oggggggggggggobbbbo',
  '.oggggggggggo.oobbbo',
  '.oGGGGGGGGGGo...oooo',
  '.oooooooooooo.......',
  '.....o....o.........',
  '....o......o........',
  '...o........o.......',
];
checkSprite('camera', CAMERA, 20, 16);

export const POT = [
  '....................',
  '.......oooooo.......',
  '......oWWWWWWo......',
  '...oooooooooooooo...',
  '..owwwwwwwwwwwwwWo..',
  'ooowwwwwwwwwwwwwWooo',
  'o.owwwwwwwwwwwwWWo.o',
  '..owwwwwwwwwwwwWWo..',
  '..owwwwwwwwwwwWWWo..',
  '..oWwwwwwwwwwwWWWo..',
  '...oWWWWWWWWWWWWo...',
  '....oooooooooooo....',
  '.....aaRaaRaaRa.....',
  '....aRyaaRyaaRya....',
];
checkSprite('pot', POT, 20, 14);

export const STEAM = [
  ['..w.....w.....w.', '...w.....w.....w', '..w.....w.....w.', '.w.....w.....w..'],
  ['...w.....w.....w', '..w.....w.....w.', '.w.....w.....w..', '..w.....w.....w.'],
];
STEAM.forEach((rows, k) => checkSprite(`steam.${k}`, rows, 16, 4));

export const COIN = [
  ['..oooo..', '.oyyyyo.', 'oyywyyYo', 'oyywyyYo', 'oyywyyYo', 'oyywyyYo', '.oYYYYo.', '..oooo..'],
  ['...oo...', '..oyyo..', '..oywo..', '..oywo..', '..oywo..', '..oywo..', '..oYYo..', '...oo...'],
];
COIN.forEach((rows, k) => checkSprite(`coin.${k}`, rows, 8, 8));

export const HEART = ['.oo.oo.', 'orrorro', 'orrrrro', 'orrrrro', '.orrro.', '..oro..', '...o...'];
checkSprite('heart', HEART, 7, 7);
