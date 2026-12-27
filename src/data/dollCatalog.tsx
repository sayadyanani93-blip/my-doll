import React from 'react';

export const PALETTE = {
  pink: '#ef6fae',
  lilac: '#a98be0',
  mint: '#7fcfc0',
  sky: '#86b8ef',
  sun: '#ffcf5c',
  red: '#e4546b',
  white: '#fffafc',
  denim: '#5d7fb8',
  dark: '#514064',
  gold: '#f2b632',
} as const;

// [base, shadow, mid, light]
export const SKINS: readonly [string, string, string, string][] = [
  ['#ffd8bf', '#c98a72', '#f7c5a8', '#ffeadd'],
  ['#f0bd94', '#b57a55', '#e3aa80', '#fbd5b4'],
  ['#c98d63', '#8f5a3a', '#b97c54', '#dfa982'],
  ['#8d5a3c', '#5e3824', '#7d4c31', '#a97452'],
];

// [base, highlight]
export const HAIRS: readonly [string, string][] = [
  ['#7a4a35', '#c9906a'],
  ['#2b1d1a', '#6b4a42'],
  ['#e2b866', '#ffe3a3'],
  ['#a9431f', '#e27a45'],
];

export const EYES: readonly string[] = ['#5b7f8f', '#6b4226', '#4f7d45', '#3a3340'];
export const STYLES: readonly string[] = ['Երկար', 'Կարճ', 'Փնջով', 'Պոչիկ', 'Երկու պոչ', 'Հյուսեր', 'Գանգուր'];
export const LIPS: readonly string[] = ['#e05580', '#d92f45', '#ff8a65', '#a8457f'];
export const SHADOWS: readonly string[] = ['none', '#b48be8', '#5fb4e8', '#ff86b7'];
export const NAILS: readonly string[] = ['none', '#e4355f', '#ff77b9', '#8d5bd6', '#3fc1b0'];
export const SOCKS: readonly string[] = ['none', '#fffafc', '#ff9fce', '#a98be0', '#514064'];

export const BGS: readonly [string, string][] = [
  ['Ստուդիա', ''],
  ['Պալատ', 'linear-gradient(#fff2cb, #f8b7da)'],
  ['Ծովափ', 'linear-gradient(#a4e1ff 62%, #ffe3a8 62%)'],
  ['Այգի', 'linear-gradient(#cfefff 68%, #9fd884 68%)'],
  ['Գիշեր', 'linear-gradient(#261f54, #7e61bc)'],
];

export const HEAD_ACC_INDICES = new Set([1, 7, 14, 15, 16, 17, 18, 22]);

export type WearableCategory = 'dress' | 'top' | 'bottom' | 'shoe' | 'bag' | 'acc' | 'coat';
export type CategoryKey = WearableCategory | 'me';

export interface OutfitState {
  coat: number | null;
  // [skin, hair, eye, hairStyle, lip, background, eyeshadow, nails, socks]
  look: number[];
  dress: number | null;
  top: number | null;
  bottom: number | null;
  shoe: number | null;
  bag: number | null;
  acc: number[];
}

export interface SavedLook {
  id: number;
  name?: string;
  o: OutfitState;
}

export interface CatalogItem {
  n: string;
  v: string;
  el: React.ReactNode;
  back?: boolean;
}

export const START_OUTFIT: OutfitState = {
  coat: null,
  look: [0, 0, 1, 0, 0, 0, 0, 0, 0],
  dress: null,
  top: 0,
  bottom: 0,
  shoe: 0,
  bag: null,
  acc: [],
};

// Shared SVG building helpers (coordinate space: 55..245 x 0..570)
export const SvgP = ({
  d,
  fill,
  stroke = '#4a2a5538',
  strokeWidth = 1,
}: {
  d: string;
  fill: string;
  stroke?: string;
  strokeWidth?: number | string;
}) => (
  <g>
    <path d={d} fill={fill} stroke={stroke} strokeWidth={strokeWidth} strokeLinejoin="round" />
    <path d={d} fill="url(#vol)" pointerEvents="none" />
  </g>
);

export const SvgL = ({
  d,
  c,
  w,
}: {
  d: string;
  c: string;
  w: number;
}) => <path d={d} fill="none" stroke={c} strokeWidth={w} strokeLinecap="round" />;

export const SvgC = ({
  x,
  y,
  r,
  f,
}: {
  x: number;
  y: number;
  r: number;
  f: string;
}) => <circle cx={x} cy={y} r={r} fill={f} />;

export const MirrorBoth = ({ children }: { children: React.ReactNode }) => (
  <g>
    {children}
    <g transform="matrix(-1 0 0 1 300 0)">{children}</g>
  </g>
);

const SHORT_SLEEVE = 'M118 152Q113 169 110 186';
const LONG_SLEEVE = 'M118 152Q102 213 95 284';

function Sleeves({ style, color }: { style: number; color: string }) {
  if (!style) return null;
  const d = style === 1 ? SHORT_SLEEVE : LONG_SLEEVE;
  const w = style === 1 ? 23 : 20;
  return (
    <MirrorBoth>
      <g>
        <SvgL d={d} c={color} w={w} />
        <SvgL d={d} c="#00000018" w={w} />
        <SvgL d={d} c={color} w={w * 0.68} />
        <SvgL d={d} c="#ffffff5a" w={w * 0.22} />
      </g>
    </MirrorBoth>
  );
}

function Deco({ kind, y }: { kind?: 'dot' | 'line' | 'star'; y: number }) {
  if (kind === 'dot') {
    const pts: [number, number][] = [
      [135, y],
      [165, y],
      [150, y + 22],
      [120, y + 42],
      [180, y + 42],
      [150, y + 60],
    ];
    return (
      <g>
        {pts.map(([x, py]) => (
          <SvgC key={`${x}-${py}`} x={x} y={py} r={4} f="#ffffffea" />
        ))}
      </g>
    );
  }
  if (kind === 'line') {
    return (
      <g>
        <SvgL d={`M126 ${y}H174`} c="#ffffffeb" w={5} />
        <SvgL d={`M120 ${y + 24}H180`} c="#ffffffeb" w={5} />
      </g>
    );
  }
  if (kind === 'star') {
    return (
      <g fill={PALETTE.sun} fontSize="20" textAnchor="middle">
        <text x="135" y={y + 8}>★</text>
        <text x="168" y={y + 34}>★</text>
        <text x="142" y={y + 55}>★</text>
      </g>
    );
  }
  return null;
}

function Folds({ a, b, w }: { a: number; b: number; w: number }) {
  return (
    <g fill="none">
      {[-0.6, -0.2, 0.25, 0.65].map((k) => (
        <path
          key={k}
          d={`M${150 + k * 20} ${a}Q${150 + k * w * 0.7} ${(a + b) / 2} ${150 + k * w} ${b}`}
          stroke="#3a174524"
          strokeWidth="3.5"
        />
      ))}
      <path
        d={`M${156 - w} ${b - 6}Q150 ${b + 10} ${144 + w} ${b - 6}`}
        stroke="#ffffffaa"
        strokeWidth="1.2"
        strokeDasharray="3 3"
      />
    </g>
  );
}

const makeDress = (
  n: string,
  c: string,
  len: number,
  w: number,
  s: number,
  k?: 'dot' | 'line' | 'star'
): CatalogItem => ({
  n,
  v: '70 130 160 405',
  el: (
    <g>
      <Sleeves style={s} color={c} />
      <SvgP d="M126 141Q150 160 174 141L184 152L173 246H127L116 152Z" fill={c} />
      <SvgP d={`M127 244H173L${150 + w} ${len}Q150 ${len + 20} ${150 - w} ${len}Z`} fill={c} />
      <Folds a={252} b={len} w={w} />
      <Deco kind={k} y={268} />
      <SvgL d="M128 245H172" c={PALETTE.white} w={7} />
    </g>
  ),
});

const flarePath = (len: number, w: number) =>
  `M127 244H173L${150 + w} ${len}Q150 ${len + 18} ${150 - w} ${len}Z`;

const makeGown = (
  n: string,
  c: string,
  skirt: React.ReactNode,
  s: number,
  extra: React.ReactNode
): CatalogItem => ({
  n,
  v: '62 128 176 425',
  el: (
    <g>
      <Sleeves style={s} color={c} />
      {skirt}
      <SvgP d="M126 141Q150 160 174 141L184 152L173 246H127L116 152Z" fill={c} />
      {extra}
    </g>
  ),
});

const Tiers = ({ colors, len, w }: { colors: [string, string, string]; len: number; w: number }) => (
  <g>
    {[3, 2, 1].map((i) => (
      <SvgP
        key={i}
        d={flarePath(244 + ((len - 244) * i) / 3, 30 + ((w - 30) * i) / 3)}
        fill={colors[i - 1]}
      />
    ))}
  </g>
);

const SPARK_PTS: readonly [number, number][] = [
  [138, 170],
  [160, 188],
  [146, 215],
  [140, 285],
  [170, 320],
  [125, 360],
  [155, 385],
  [182, 425],
  [118, 440],
  [148, 465],
];

const Gems = ({ c, pts = SPARK_PTS }: { c: string; pts?: readonly [number, number][] }) => (
  <g>
    {pts.map(([x, y]) => (
      <SvgC key={`${x}-${y}`} x={x} y={y} r={3} f={c} />
    ))}
  </g>
);

const makeBlouse = (
  n: string,
  c: string,
  s: number,
  k?: 'dot' | 'line' | 'star'
): CatalogItem => ({
  n,
  v: '78 130 144 148',
  el: (
    <g>
      <Sleeves style={s} color={c} />
      <SvgP d="M126 141Q150 160 174 141L184 152L172 220L177 258H123L128 220L116 152Z" fill={c} />
      <Deco kind={k} y={180} />
    </g>
  ),
});

const makeSkirt = (
  n: string,
  c: string,
  len: number,
  w: number,
  k?: 'dot' | 'line' | 'star'
): CatalogItem => ({
  n,
  v: '75 232 150 198',
  el: (
    <g>
      <SvgP d={`M126 244H174L${150 + w} ${len}Q150 ${len + 18} ${150 - w} ${len}Z`} fill={c} />
      <Folds a={252} b={len} w={w} />
      <Deco kind={k} y={272} />
      <SvgL d="M127 246H173" c={PALETTE.dark} w={4} />
    </g>
  ),
});

const makePants = (n: string, c: string, len: number, w: number): CatalogItem => ({
  n,
  v: `75 235 150 ${Math.max(125, len - 225)}`,
  el: (
    <g>
      <SvgP
        d={`M126 244H174L183 288L${176 + w} ${len}H153L150 308L147 ${len}H${124 - w}L117 288Z`}
        fill={c}
      />
      <SvgL d="M127 250H173" c={PALETTE.white} w={3} />
    </g>
  ),
});

const makeShoe = (n: string, c: string, kind: 'flat' | 'strap' | 'sneak' | 'boot'): CatalogItem => ({
  n,
  v: kind === 'boot' ? '100 470 100 95' : '100 508 100 58',
  el: (
    <MirrorBoth>
      <g>
        {kind === 'boot' ? (
          <SvgP d="M122 478H146V544Q146 556 132 556H112Q108 540 124 534Z" fill={c} />
        ) : (
          <SvgP d="M123 532Q134 544 145 532V550Q132 560 112 554Q112 542 123 532Z" fill={c} />
        )}
        {kind === 'strap' && <SvgL d="M123 522H145" c={c} w={5} />}
        {kind === 'sneak' && <SvgL d="M113 553H144" c={PALETTE.white} w={5} />}
        {kind === 'strap' && <SvgC x={134} y={544} r={4} f={PALETTE.white} />}
      </g>
    </MirrorBoth>
  ),
});

const makeBag = (n: string, c: string, d: string, h: string): CatalogItem => ({
  n,
  v: '170 282 80 86',
  el: (
    <g>
      <SvgL d={h} c={c} w={5} />
      <SvgP d={d} fill={c} />
      <SvgC x={212} y={336} r={5} f={PALETTE.gold} />
    </g>
  ),
});

const makeCoat = (n: string, c: string, len: number): CatalogItem => ({
  n,
  v: '78 130 144 270',
  el: (
    <g>
      <Sleeves style={2} color={c} />
      <MirrorBoth>
        <SvgP d={`M140 140L118 150L128 220L120 ${len}H142L143 190Z`} fill={c} />
      </MirrorBoth>
      <SvgC x={143} y={215} r={3} f={PALETTE.gold} />
    </g>
  ),
});

const makeCrown = (
  n: string,
  d: string,
  c: string,
  dots: readonly [number, number, string][]
): CatalogItem => ({
  n,
  v: '110 8 80 52',
  el: (
    <g>
      <SvgP d={d} fill={c} />
      {dots.map(([x, y, col]) => (
        <SvgC key={`${x}-${y}`} x={x} y={y} r={4} f={col} />
      ))}
    </g>
  ),
});

export const ITEMS: Record<WearableCategory, CatalogItem[]> = {
  dress: [
    makeDress('Վարդագույն երազ', PALETTE.pink, 420, 75, 1, 'dot'),
    makeDress('Արքայադուստր', PALETTE.lilac, 510, 95, 1, 'star'),
    makeDress('Ամառային', PALETTE.sun, 380, 58, 0, 'line'),
    makeDress('Անանուխ', PALETTE.mint, 440, 62, 2),
    makeDress('Երեկոյան', PALETTE.red, 500, 55, 0),
    makeDress('Երկնագույն', PALETTE.sky, 400, 70, 2, 'dot'),
    makeGown(
      'Հարսանեկան',
      PALETTE.white,
      <Tiers colors={['#ffffff', '#f6f0ff', '#fffafc']} len={535} w={95} />,
      1,
      <g>
        <SvgL d="M128 245H172" c={PALETTE.gold} w={7} />
        <Gems c="#d9d0f5" />
      </g>
    ),
    makeGown(
      'Պարահանդեսի',
      '#f58cc2',
      <Tiers colors={['#ff9fce', '#f58cc2', '#e974b4']} len={525} w={95} />,
      0,
      <g>
        <SvgL d="M128 245H172" c="#ffffff" w={7} />
        <SvgC x={150} y={247} r={7} f={PALETTE.gold} />
      </g>
    ),
    makeGown(
      'Ծնունդի',
      '#ff9fce',
      <Tiers colors={['#ff9fce', '#ffd66b', '#86d8ef']} len={420} w={85} />,
      1,
      <SvgL d="M128 245H172" c="#a98be0" w={7} />
    ),
    makeGown(
      'Բալետային',
      '#e6d4ff',
      <Tiers colors={['#f1e6ff', '#e6d4ff', '#d5bdf5']} len={345} w={80} />,
      0,
      <SvgL d="M128 245H172" c={PALETTE.pink} w={7} />
    ),
    makeGown(
      'Ջրահարս',
      '#35b8b0',
      <SvgP d="M127 244H173Q198 290 168 440Q176 500 215 535Q150 560 85 535Q124 500 132 440Q102 290 127 244Z" fill="#35b8b0" />,
      0,
      <Gems c="#c8fff6" pts={SPARK_PTS.slice(0, 8)} />
    ),
    makeGown(
      'Ամանորյա',
      PALETTE.red,
      <SvgP d={flarePath(430, 75)} fill={PALETTE.red} />,
      2,
      <g>
        <SvgL d="M128 245H172" c={PALETTE.dark} w={7} />
        <SvgL d="M80 431Q150 450 220 431" c="#ffffff" w={13} />
        <SvgL d="M132 143Q150 158 168 143" c="#ffffff" w={9} />
      </g>
    ),
    makeGown(
      'Ոսկե փայլ',
      '#e9b949',
      <SvgP d={flarePath(510, 72)} fill="#e9b949" />,
      0,
      <Gems c="#fff6c9" />
    ),
    makeGown(
      'Աստղալից գիշեր',
      '#2f3170',
      <SvgP d={flarePath(530, 88)} fill="#2f3170" />,
      2,
      <g>
        <SvgL d="M128 245H172" c="#cfd9ff" w={7} />
        <Gems c={PALETTE.sun} />
      </g>
    ),
  ],
  top: [
    makeBlouse('Սպիտակ շապիկ', PALETTE.white, 1),
    makeBlouse('Գծավոր', PALETTE.sky, 1, 'line'),
    makeBlouse('Աստղիկ', PALETTE.lilac, 2, 'star'),
    makeBlouse('Կետավոր', PALETTE.red, 0, 'dot'),
    makeBlouse('Սվիտեր', PALETTE.mint, 2),
  ],
  bottom: [
    makeSkirt('Վարդագույն փեշ', PALETTE.pink, 360, 58),
    makeSkirt('Կետավոր փեշ', PALETTE.dark, 410, 56, 'dot'),
    makePants('Ջինս', PALETTE.denim, 530, 0),
    makePants('Շորտ', PALETTE.sun, 338, 4),
    makePants('Լայն տաբատ', PALETTE.lilac, 530, 13),
  ],
  shoe: [
    makeShoe('Բալետկա', PALETTE.pink, 'flat'),
    makeShoe('Կոշիկ ժապավենով', PALETTE.red, 'strap'),
    makeShoe('Սպորտային', PALETTE.sky, 'sneak'),
    makeShoe('Երկարաճիտ', PALETTE.dark, 'boot'),
  ],
  bag: [
    makeBag(
      'Սրտիկ',
      PALETTE.red,
      'M212 364Q172 336 193 318Q205 310 212 326Q219 310 231 318Q252 336 212 364Z',
      'M194 322Q206 280 228 320'
    ),
    makeBag('Քառակուսի', PALETTE.lilac, 'M188 320H236V360H188Z', 'M196 320Q208 282 226 320'),
    makeBag(
      'Կլոր',
      PALETTE.sun,
      'M188 338A24 24 0 1 0 236 338A24 24 0 1 0 188 338Z',
      'M196 322Q208 282 228 322'
    ),
  ],
  acc: [
    {
      n: 'Ժապավեն',
      v: '165 25 70 50',
      el: (
        <g>
          <SvgP d="M190 50L170 36V64ZM190 50L212 36V64Z" fill={PALETTE.pink} />
          <SvgC x={190} y={50} r={7} f={PALETTE.red} />
        </g>
      ),
    },
    {
      n: 'Թագ',
      v: '120 8 60 45',
      el: (
        <g>
          <SvgP d="M126 45L122 16L138 30L150 10L162 30L178 16L174 45Q150 36 126 45Z" fill={PALETTE.gold} />
          <SvgC x={150} y={33} r={4} f={PALETTE.red} />
        </g>
      ),
    },
    {
      n: 'Ծաղիկ',
      v: '90 40 45 45',
      el: (
        <g>
          {([[112, 54], [121, 61], [117, 71], [107, 71], [103, 61]] as [number, number][]).map(([x, y]) => (
            <SvgC key={`${x}-${y}`} x={x} y={y} r={7} f={PALETTE.white} />
          ))}
          <SvgC x={112} y={64} r={6} f={PALETTE.sun} />
        </g>
      ),
    },
    {
      n: 'Ակնոց',
      v: '112 65 76 40',
      el: (
        <g fill="#ffffff33" stroke={PALETTE.dark} strokeWidth="3">
          <circle cx="134" cy="85" r="13" />
          <circle cx="166" cy="85" r="13" />
          <path d="M147 83Q150 80 153 83" />
        </g>
      ),
    },
    {
      n: 'Վզնոց',
      v: '125 125 50 50',
      el: (
        <g>
          <SvgL d="M137 138Q150 165 163 138" c={PALETTE.gold} w={3} />
          <SvgC x={150} y={155} r={6} f={PALETTE.sky} />
        </g>
      ),
    },
    {
      n: 'Ականջօղեր',
      v: '95 85 110 35',
      el: (
        <MirrorBoth>
          <g>
            <SvgC x={108} y={97} r={4} f={PALETTE.gold} />
            <SvgC x={108} y={108} r={6} f={PALETTE.pink} />
          </g>
        </MirrorBoth>
      ),
    },
    {
      n: 'Ապարանջան',
      v: '75 260 40 40',
      el: (
        <g>
          <SvgL d="M87 279L105 281" c={PALETTE.gold} w={7} />
          <SvgC x={96} y={281} r={4} f={PALETTE.mint} />
        </g>
      ),
    },
    {
      n: 'Գլխարկ',
      v: '95 5 110 65',
      el: (
        <SvgP
          d="M115 52Q115 15 150 15Q185 15 185 52Q205 56 200 62Q150 48 100 62Q95 56 115 52Z"
          fill={PALETTE.sky}
        />
      ),
    },
    {
      n: 'Թևեր',
      v: '30 100 240 220',
      back: true,
      el: (
        <MirrorBoth>
          <SvgP
            d="M140 165C100 100 40 110 50 180C55 220 100 215 125 205C70 230 70 300 100 300C125 300 140 240 142 200Z"
            fill="#d4f3ffcc"
          />
        </MirrorBoth>
      ),
    },
    {
      n: 'Կախարդական փայտիկ',
      v: '55 240 65 100',
      el: (
        <g>
          <SvgL d="M96 318L76 268" c={PALETTE.lilac} w={4} />
          <text x="74" y="276" fontSize="32" fill={PALETTE.gold} textAnchor="middle">★</text>
        </g>
      ),
    },
    {
      n: 'Շարֆ',
      v: '110 115 80 110',
      el: (
        <g>
          <SvgL d="M135 134Q150 148 165 134" c={PALETTE.red} w={11} />
          <SvgL d="M160 143L166 205" c={PALETTE.red} w={11} />
        </g>
      ),
    },
    {
      n: 'Գոտի',
      v: '115 225 70 45',
      el: (
        <g>
          <SvgL d="M127 246H173" c={PALETTE.dark} w={7} />
          <SvgC x={150} y={246} r={6} f={PALETTE.gold} />
        </g>
      ),
    },
    {
      n: 'Ականջակալ',
      v: '90 20 120 90',
      el: (
        <g>
          <SvgL d="M108 82C102 20 198 20 192 82" c={PALETTE.pink} w={6} />
          <MirrorBoth>
            <SvgL d="M108 76V94" c={PALETTE.lilac} w={13} />
          </MirrorBoth>
        </g>
      ),
    },
    {
      n: 'Ժամացույց',
      v: '185 260 40 40',
      el: (
        <g>
          <SvgL d="M196 281L213 279" c={PALETTE.dark} w={6} />
          <SvgC x={204} y={280} r={6} f={PALETTE.gold} />
        </g>
      ),
    },
    makeCrown('Մարգարտյա թագ', 'M120 47Q150 12 180 47Q150 33 120 47Z', '#e8e8f4', [
      [132, 32, '#ffffff'],
      [150, 26, '#ffffff'],
      [168, 32, '#ffffff'],
    ]),
    makeCrown(
      'Սրտիկ թագ',
      'M122 46L126 28L140 36C132 20 150 14 150 25C150 14 168 20 160 36L174 28L178 46Q150 36 122 46Z',
      PALETTE.pink,
      [[150, 31, '#ffffff']]
    ),
    makeCrown('Ծաղկեպսակ', 'M112 54Q150 22 188 54Q150 36 112 54Z', PALETTE.mint, [
      [116, 50, PALETTE.pink],
      [131, 40, PALETTE.sun],
      [150, 36, '#ffffff'],
      [169, 40, PALETTE.sun],
      [184, 50, PALETTE.pink],
    ]),
    makeCrown(
      'Աստղային թագ',
      'M122 47L120 30L136 36L140 16L150 32L160 16L164 36L180 30L178 47Q150 37 122 47Z',
      '#cfd9ff',
      [
        [140, 17, PALETTE.sun],
        [160, 17, PALETTE.sun],
        [150, 40, PALETTE.sky],
      ]
    ),
    {
      n: 'Բերետ',
      v: '96 4 108 62',
      el: (
        <g>
          <SvgP d="M108 48Q104 16 154 14Q198 14 196 42Q178 52 108 48Z" fill={PALETTE.red} />
          <SvgL d="M154 14L159 8" c={PALETTE.red} w={4} />
          <SvgL d="M112 48Q152 54 192 43" c="#9c2c40" w={3} />
        </g>
      ),
    },
    {
      n: 'Չոկեր',
      v: '125 124 50 32',
      el: (
        <g>
          <SvgL d="M132 136Q150 143 168 136" c="#2e2036" w={6} />
          <SvgC x={150} y={144} r={4.5} f={PALETTE.gold} />
        </g>
      ),
    },
    {
      n: 'Մարգարտյա վզնոց',
      v: '120 124 60 44',
      el: (
        <g>
          {([[130, 138], [136, 146], [143, 151], [150, 153], [157, 151], [164, 146], [170, 138]] as [number, number][]).map(([x, y]) => (
            <SvgC key={`${x}-${y}`} x={x} y={y} r={3.6} f="#fffafd" />
          ))}
        </g>
      ),
    },
    {
      n: 'Հովանոց',
      v: '150 95 110 225',
      el: (
        <g>
          <SvgL d="M202 292L218 152" c={PALETTE.gold} w={4} />
          <SvgP d="M158 158Q218 106 258 158Q234 150 218 158Q192 150 158 158Z" fill="#ffb8da" />
          <SvgL d="M202 292Q196 306 206 306" c={PALETTE.gold} w={4} />
        </g>
      ),
    },
    {
      n: 'Կատվի ականջներ',
      v: '98 6 104 62',
      el: (
        <g>
          <SvgL d="M116 56Q150 20 184 56" c="#3c2b48" w={5} />
          <SvgP d="M118 44L114 14L138 30Z" fill="#3c2b48" />
          <SvgP d="M121 38L119 22L133 32Z" fill={PALETTE.pink} />
          <SvgP d="M182 44L186 14L162 30Z" fill="#3c2b48" />
          <SvgP d="M179 38L181 22L167 32Z" fill={PALETTE.pink} />
        </g>
      ),
    },
    {
      n: 'Սրտիկ ակնոց',
      v: '110 64 80 42',
      el: (
        <g fill="#ff8ec266" stroke={PALETTE.pink} strokeWidth="2.8">
          <path d="M134 95C120 85 120 72 134 79C148 72 148 85 134 95Z" />
          <path d="M166 95C152 85 152 72 166 79C180 72 180 85 166 95Z" />
          <path d="M146 82H154" fill="none" />
        </g>
      ),
    },
    {
      n: 'Մատանի',
      v: '72 288 32 32',
      el: (
        <g>
          <SvgC x={88} y={304} r={5} f={PALETTE.gold} />
          <SvgC x={88} y={300} r={4} f="#dff6ff" />
        </g>
      ),
    },
    {
      n: 'Մեծ ժապավեն',
      v: '105 30 90 60',
      back: true,
      el: (
        <g>
          <SvgP d="M150 54L114 34L118 76ZM150 54L186 34L182 76Z" fill={PALETTE.lilac} />
          <SvgC x={150} y={54} r={8} f={PALETTE.pink} />
        </g>
      ),
    },
    {
      n: 'Փափուկ արջուկ',
      v: '185 268 58 68',
      el: (
        <g>
          <SvgC x={205} y={282} r={5.5} f="#b57d56" />
          <SvgC x={225} y={282} r={5.5} f="#b57d56" />
          <SvgC x={215} y={294} r={12} f="#c99068" />
          <SvgC x={215} y={316} r={14} f="#c99068" />
          <SvgC x={215} y={298} r={4.5} f="#f4dac3" />
          <SvgC x={210} y={291} r={1.8} f="#2a1a16" />
          <SvgC x={220} y={291} r={1.8} f="#2a1a16" />
        </g>
      ),
    },
    {
      n: 'Աստղային մազակալներ',
      v: '105 42 90 36',
      el: (
        <g fill={PALETTE.gold} fontSize="22" textAnchor="middle">
          <text x="122" y="64">★</text>
          <text x="178" y="64">★</text>
        </g>
      ),
    },
  ],
  coat: [
    makeCoat('Ջինսե բաճկոն', PALETTE.denim, 262),
    makeCoat('Վարդագույն ժակետ', PALETTE.pink, 285),
    makeCoat('Երկար վերարկու', PALETTE.lilac, 390),
  ],
};

export const CATS: readonly [CategoryKey, string][] = [
  ['dress', 'Զգեստներ'],
  ['top', 'Վերնազգեստ'],
  ['bottom', 'Փեշ / տաբատ'],
  ['shoe', 'Կոշիկներ'],
  ['bag', 'Պայուսակներ'],
  ['acc', 'Աքսեսուար'],
  ['coat', 'Բաճկոններ'],
  ['me', 'Իմ տիկնիկը'],
];

export const layerId = (k: WearableCategory, i: number | null): string | null =>
  i == null ? null : `${k}-${i + 1}`;

export const ALL_PNG_NAMES: string[] = [
  'body',
  'underwear',
  ...(Object.keys(ITEMS) as WearableCategory[]).flatMap((k) =>
    ITEMS[k].map((_, i) => `${k}-${i + 1}`)
  ),
];

export function isValidSavedList(data: unknown): data is SavedLook[] {
  if (!Array.isArray(data)) return false;
  const lookArrays = [SKINS, HAIRS, EYES, STYLES, LIPS, BGS, SHADOWS, NAILS, SOCKS];
  const wearables: WearableCategory[] = ['dress', 'top', 'bottom', 'shoe', 'bag', 'coat'];
  return data.every((s) => {
    if (!s || typeof s !== 'object' || !('o' in s)) return false;
    const o = (s as SavedLook).o;
    if (!o || !Array.isArray(o.acc)) return false;
    if (!wearables.every((k) => o[k] == null || Boolean(ITEMS[k][o[k] as number]))) return false;
    if (!o.acc.every((i) => Boolean(ITEMS.acc[i]))) return false;
    if (o.look && !lookArrays.every((arr, idx) => Boolean(arr[o.look[idx] || 0]))) return false;
    return true;
  });
}

export interface FashionChallenge {
  id: string;
  title: string;
  goal: string;
  check: (o: OutfitState) => { score: number; hint: string };
}

export const FASHION_CHALLENGES: FashionChallenge[] = [
  {
    id: 'ball',
    title: 'Արքայադստեր պարահանդես',
    goal: 'Ընտրիր երեկոյան կամ պարահանդեսային զգեստ, թագ և «Պալատ» ֆոն։',
    check: (o) => {
      const hasGown = o.dress != null && [1, 4, 6, 7, 12, 13].includes(o.dress);
      const hasCrown = o.acc.some((i) => [1, 14, 15, 17].includes(i));
      const hasPalace = (o.look[5] || 0) === 1;
      const score = (hasGown ? 1 : 0) + (hasCrown ? 1 : 0) + (hasPalace ? 1 : 0);
      const hint = !hasGown
        ? 'Փորձիր պարահանդեսային կամ արքայադստեր զգեստ։'
        : !hasCrown
          ? 'Ավելացրու գեղեցիկ թագ։'
          : !hasPalace
            ? '«Իմ տիկնիկը» բաժնում ընտրիր «Պալատ» ֆոնը։'
            : 'Կախարդական արքայադուստր է։';
      return { score, hint };
    },
  },
  {
    id: 'beach',
    title: 'Ամառային ծովափ',
    goal: 'Ընտրիր թեթև զգեստ կամ շորտ, ակնոց և «Ծովափ» ֆոն։',
    check: (o) => {
      const hasSummer = o.dress === 2 || o.dress === 3 || (o.dress == null && o.bottom === 3);
      const hasAcc = o.acc.includes(3) || o.acc.includes(7) || o.acc.includes(2);
      const hasBeach = (o.look[5] || 0) === 2;
      const score = (hasSummer ? 1 : 0) + (hasAcc ? 1 : 0) + (hasBeach ? 1 : 0);
      const hint = !hasSummer
        ? 'Ընտրիր «Ամառային» զգեստ կամ շորտ։'
        : !hasAcc
          ? 'Ավելացրու ակնոց, գլխարկ կամ ծաղիկ։'
          : !hasBeach
            ? '«Իմ տիկնիկը» բաժնում ընտրիր «Ծովափ» ֆոնը։'
            : 'Պատրաստ է ծովափնյա արձակուրդին։';
      return { score, hint };
    },
  },
  {
    id: 'fairy',
    title: 'Անտառային փերի',
    goal: 'Հագցրու թևեր, կախարդական փայտիկ և ծաղկեպսակ։',
    check: (o) => {
      const hasWings = o.acc.includes(8);
      const hasWand = o.acc.includes(9);
      const hasFlower = o.acc.includes(16) || o.acc.includes(2);
      const score = (hasWings ? 1 : 0) + (hasWand ? 1 : 0) + (hasFlower ? 1 : 0);
      const hint = !hasWings
        ? 'Աքսեսուարներից ընտրիր թևերը։'
        : !hasWand
          ? 'Մի մոռացիր կախարդական փայտիկը։'
          : !hasFlower
            ? 'Ավելացրու ծաղկեպսակ կամ ծաղիկ։'
            : 'Իսկական փերի է ստացվել։';
      return { score, hint };
    },
  },
  {
    id: 'night',
    title: 'Աստղային գիշեր',
    goal: 'Ընտրիր «Աստղալից գիշեր» զգեստ, աստղային թագ և «Գիշեր» ֆոն։',
    check: (o) => {
      const hasNightDress = o.dress === 13 || o.dress === 12 || o.dress === 4;
      const hasStar = o.acc.includes(17) || o.acc.includes(9);
      const hasNightBg = (o.look[5] || 0) === 4;
      const score = (hasNightDress ? 1 : 0) + (hasStar ? 1 : 0) + (hasNightBg ? 1 : 0);
      const hint = !hasNightDress
        ? 'Ընտրիր «Աստղալից գիշեր» կամ երեկոյան զգեստ։'
        : !hasStar
          ? 'Ավելացրու աստղային թագ կամ փայտիկ։'
          : !hasNightBg
            ? '«Իմ տիկնիկը» բաժնում ընտրիր «Գիշեր» ֆոնը։'
            : 'Փայլում է աստղերի պես։';
      return { score, hint };
    },
  },
];
