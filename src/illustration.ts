// One key per project category around the defuss stack, in a 2:1 isometric projection.
// Positions are ground-plane units, so every line follows the grid by construction.
// style.css supplies the theme colors. data-group gives a key and its lines the color
// of the cards in that category.
import glyphs from "./icons.json";
import type { Category } from "./catalog.ts";

type Point = [u: number, v: number];
const origin = { x: 380, y: 214 };
const unit = 18;
const key = { width: 66, depth: 17, base: 3 };
const slab = { width: 124, depth: 24, gap: 13 };
const plinth = 7;

const fmt = (n: number) => String(Math.round(n * 100) / 100);
const xy = (x: number, y: number) => fmt(x) + " " + fmt(y);
const project = ([u, v]: Point) => xy(origin.x + (u - v) * unit, origin.y + ((u + v) * unit) / 2);
// Swapping the axes mirrors a point on the vertical center line.
const mirror = (points: Point[]) => points.map(([u, v]): Point => [v, u]);
const at = (position: string, body: string) => `<g transform="translate(${position})">${body}</g>`;
const ink = (id: string) => `url(#art-${id})`;

function gradient(id: string, stops: [number, string][], vertical = false) {
  const axis = vertical ? ' x2="0" y2="1"' : "";
  return `<linearGradient id="art-${id}"${axis}>${stops
    .map(([offset, color]) => `<stop offset="${offset}%" style="stop-color:${color}"/>`)
    .join("")}</linearGradient>`;
}

// A square tile with rounded corners. The corner curves are tangent to both edges.
function tile(w: number, r: number) {
  const side = w - r / 2;
  const front = (y: number) =>
    `Q${xy(side, y + r / 4)} ${xy(w - r, y + r / 2)}L${xy(r, y + (w - r) / 2)}` +
    `Q${xy(0, y + w / 2)} ${xy(-r, y + (w - r) / 2)}L${xy(r - w, y + r / 2)}` +
    `Q${xy(-side, y + r / 4)} ${xy(-side, y)}`;
  const start = "M" + xy(side, 0);
  return {
    top:
      start +
      front(0) +
      `Q${xy(-side, -r / 4)} ${xy(r - w, -r / 2)}L${xy(-r, (r - w) / 2)}` +
      `Q${xy(0, -w / 2)} ${xy(r, (r - w) / 2)}L${xy(w - r, -r / 2)}Q${xy(side, -r / 4)} ${xy(side, 0)}Z`,
    front: start + front(0),
    // Nonzero filling joins the two outlines into the visible side wall.
    wall: (depth: number) =>
      start +
      front(0) +
      "V" +
      fmt(depth) +
      `Q${xy(-side, depth + r / 4)} ${xy(r - w, depth + r / 2)}L${xy(-r, depth + (w - r) / 2)}` +
      `Q${xy(0, depth + w / 2)} ${xy(r, depth + (w - r) / 2)}L${xy(w - r, depth + r / 2)}` +
      `Q${xy(side, depth + r / 4)} ${xy(side, depth)}Z`,
  };
}

// VERIFIED: projected flat on a tile, "</>" and ">_" were unreadable in a render.
// Icons therefore stay upright and are only foreshortened.
const glyph = (icon: keyof typeof glyphs, scale: number, weight: number, color = "currentColor") =>
  `<g fill="none" stroke="${color}" stroke-width="${weight}" stroke-linecap="round" stroke-linejoin="round" transform="scale(${scale} ${fmt(scale * 0.76)})translate(-12 -12)">${glyphs[icon]}</g>`;

// A polyline on the ground with rounded bends.
function route(points: Point[], radius = 0.9) {
  const toward = ([u, v]: Point, [a, b]: Point): Point => {
    const t = radius / Math.hypot(a - u, b - v);
    return [u + (a - u) * t, v + (b - v) * t];
  };
  return (
    "M" +
    points
      .map((p, i) =>
        points[i - 1] && points[i + 1]
          ? `${project(toward(p, points[i - 1]))}Q${project(p)} ${project(toward(p, points[i + 1]))}`
          : project(p),
      )
      .join("L")
  );
}

// Painted back to front: the stack covers the first two keys, the others follow it.
const keys: { group: Category; icon: keyof typeof glyphs; place: Point }[] = [
  { group: "frontend", icon: "PanelsTopLeft", place: [-11, 0] },
  { group: "data", icon: "Database", place: [0, -11] },
  { group: "tools", icon: "Terminal", place: [-8.5, 8.5] },
  { group: "ai", icon: "Waypoints", place: [8.5, -8.5] },
  { group: "audio", icon: "AudioLines", place: [0, 11] },
  { group: "backend", icon: "Box", place: [11, 0] },
];

// Each line runs from a key to the stack. The node sits on its visible part.
type Link = { group: Category; points: Point[]; node: Point };
const side: Omit<Link, "group">[] = [
  {
    points: [
      [-7, 8.5],
      [-7, 2],
      [0, 2],
    ],
    node: [-7, 4.6],
  },
  {
    points: [
      [-8.5, 7],
      [-2, 7],
      [-2, 0],
    ],
    node: [-4.6, 7],
  },
];
const links: Link[] = [
  {
    group: "frontend",
    points: [
      [-11, 0],
      [0, 0],
    ],
    node: [-8, 0],
  },
  {
    group: "data",
    points: [
      [0, -11],
      [0, 0],
    ],
    node: [0, -8],
  },
  {
    group: "audio",
    points: [
      [0, 11],
      [0, 0],
    ],
    node: [0, 6],
  },
  {
    group: "backend",
    points: [
      [11, 0],
      [0, 0],
    ],
    node: [6, 0],
  },
  ...side.map((link): Link => ({ group: "tools", ...link })),
  ...side.map(({ points, node }): Link => ({
    group: "ai",
    points: mirror(points),
    node: mirror([node])[0],
  })),
];

// Board traces in the background. Each one is drawn on both halves.
const traces: Point[][] = [
  [
    [-12, -1],
    [-16, -1],
    [-16, -5],
  ],
  [
    [-12, 1],
    [-14, 1],
    [-14, 4],
  ],
  [
    [-10, 0],
    [-10, -6],
    [-13, -6],
  ],
  [
    [-9, 10],
    [-13, 10],
    [-13, 14],
  ],
  [
    [-7, 10],
    [-7, 14],
    [-11, 14],
  ],
  [
    [-1, 12],
    [-1, 17],
    [3, 17],
  ],
  [
    [1, 12],
    [5, 12],
    [5, 9],
  ],
  [
    [2, 4],
    [2, 8],
    [4, 8],
  ],
];

const node = (p: Point, r: number) =>
  at(
    project(p),
    `<ellipse class="art-ring" rx="${r + 2.6}" ry="${fmt((r + 2.6) / 2)}"/><ellipse class="art-dot" rx="${r}" ry="${fmt(r / 2)}"/>`,
  );

function board() {
  const all = [...traces, ...traces.map(mirror)];
  return (
    `<g class="art-board" mask="${ink("fade")}"><path d="M-160-90H920V500H-160z" fill="${ink("mesh")}"/>` +
    `<path class="art-trace" d="${all.map((points) => route(points)).join("")}"/>` +
    all.map((points) => node(points.at(-1)!, 2)).join("") +
    "</g>"
  );
}

function wires() {
  const lines = links.map(({ points }) => route(points));
  return (
    `<path class="art-halo" d="${lines.join("")}"/><path class="art-wire" d="${lines.join("")}"/>` +
    links
      .map(
        ({ group, node: place }, i) =>
          `<g class="art-link" data-group="${group}"><path class="signal" pathLength="100" d="${lines[i]}" style="animation-delay:-${fmt(i * 0.66)}s"/>${node(place, 2.9)}</g>`,
      )
      .join("")
  );
}

function drawKey({ group, icon, place }: (typeof keys)[number]) {
  const body = tile(key.width, 16);
  return at(
    project(place),
    `<g class="art-key" data-group="${group}">` +
      `<path class="art-cast" d="${body.top}" transform="translate(0 9)" filter="${ink("soft")}"/>` +
      at(xy(0, -key.base), `<path class="art-base" d="${body.wall(key.base)}"/>`) +
      at(
        xy(0, -key.base - key.depth),
        `<path d="${body.wall(key.depth)}" fill="${ink("side")}"/>` +
          `<path class="art-edge" d="${body.top}" fill="${ink("cap")}"/><path class="art-rim" d="${body.front}"/>` +
          `<path class="art-dish" d="${tile(key.width - 13, 13).top}"/>` +
          glyph(icon, 2, 2.1),
      ) +
      "</g>",
  );
}

function stack() {
  const body = tile(slab.width, 20);
  const core = tile(slab.width - 11, 18).wall(slab.gap);
  const foot = tile(slab.width + 7, 22);
  const { width: w, depth } = slab;
  // Details follow the two front faces: lights and a slot on the left, vents on the right.
  const lights = [96, 89, 82].map(
    (x) => `<circle cx="${-x}" cy="${(w - x + depth) / 2}" r="1.7"/>`,
  );
  const vents = [52, 59, 66, 73, 80, 87, 94].map((x) => `M${x} ${(w - x + depth) / 2 - 4}v8`);
  const layer = (level: number, top: boolean) =>
    at(
      xy(0, -plinth - level * (depth + slab.gap)),
      at(xy(0, -slab.gap), `<path d="${core}" fill="${ink("core")}"/>`) +
        at(
          xy(0, -slab.gap - depth),
          `<path d="${body.wall(depth)}" fill="${ink("wall")}"/>` +
            `<path d="${body.front}" stroke="#021a8a" stroke-opacity=".45" stroke-width="2" transform="translate(0 ${depth - 1})"/>` +
            `<g fill="#9df0ff">${lights.join("")}</g>` +
            `<path d="M-68 ${(w - 68 + depth) / 2}l44 22" stroke="#bfe6ff" stroke-opacity=".5" stroke-width="2" stroke-linecap="round"/>` +
            `<path d="${vents.join("")}" stroke="#020f63" stroke-opacity=".55" stroke-width="2.4" stroke-linecap="round"/>` +
            `<path d="${body.top}" fill="${ink(top ? "lid" : "deck")}"/>` +
            `<path d="${body.front}" stroke="${ink("bevel")}" stroke-width="1.6"/>`,
        ),
    );
  const lid = plinth + 3 * (depth + slab.gap);
  return at(
    xy(origin.x, origin.y),
    `<path class="art-glow" d="${tile(slab.width + 22, 30).top}" transform="translate(0 12)" filter="${ink("wide")}"/>` +
      `<path class="art-cast" d="${foot.top}" transform="translate(0 8)" filter="${ink("soft")}"/>` +
      at(
        xy(0, -plinth),
        `<path d="${foot.wall(plinth)}" fill="${ink("side")}"/><path class="art-edge" d="${foot.top}" fill="${ink("cap")}"/><path class="art-rim" d="${foot.front}"/>`,
      ) +
      [0, 1, 2].map((level) => layer(level, level === 2)).join("") +
      at(
        xy(0, -lid),
        `<path d="${body.top}" fill="${ink("shine")}"/>` +
          `<path d="${tile(slab.width - 14, 16).top}" stroke="#c9edff" stroke-opacity=".38" stroke-width="1.2"/>` +
          at("0 2.5", glyph("CodeXml", 4.7, 2.2, "#062bb5")) +
          glyph("CodeXml", 4.7, 2.2, "#fff"),
      ),
  );
}

export function illustration() {
  const cell = { w: unit * 4, h: unit * 2 };
  return `<svg xmlns="http://www.w3.org/2000/svg" class="ecosystem-art" viewBox="0 0 760 376" fill="none" aria-hidden="true" focusable="false">
    <defs>
      ${[
        gradient(
          "cap",
          [
            [0, "var(--art-cap)"],
            [100, "var(--art-cap-end)"],
          ],
          true,
        ),
        // Left face, highlight on the rounded front corner, right face in shade.
        gradient("side", [
          [0, "var(--art-left-end)"],
          [8, "var(--art-left)"],
          [40, "var(--art-left-end)"],
          [49, "var(--art-corner)"],
          [60, "var(--art-right)"],
          [100, "var(--art-right-end)"],
        ]),
        gradient("wall", [
          [0, "#1f6bff"],
          [5, "#4b9dff"],
          [14, "#2a78ff"],
          [42, "#1459fb"],
          [49.5, "#7cc6ff"],
          [57, "#1238dc"],
          [92, "#0a25b0"],
          [100, "#2a66f2"],
        ]),
        gradient("core", [
          [0, "#5fd2ff"],
          [25, "#b9f4ff"],
          [49, "#f0feff"],
          [75, "#7fdcff"],
          [100, "#39a9ff"],
        ]),
        gradient(
          "lid",
          [
            [0, "#5aa8ff"],
            [38, "#2a6cff"],
            [100, "#1546f2"],
          ],
          true,
        ),
        gradient(
          "deck",
          [
            [0, "#0c33cf"],
            [70, "#1c5cf6"],
            [100, "#4fb4ff"],
          ],
          true,
        ),
        gradient("bevel", [
          [0, "#58b4ff"],
          [30, "#a5e0ff"],
          [50, "#f2fdff"],
          [70, "#74bdff"],
          [100, "#3f86ff"],
        ]),
      ].join("\n      ")}
      <linearGradient id="art-shine" x1=".2" x2=".62" y2=".9"><stop stop-color="#fff" stop-opacity=".42"/><stop offset=".46" stop-color="#fff" stop-opacity=".1"/><stop offset=".47" stop-color="#fff" stop-opacity="0"/></linearGradient>
      <filter id="art-soft" x="-40%" y="-60%" width="180%" height="240%"><feGaussianBlur stdDeviation="8"/></filter>
      <filter id="art-wide" x="-60%" y="-90%" width="220%" height="300%"><feGaussianBlur stdDeviation="24"/></filter>
      <pattern id="art-mesh" x="${origin.x}" y="${origin.y}" width="${cell.w}" height="${cell.h}" patternUnits="userSpaceOnUse"><path class="art-grid" d="M0 0 ${cell.w} ${cell.h}M0 ${cell.h} ${cell.w} 0"/></pattern>
      <radialGradient id="art-wash"><stop offset=".35" stop-color="#fff"/><stop offset=".72" stop-color="#fff" stop-opacity=".5"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
      <mask id="art-fade" x="-160" y="-90" width="1080" height="590" maskUnits="userSpaceOnUse"><ellipse cx="380" cy="200" rx="510" ry="250" fill="${ink("wash")}"/></mask>
    </defs>
    ${board()}${wires()}${keys.slice(0, 2).map(drawKey).join("")}${stack()}${keys.slice(2).map(drawKey).join("")}
  </svg>`;
}
