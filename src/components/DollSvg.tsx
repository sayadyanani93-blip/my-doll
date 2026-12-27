import React from 'react';
import {
  BGS,
  EYES,
  HAIRS,
  ITEMS,
  LIPS,
  MirrorBoth,
  NAILS,
  OutfitState,
  PALETTE,
  SHADOWS,
  SKINS,
  SOCKS,
  START_OUTFIT,
  SvgC,
  SvgL,
  SvgP,
  layerId,
} from '../data/dollCatalog';

export function DollDefs() {
  return (
    <svg width="0" height="0" className="absolute pointer-events-none" aria-hidden="true">
      <defs id="doll-shared-defs">
        <linearGradient id="vol" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#3b0a35" stopOpacity=".36" />
          <stop offset=".28" stopColor="#3b0a35" stopOpacity="0" />
          <stop offset=".42" stopColor="#ffffff" stopOpacity=".30" />
          <stop offset=".62" stopColor="#ffffff" stopOpacity="0" />
          <stop offset="1" stopColor="#3b0a35" stopOpacity=".40" />
        </linearGradient>
        {SKINS.map((c, i) => (
          <radialGradient key={i} id={`face${i}`} cx=".44" cy=".38" r=".68">
            <stop offset="0" stopColor={c[3]} />
            <stop offset=".62" stopColor={c[0]} />
            <stop offset="1" stopColor={c[1]} />
          </radialGradient>
        ))}
        <linearGradient id="bg-palace" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#fff4d4" />
          <stop offset="65%" stopColor="#f9d0e6" />
          <stop offset="100%" stopColor="#f3a8cf" />
        </linearGradient>
        <linearGradient id="bg-beach" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#8ed8ff" />
          <stop offset="56%" stopColor="#cbeeff" />
          <stop offset="56%" stopColor="#5cc5dd" />
          <stop offset="66%" stopColor="#86dce8" />
          <stop offset="66%" stopColor="#ffe5ae" />
          <stop offset="100%" stopColor="#f7cc84" />
        </linearGradient>
        <linearGradient id="bg-garden" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#c6ecff" />
          <stop offset="64%" stopColor="#eefaff" />
          <stop offset="64%" stopColor="#a7dc88" />
          <stop offset="100%" stopColor="#77be66" />
        </linearGradient>
        <linearGradient id="bg-night" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#201a4a" />
          <stop offset="58%" stopColor="#463580" />
          <stop offset="100%" stopColor="#8e6ec7" />
        </linearGradient>
      </defs>
    </svg>
  );
}

function SceneBackground({ bgIndex }: { bgIndex: number }) {
  if (bgIndex === 1) {
    // Palace
    return (
      <g pointerEvents="none">
        <rect x="0" y="0" width="300" height="570" fill="url(#bg-palace)" />
        <path d="M55 570V190Q150 45 245 190V570Z" fill="#ffffff40" />
        <path d="M88 570V235Q150 130 212 235V570Z" fill="#ffffff35" />
        <path d="M128 0V45M128 45L110 66M128 45L146 66" stroke="#e9b949" strokeWidth="1.5" opacity=".55" />
        <path d="M172 0V34M172 34L158 50M172 34L186 50" stroke="#e9b949" strokeWidth="1.5" opacity=".4" />
        <circle cx="90" cy="145" r="3" fill="#fff6c9" opacity=".9" />
        <circle cx="212" cy="130" r="3.5" fill="#fff6c9" opacity=".9" />
        <circle cx="204" cy="285" r="2.5" fill="#fff6c9" opacity=".8" />
        <rect x="55" y="510" width="190" height="60" fill="#e692bf" opacity=".32" />
      </g>
    );
  }
  if (bgIndex === 2) {
    // Beach
    return (
      <g pointerEvents="none">
        <rect x="0" y="0" width="300" height="570" fill="url(#bg-beach)" />
        <circle cx="208" cy="95" r="30" fill="#fff2a6" opacity=".9" />
        <path d="M55 376Q100 366 145 376T245 374V386H55Z" fill="#ffffff80" />
        <path d="M55 312Q90 305 120 314T195 312T245 310" fill="none" stroke="#ffffff66" strokeWidth="3" />
        <path d="M72 135Q90 120 112 132Q125 125 138 135Z" fill="#ffffffa8" />
        <circle cx="88" cy="542" r="5" fill="#ff9fce" opacity=".6" />
        <circle cx="214" cy="534" r="4" fill="#fff6df" opacity=".8" />
      </g>
    );
  }
  if (bgIndex === 3) {
    // Garden
    return (
      <g pointerEvents="none">
        <rect x="0" y="0" width="300" height="570" fill="url(#bg-garden)" />
        <ellipse cx="95" cy="400" rx="90" ry="44" fill="#90d274" />
        <ellipse cx="210" cy="410" rx="95" ry="46" fill="#82c967" />
        <circle cx="82" cy="110" r="18" fill="#ffffffb0" />
        <circle cx="102" cy="108" r="14" fill="#ffffffb0" />
        <circle cx="205" cy="86" r="15" fill="#ffffffa8" />
        <circle cx="222" cy="84" r="12" fill="#ffffffa8" />
        {[
          [78, 492, '#ff9fce'],
          [94, 520, '#fff4b8'],
          [214, 488, '#ffd4e6'],
          [224, 528, '#ffcf5c'],
          [110, 448, '#ffffff'],
        ].map(([x, y, col], i) => (
          <g key={i}>
            <circle cx={x as number} cy={y as number} r="5.5" fill={col as string} />
            <circle cx={x as number} cy={y as number} r="2" fill="#fff7b2" />
          </g>
        ))}
      </g>
    );
  }
  if (bgIndex === 4) {
    // Night
    return (
      <g pointerEvents="none">
        <rect x="0" y="0" width="300" height="570" fill="url(#bg-night)" />
        <path d="M204 62A24 24 0 1 0 226 98A20 20 0 1 1 204 62Z" fill="#fff4bd" />
        {[
          [82, 74, 2.2],
          [118, 52, 1.5],
          [165, 38, 1.8],
          [72, 148, 1.4],
          [228, 146, 2],
          [215, 224, 1.5],
          [88, 250, 1.6],
          [104, 310, 1.3],
          [222, 342, 1.7],
        ].map(([x, y, r], i) => (
          <circle key={i} cx={x} cy={y} r={r} fill="#fff7cc" opacity={0.75 + (i % 3) * 0.08} />
        ))}
        <ellipse cx="150" cy="575" rx="140" ry="60" fill="#2e2260" opacity=".48" />
      </g>
    );
  }
  return null;
}

export interface DollSvgProps {
  o: OutfitState;
  png: Record<string, string>;
  label?: string;
  className?: string;
  svgRef?: React.Ref<SVGSVGElement>;
}

export function DollSvg({ o, png, label, className = 'w-full h-full block', svgRef }: DollSvgProps) {
  if (png.body) {
    const ids = [
      'body',
      'underwear',
      ...(o.dress == null
        ? [layerId('bottom', o.bottom), layerId('top', o.top)]
        : [layerId('dress', o.dress)]),
      layerId('coat', o.coat),
      layerId('shoe', o.shoe),
      layerId('bag', o.bag),
      ...o.acc.map((i) => layerId('acc', i)),
    ];
    return (
      <svg
        ref={svgRef}
        className={className}
        viewBox="0 0 1200 2000"
        role="img"
        aria-label={label || 'Տիկնիկ'}
      >
        {ids.map((k) =>
          k && png[k] ? <image key={k} href={png[k]} width="1200" height="2000" /> : null
        )}
      </svg>
    );
  }

  const getEl = (k: 'dress' | 'top' | 'bottom' | 'shoe' | 'bag' | 'coat', i: number | null) =>
    i == null ? null : ITEMS[k][i]?.el ?? null;

  const look = o.look || START_OUTFIT.look;
  const sk = look[0] || 0;
  const hr = look[1] || 0;
  const ey = look[2] || 0;
  const st = look[3] || 0;
  const lp = look[4] || 0;
  const bg = look[5] || 0;
  const ew = look[6] || 0;
  const nl = look[7] || 0;
  const sc = look[8] || 0;

  const [skin, sh, mid, lt] = SKINS[sk] || SKINS[0];
  const [hair, hl] = HAIRS[hr] || HAIRS[0];

  const limb = (d: string, w: number) => (
    <g>
      <SvgL d={d} c={sh} w={w} />
      <SvgL d={d} c={mid} w={w * 0.75} />
      <SvgL d={d} c={skin} w={w * 0.5} />
      <SvgL d={d} c={lt} w={w * 0.18} />
    </g>
  );

  return (
    <svg
      ref={svgRef}
      className={className}
      style={bg && BGS[bg][1] ? { background: BGS[bg][1] } : undefined}
      viewBox="55 0 190 570"
      role="img"
      aria-label={label || 'Տիկնիկ'}
    >
      <SceneBackground bgIndex={bg} />

      {/* Back accessories (e.g. fairy wings) */}
      {ITEMS.acc.map((a, i) =>
        a.back && o.acc.includes(i) ? <g key={`back-${i}`}>{a.el}</g> : null
      )}

      {/* Ground shadow */}
      <ellipse cx="150" cy="556" rx="74" ry="9" fill="#4a2a5524" />

      {/* Back Hair */}
      <SvgP
        d={
          st === 0 || st === 6
            ? 'M150 30C90 30 100 100 96 150Q80 205 112 232Q120 190 135 170H165Q180 190 188 232Q220 205 204 150C200 100 210 30 150 30Z'
            : 'M150 30C95 30 100 80 100 128Q112 142 130 125H170Q188 142 200 128C200 80 205 30 150 30Z'
        }
        fill={hair}
      />

      {/* Hairstyles */}
      {(st === 3 || st === 4) && (
        <g>
          <SvgP d="M185 70C235 80 220 140 232 195C200 180 200 120 180 100Z" fill={hair} />
          <SvgC x={188} y={80} r={7} f={PALETTE.pink} />
        </g>
      )}
      {st === 4 && (
        <g>
          <SvgP d="M115 70C65 80 80 140 68 195C100 180 100 120 120 100Z" fill={hair} />
          <SvgC x={112} y={80} r={7} f={PALETTE.pink} />
        </g>
      )}
      {st === 5 && (
        <MirrorBoth>
          <g>
            {[112, 128, 144, 160, 176, 192].map((y, i) => (
              <ellipse
                key={y}
                cx={106 + (i % 2) * 4}
                cy={y}
                rx="11"
                ry="12"
                fill={hair}
                stroke={hl}
              />
            ))}
            <SvgC x={108} y={207} r={6} f={PALETTE.pink} />
          </g>
        </MirrorBoth>
      )}
      {st === 6 && (
        <MirrorBoth>
          <g>
            {[
              [105, 95],
              [98, 118],
              [106, 140],
              [97, 162],
              [105, 184],
              [100, 206],
              [115, 222],
            ].map(([x, y]) => (
              <circle key={y} cx={x} cy={y} r="14" fill={hair} stroke={hl} />
            ))}
          </g>
        </MirrorBoth>
      )}
      {st === 2 && (
        <g>
          <SvgC x={150} y={27} r={19} f={hair} />
          <SvgL d="M137 22Q150 12 163 22" c={hl} w={2} />
        </g>
      )}

      {/* Legs */}
      <MirrorBoth>
        <SvgP d="M121 280H148L143 400Q149 455 139 546H130Q119 455 126 400Z" fill={skin} stroke="none" />
      </MirrorBoth>

      {/* Bare feet & painted toenails */}
      {o.shoe == null && (
        <MirrorBoth>
          <g>
            <SvgP
              d="M130 540Q129 548 121 553Q116 560 124 561L140 559Q144 550 139 540Z"
              fill={skin}
              stroke={sh}
            />
            {([
              [121, 559, 3],
              [126, 560, 2.6],
              [130.5, 560, 2.4],
              [134.5, 559.5, 2.2],
              [138, 558.5, 2],
            ] as [number, number, number][]).map(([x, y, r]) => (
              <circle key={x} cx={x} cy={y} r={r} fill={skin} stroke={sh} strokeWidth=".7" />
            ))}
            {nl > 0 &&
              ([
                [121, 561],
                [126, 561.5],
                [130.5, 561],
                [134.5, 560.5],
                [138, 559],
              ] as [number, number][]).map(([x, y]) => (
                <SvgC key={x} x={x} y={y} r={1.3} f={NAILS[nl]} />
              ))}
          </g>
        </MirrorBoth>
      )}

      {/* Torso & Neck */}
      <SvgP
        d="M140 112H160V138L182 146L173 245Q184 268 181 295H119Q116 268 127 245L118 146L140 138Z"
        fill={skin}
        stroke="none"
      />
      {/* Delicate neck shadow */}
      <path d="M140 121Q150 131 160 121L160 128Q150 137 140 128Z" fill={sh} opacity=".28" />

      {/* Arms, Hands, Nails */}
      <MirrorBoth>
        <g>
          {limb('M118 153Q100 220 94 298', 15)}
          <SvgP
            d="M89 292Q85 303 88 312Q95 316 101 311Q103 301 99 292Z"
            fill={skin}
            stroke={sh}
          />
          {([
            ['M90 310L88 322', 3.4],
            ['M93.5 311L93 327', 3.5],
            ['M97 311L98 326', 3.5],
            ['M100 309L102.5 320', 3],
          ] as [string, number][]).map(([d, w]) => (
            <g key={d}>
              <SvgL d={d} c={sh} w={w + 0.8} />
              <SvgL d={d} c={skin} w={w} />
            </g>
          ))}
          <SvgL d="M99 297Q106 303 106 312" c={sh} w={5} />
          <SvgL d="M99 297Q106 303 106 312" c={skin} w={4} />
          {nl > 0 &&
            ([
              [88, 322],
              [93, 327],
              [98, 326],
              [102.5, 320],
              [106, 312],
            ] as [number, number][]).map(([x, y]) => (
              <SvgC key={`${x}-${y}`} x={x} y={y} r={1.9} f={NAILS[nl]} />
            ))}
        </g>
      </MirrorBoth>

      {/* Base bodysuit */}
      <SvgP
        d="M127 180Q150 192 173 180L173 245L181 295L155 300H145L119 295L127 245Z"
        fill="#e6d6f9"
      />

      {/* Socks */}
      {sc > 0 && (
        <MirrorBoth>
          <g>
            <SvgP d="M123 478H144L140 546H129Z" fill={SOCKS[sc]} />
            <SvgL d="M124 483H143" c="#ffffffbb" w={3} />
          </g>
        </MirrorBoth>
      )}

      {/* Clothes */}
      {o.dress == null ? (
        <g>
          {getEl('bottom', o.bottom)}
          {getEl('top', o.top)}
        </g>
      ) : (
        getEl('dress', o.dress)
      )}
      {getEl('coat', o.coat)}
      {getEl('shoe', o.shoe)}

      {/* Ears */}
      <MirrorBoth>
        <ellipse cx="109" cy="86" rx="5" ry="7" fill={skin} stroke={sh} strokeWidth=".8" />
      </MirrorBoth>

      {/* Head with dimensional radial gradient */}
      <ellipse cx="150" cy="80" rx="42" ry="46" fill={`url(#face${sk})`} stroke={sh} strokeWidth=".55" />

      {/* Eyes, Eyeshadow, Brows, Blush */}
      <MirrorBoth>
        <g>
          <SvgL d="M124 69Q133 63.5 142 69" c={hair} w={2.5} />
          {ew > 0 && (
            <ellipse cx="134" cy="77.5" rx="10.5" ry="5.5" fill={SHADOWS[ew]} opacity=".72" />
          )}
          <ellipse cx="134" cy="84" rx="7.2" ry="9.2" fill="#ffffff" />
          <SvgC x={134} y={85} r={6.1} f={EYES[ey]} />
          <SvgC x={134} y={85} r={3.1} f="#221030" />
          <SvgC x={136.3} y={82} r={2.2} f="#ffffff" />
          <SvgC x={131.6} y={87.5} r={1} f="#ffffffcc" />
          <SvgL d="M126 78Q134 70.5 142 78M127 78.5L121.5 74.5M129 76L125 71.5" c="#3a2030" w={2.2} />
          <ellipse cx="124" cy="100.5" rx="7.5" ry="4" fill="#ff84a660" />
        </g>
      </MirrorBoth>

      {/* Nose */}
      <SvgL d="M149 94Q147 100 152 101" c={sh} w={2} />

      {/* Lips with subtle gloss highlight */}
      <SvgP d="M139 108Q150 121 161 108Q150 112.5 139 108Z" fill={LIPS[lp]} />
      <path d="M144 114.5Q150 117 156 114.5" fill="none" stroke="#ffffffaa" strokeWidth="1.2" strokeLinecap="round" />

      {/* Front Bangs & Hair Shine */}
      <SvgP d="M108 90C95 45 125 29 150 30C180 29 207 48 192 92Q188 62 168 50Q150 74 108 70Z" fill={hair} />
      <MirrorBoth>
        <g opacity=".6">
          <SvgL d="M146 36Q108 45 109 85" c={hl} w={2} />
          <SvgL d="M140 40Q118 55 112 80" c={hl} w={1.5} />
          {(st === 0 || st === 6) && (
            <>
              <SvgL d="M106 110Q98 160 110 215" c={hl} w={2.5} />
              <SvgL d="M112 125Q106 170 120 195" c={hl} w={1.5} />
            </>
          )}
        </g>
      </MirrorBoth>

      {/* Front Accessories */}
      {ITEMS.acc.map((a, i) =>
        !a.back && o.acc.includes(i) ? <g key={`front-${i}`}>{a.el}</g> : null
      )}

      {/* Bag */}
      {getEl('bag', o.bag)}
    </svg>
  );
}
