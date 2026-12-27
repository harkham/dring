'use client';

import { type ReactNode, useEffect, useRef } from 'react';
import type { Face as Name } from '@/lib/types';

/** "waiting": waits for Codex. "listening": nods while the person speaks. */
export type Mode = 'idle' | 'speaking' | 'listening' | 'waiting';

type Look = {
  skin: string;
  shade: string;
  brow: string;
  back?: ReactNode;
  top: ReactNode;
  front: ReactNode;
};
const INK = '#1b1638';
const shoulders = 'M40 404c2-74 66-104 160-104s158 30 160 104Z';

const looks: Record<Name, Look> = {
  alex: {
    skin: '#f7c9a6',
    shade: '#e39f78',
    brow: '#b84c1d',
    top: (
      <>
        <path d={shoulders} fill="#ff6b57" />
        <path d="M146 306c8 40 100 40 108 0l-18-10h-72Z" fill="#e14f3d" />
        <path d="M178 336v40m44-40v40" stroke="#fff" strokeWidth="6" strokeLinecap="round" />
      </>
    ),
    front: (
      <>
        <path
          d="M104 168C84 92 124 40 190 50c50-22 112 14 110 76 0 18-2 30-6 42-14-12-22-28-26-46-18 14-38 18-60 14 8-6 10-12 10-20-22 22-52 30-82 24-14 8-24 16-32 28Z"
          fill="#e0662b"
        />
        <g fill="#d98a5f">
          <circle cx="146" cy="212" r="3.5" />
          <circle cx="158" cy="219" r="3.5" />
          <circle cx="135" cy="220" r="3.5" />
          <circle cx="254" cy="212" r="3.5" />
          <circle cx="242" cy="219" r="3.5" />
          <circle cx="265" cy="220" r="3.5" />
        </g>
      </>
    ),
  },
  maya: {
    skin: '#96593a',
    shade: '#7a4328',
    brow: '#2b1a22',
    back: (
      <g fill="#2f1c26">
        <circle cx="200" cy="96" r="84" />
        <circle cx="118" cy="122" r="62" />
        <circle cx="282" cy="122" r="62" />
        <circle cx="94" cy="186" r="50" />
        <circle cx="306" cy="186" r="50" />
      </g>
    ),
    top: (
      <>
        <path d={shoulders} fill="#6b4be0" />
        <path d="M158 268h84v44c-14 16-70 16-84 0Z" fill="#5a3bc9" />
      </>
    ),
    front: (
      <>
        <path
          d="M106 166c2-54 40-88 94-88s92 34 94 88c-20-34-54-48-94-48s-74 14-94 48Z"
          fill="#2f1c26"
        />
        <g fill="#fff">
          <circle cx="102" cy="232" r="12" />
          <circle cx="298" cy="232" r="12" />
        </g>
      </>
    ),
  },
  sam: {
    skin: '#f4cfa6',
    shade: '#dda978',
    brow: '#1f1b28',
    top: (
      <>
        <path d={shoulders} fill="#fff" />
        <path d="M54 356h292m-306 30h320" stroke="#ff6b57" strokeWidth="13" />
        <path d="M156 300c10 30 78 30 88 0Z" fill="#f4cfa6" />
      </>
    ),
    front: (
      <>
        <path
          d="M104 176C90 96 128 48 202 48s112 48 94 128l-18-46c-38 6-84 0-112-20-12 14-28 24-44 28Z"
          fill="#241f30"
        />
        <g fill="none" stroke={INK} strokeWidth="7">
          <circle cx="164" cy="184" r="31" />
          <circle cx="236" cy="184" r="31" />
          <path d="M195 180q5-5 10 0" />
        </g>
      </>
    ),
  },
  rachel: {
    skin: '#fbd7bd',
    shade: '#eeaf8f',
    brow: '#bb8420',
    back: (
      <path d="M84 262C66 130 108 42 200 42s134 88 116 220c-34 18-198 18-232 0Z" fill="#f5c443" />
    ),
    top: (
      <>
        <path d={shoulders} fill="#2c2768" />
        <path d="m156 300 44 60 44-60Z" fill="#fff" />
        <path d="m154 298-20 10 52 96h28l52-96-20-10-46 66Z" fill="#3b358a" />
      </>
    ),
    front: (
      <path
        d="M102 184c-4-72 36-114 98-114s102 42 98 114c-46-8-88-34-108-72-14 40-46 64-88 72Z"
        fill="#ffd35c"
      />
    ),
  },
  olivia: {
    skin: '#ecb78e',
    shade: '#d5936a',
    brow: '#4c211d',
    back: (
      <path
        d="M74 344C52 150 96 44 200 44s148 106 126 300c-24 16-60 10-72-6H146c-12 16-48 22-72 6Z"
        fill="#6b2f28"
      />
    ),
    top: (
      <>
        <path d={shoulders} fill="#ffcd3c" />
        <path d="M154 302c10 34 82 34 92 0Z" fill="#ecb78e" />
      </>
    ),
    front: (
      <>
        <path
          d="M102 188C92 108 132 62 200 62s108 46 98 126c-8-24-16-36-28-42-46 12-94 12-140 0-12 6-20 18-28 42Z"
          fill="#7d3a31"
        />
        <path d="M118 116c18-34 48-48 82-48s64 14 82 48c-50-14-114-14-164 0Z" fill="#ff6b57" />
      </>
    ),
  },
  ben: {
    skin: '#e2aa80',
    shade: '#c78558',
    brow: '#5b321f',
    top: (
      <>
        <path d={shoulders} fill="#2f8f6b" />
        <path
          d="M100 318v86m64-100v100m72-100v100m64-86v86M44 366h312"
          stroke="#247355"
          strokeWidth="12"
        />
        <path d="m156 298 44 44 44-44Z" fill="#fff" />
      </>
    ),
    front: (
      <>
        <path
          d="M104 192c0 80 42 112 96 112s96-32 96-112c-10 18-22 26-40 28-22-18-90-18-112 0-18-2-30-10-40-28Z"
          fill="#6d3d26"
        />
        <path d="M98 150C92 76 136 30 200 30s108 46 102 120Z" fill="#3b4fd0" />
        <circle cx="200" cy="26" r="21" fill="#fff" />
        <rect x="86" y="122" width="228" height="42" rx="21" fill="#5468ee" />
      </>
    ),
  },
  tom: {
    skin: '#fbd0b2',
    shade: '#eaa684',
    brow: '#7e4c1f',
    top: (
      <>
        <path d={shoulders} fill="#fff" />
        <path d="M128 312 118 404h164l-10-92-26 26h-92Z" fill="#1f1a3d" />
        <path d="m200 316-34-18v38Zm0 0 34-18v38Z" fill="#e5364b" />
        <circle cx="200" cy="317" r="9" fill="#b81f35" />
      </>
    ),
    front: (
      <>
        <path
          d="M104 178C82 104 110 40 178 50c44-34 118-10 116 48 8 26 6 52 0 80-14-20-22-40-24-62-46 14-96 8-126-12-20 18-32 40-40 74Z"
          fill="#a0632c"
        />
        <path
          d="M152 226c14-20 36-18 48-6 12-12 34-14 48 6-16 8-36 8-48-2-12 10-32 10-48 2Z"
          fill="#8a5222"
        />
      </>
    ),
  },
  priya: {
    skin: '#c5875c',
    shade: '#a66a42',
    brow: '#201722',
    back: (
      <g fill="#241a28">
        <circle cx="200" cy="38" r="38" />
        <path d="M96 214C76 116 122 48 200 48s124 68 104 166Z" />
      </g>
    ),
    top: (
      <>
        <path d={shoulders} fill="#2b3bb0" />
        <path d="M148 294c20 30 84 30 104 0l14 22c-34 34-98 34-132 0Z" fill="#ff6b57" />
        <path d="m222 332 44 52-34 8-26-54Z" fill="#ff8674" />
      </>
    ),
    front: (
      <>
        <path
          d="M102 186c-8-74 32-118 98-118s106 44 98 118c-36-14-78-46-98-92-20 46-62 78-98 92Z"
          fill="#33253a"
        />
        <circle cx="200" cy="140" r="5.5" fill="#e5364b" />
      </>
    ),
  },
  daniel: {
    skin: '#6f452e',
    shade: '#56321f',
    brow: '#2a1812',
    top: (
      <>
        <path d={shoulders} fill="#ffcd3c" />
        <path d="M156 298c8 34 80 34 88 0l-16-8h-56Z" fill="#e8ad10" />
      </>
    ),
    front: (
      <>
        <path
          d="M106 150c2-50 40-78 94-78s92 28 94 78c-10-24-20-34-34-38-40-8-80-8-120 0-14 4-24 14-34 38Z"
          fill="#2a1a18"
        />
        <path
          d="M96 180C90 20 310 20 304 180"
          fill="none"
          stroke={INK}
          strokeWidth="13"
          strokeLinecap="round"
        />
        <g fill={INK}>
          <rect x="82" y="160" width="30" height="58" rx="15" />
          <rect x="288" y="160" width="30" height="58" rx="15" />
        </g>
        <path
          d="M98 212c2 42 24 58 58 60"
          fill="none"
          stroke={INK}
          strokeWidth="7"
          strokeLinecap="round"
        />
        <circle cx="160" cy="272" r="9" fill="#ff6b57" />
      </>
    ),
  },
  robin: {
    skin: '#fbd0b2',
    shade: '#eaa684',
    brow: '#13877f',
    back: (
      <path
        d="M90 246c-14-90 12-140 110-140s124 50 110 140c-14 16-34 12-40-6H130c-6 18-26 22-40 6Z"
        fill="#19a89d"
      />
    ),
    top: (
      <>
        <path d={shoulders} fill="#7a4be0" />
        <path d="m200 344 10 20 22 3-16 16 4 21h-40l4-21-16-16 22-3Z" fill="#ffcd3c" />
        <path d="M158 300c8 24 76 24 84 0Z" fill="#fbd0b2" />
      </>
    ),
    front: (
      <>
        <path
          d="M106 170c0-40 20-60 94-60s94 20 94 60c-20-18-36-26-52-28-18 10-40 14-62 10-26 0-52 4-74 18Z"
          fill="#22c0b3"
        />
        <path d="M126 122 144 34c26-20 86-20 112 0l18 88Z" fill="#7a4be0" />
        <path d="m130 100-5 24h150l-5-24Z" fill="#ffcd3c" />
        <ellipse cx="200" cy="124" rx="132" ry="17" fill="#6538cc" />
      </>
    ),
  },
};

function mouthPath(mood: number, open: number, low: number) {
  const w = 30 - open * 5;
  const y = 236 + low;
  const curve = mood * 15;
  return `M${200 - w} ${y - curve * 0.35}Q200 ${y + curve - open * 5} ${200 + w} ${y - curve * 0.35}Q200 ${y + 4 + curve + open * 42} ${200 - w} ${y - curve * 0.35}Z`;
}

type Props = {
  name: Name;
  mode?: Mode;
  /** From -1 (bothered) to 1 (delighted). */
  mood?: number;
  /** Volume of the voice, from 0 to 1: it opens the mouth. */
  level?: () => number;
  still?: boolean;
};

export default function Face({ name, mode = 'idle', mood = 0.8, level, still = false }: Props) {
  const svg = useRef<SVGSVGElement>(null);
  const head = useRef<SVGGElement>(null);
  const body = useRef<SVGGElement>(null);
  const eyes = useRef<SVGGElement>(null);
  const brows = useRef<SVGPathElement>(null);
  const mouth = useRef<SVGPathElement>(null);
  // Read on every frame, to change attitude without restarting the animation.
  const live = useRef({ mode, mood, level });
  useEffect(() => {
    live.current = { mode, mood, level };
  });
  const low = name === 'tom' ? 10 : 0;

  useEffect(() => {
    if (still) return;
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const pointer = { x: 0, y: 0 };
    const clamp = (v: number) => Math.min(1, Math.max(-1, v));
    const onMove = (e: PointerEvent) => {
      const box = svg.current!.getBoundingClientRect();
      pointer.x = clamp((e.clientX - box.left - box.width / 2) / (innerWidth / 2));
      pointer.y = clamp((e.clientY - box.top - box.height / 2) / (innerHeight / 2));
    };
    addEventListener('pointermove', onMove);
    let frame = 0;
    let blink = 1200;
    let x = 0,
      y = 0,
      open = 0,
      tilt = 0,
      smile = live.current.mood;
    const draw = (t: number) => {
      const { mode, mood, level } = live.current;
      const target =
        mode === 'idle'
          ? pointer
          : mode === 'waiting'
            ? { x: calm ? 0.4 : Math.sin(t / 900) * 0.7, y: -0.7 }
            : { x: 0, y: 0 };
      x += (target.x - x) * 0.1;
      y += (target.y - y) * 0.1;
      open += (Math.min(1, level?.() ?? 0) - open) * 0.4;
      smile += (mood - smile) * 0.08;
      tilt += ((mode === 'listening' ? -4 : mode === 'waiting' ? 4 : 0) - tilt) * 0.06;
      const breath = calm ? 0 : Math.sin(t / 850) * 2.5;
      const nod =
        !calm && mode === 'listening' && t % 4600 < 700
          ? Math.sin(((t % 4600) / 700) * Math.PI * 2) * 6
          : 0;
      const sway = calm ? 0 : open * Math.sin(t / 240) * 2.5;
      head.current?.setAttribute(
        'transform',
        `translate(${x * 9} ${y * 6 + breath + nod - open * 5}) rotate(${tilt + x * 2.5 + sway} 200 300)`,
      );
      body.current?.setAttribute('transform', `translate(0 ${breath * 0.5})`);
      brows.current?.setAttribute(
        'transform',
        `translate(${x * 3} ${-open * 5 - (mode === 'waiting' ? 5 : 0)})`,
      );
      if (t > blink + 130) blink = t + 1800 + Math.random() * 3200;
      const lid = t > blink ? 0.1 : 1;
      eyes.current?.setAttribute(
        'transform',
        `translate(${x * 7} ${y * 5 + 184 * (1 - lid)}) scale(1 ${lid})`,
      );
      mouth.current?.setAttribute('d', mouthPath(smile, open, low));
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(frame);
      removeEventListener('pointermove', onMove);
    };
  }, [still, low]);

  const { skin, shade, brow, back, top, front } = looks[name];
  const sad = mood < 0;
  return (
    <svg
      ref={svg}
      viewBox="0 0 400 400"
      preserveAspectRatio="xMidYMax meet"
      className="face"
      aria-hidden="true"
    >
      <g ref={body}>
        <path d="M168 240h64v66c-10 20-54 20-64 0Z" fill={shade} />
        {top}
      </g>
      <g ref={head}>
        {back}
        <circle cx="106" cy="194" r="20" fill={skin} />
        <circle cx="294" cy="194" r="20" fill={skin} />
        <path
          d="M104 172c0-60 38-98 96-98s96 38 96 98c0 78-36 122-96 122s-96-44-96-122Z"
          fill={skin}
        />
        <g fill="#ff5a5a" opacity=".22">
          <circle cx="138" cy="224" r="19" />
          <circle cx="262" cy="224" r="19" />
        </g>
        <path
          d="M194 204q8 9 14 0"
          fill="none"
          stroke={shade}
          strokeWidth="7"
          strokeLinecap="round"
        />
        {front}
        <g ref={eyes} fill={INK}>
          <ellipse cx="164" cy="184" rx="11" ry="14" />
          <ellipse cx="236" cy="184" rx="11" ry="14" />
          <g fill="#fff">
            <circle cx="168" cy="178" r="4.5" />
            <circle cx="240" cy="178" r="4.5" />
          </g>
        </g>
        <path
          ref={brows}
          fill="none"
          stroke={brow}
          strokeWidth="9"
          strokeLinecap="round"
          d={
            sad
              ? 'M146 160q12-10 30-10M224 150q18 0 30 10'
              : 'M146 156q16-12 34-4M220 152q18-8 34 4'
          }
        />
        <path
          ref={mouth}
          d={mouthPath(mood, 0, low)}
          fill="#6e1c33"
          stroke="#6e1c33"
          strokeWidth="6"
          strokeLinejoin="round"
        />
      </g>
    </svg>
  );
}
