/**
 * Original scenery for the distant San Francisco shoreline. Run from the repository root
 * with node scripts/build-bay-atlas.mjs. The project's Playwright Chromium supplies an
 * offline Canvas2D rasterizer. No map tiles, photos, API keys or game startup work.
 * All shapes share a seed between day and night so lights stay on the same streets.
 */
import { mkdir, writeFile } from "node:fs/promises";
import { chromium } from "playwright";
import atlas from "../src/scenes/shared/bay-atlas.json" with { type: "json" };

function paint({ atlas, night, scale }) {
  const canvas = document.createElement("canvas");
  canvas.width = 4096;
  canvas.height = 2048;
  const g = canvas.getContext("2d");
  g.scale(2, 2);
  let seed = 0;
  const rand = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  const ink = (sun, moon) => (night ? moon : sun);
  function rect(x, y, w, h, color) {
    g.fillStyle = color;
    g.fillRect(x, y, w, h);
  }
  function shape(points, color, stroke = 0) {
    g.beginPath();
    for (const [x, y] of points) g.lineTo(x, y);
    if (stroke) {
      g.lineWidth = stroke;
      g.strokeStyle = color;
      g.stroke();
    } else {
      g.fillStyle = color;
      g.fill();
    }
  }
  function wash(y0, y1, ...colors) {
    const fill = g.createLinearGradient(0, y0, 0, y1);
    colors.forEach((c, i) => fill.addColorStop(i / (colors.length - 1), c));
    return fill;
  }
  function panel(name, draw) {
    const [x, y, w, h] = atlas[name];
    g.save();
    g.translate(x, y);
    g.beginPath();
    g.rect(0, 0, w, h);
    g.clip();
    draw(w, h);
    g.restore();
  }
  function grove(x, y, size, fill) {
    for (let j = 0; j < 5; j++) {
      const h = size * (0.4 + rand() * 0.7);
      const cx = x + size * (rand() - 0.5) * 2.6;
      shape(
        [
          [cx - h * 0.49, y + 1],
          [cx - h * 0.22, y - h * 0.78],
          [cx + h * 0.19, y - h],
          [cx + h * 0.53, y - h * 0.62],
          [cx + h * 0.48, y + 1],
        ],
        fill,
      );
    }
  }
  function profile(w, h, knots, noise) {
    return Array.from({ length: w + 1 }, (_, i) => {
      const t = (i / w) * (knots.length - 1),
        k = Math.min(knots.length - 2, Math.floor(t));
      const f = t - k;
      const u = f * (1 - f) * (2 * f - 1) * 0.64 + f;
      const ripple = Math.sin(i * 0.057) * 0.68 + Math.sin(i * 0.103) * 0.27 + Math.sin(i * 0.26) * 0.18 + rand() * 0.27;
      return h * (1 - knots[k] * (1 - u) - knots[k + 1] * u) + ripple * noise;
    });
  }
  // Fold the sunlit faces of the headlands into cool ravines. Each overlapping
  // range has its own edge, with low marine mist between the ranges.
  function range(w, h, knots, top, bottom, texture, trees) {
    const ys = profile(w, h, knots, texture);
    const path = ys.map((y, x) => [x, y]);
    shape([[0, h], ...path, [w, h]], wash(0, h, top, bottom));
    g.save();
    g.clip();
    for (let i = -30; i < w; i += 9 + Math.floor(rand() * 31)) {
      const y = ys[Math.max(0, i)];
      const dx = 135 * Math.sin(i * 0.012) + 37 * (rand() - 0.5);
      const width = 30 + rand() * 68;
      const col = rand() > 0.48 ? ink("#e7c99514", "#607db20b") : ink("#22405210", "#060f2114");
      const bend = h - y;
      shape(
        [
          [i - width * 0.4, y - 7],
          [i + dx * 0.26, y + bend * 0.18],
          [i + dx * 0.47, y + bend * 0.27],
          [i + dx * 0.41, y + bend * 0.41],
          [i + dx * 0.8, y + bend * 0.66],
          [i + dx + width, h],
          [i + dx - width * 0.35, h],
          [i + dx * 0.67 - width, y + bend * 0.72],
          [i - width * 0.7, y + bend * 0.39],
          [i - width, y - 12],
        ],
        col,
      );
    }
    for (let i = 0; i < w * 1.4; i++) {
      const x = Math.floor(rand() * w),
        y = ys[x] + rand() * (h - ys[x]);
      rect(x, y, rand() * 7 + 0.5, rand() * 1.9, ink(rand() > 0.5 ? "#c0c58b20" : "#273f3d1a", "#89aab010"));
    }
    g.restore();
    if (trees) {
      for (let i = 3; i < w - 3; i += 2) {
        if (ys[i] < h - 10 && Math.sin(i * 0.069) + Math.cos(i * 0.038) + rand() > 0.4)
          grove(i, ys[i] + 1, trees * (0.4 + rand() * 0.7), top);
      }
    }
    return ys;
  }
  function shore(w, h) {
    for (let x = 0; x < w; x += 3 + rand() * 7) {
      const y = h - 1.5 - rand() * 1.9;
      const length = rand() * 26;
      const light = rand() > 0.83;
      rect(x, y, length, 0.8, ink("#d5dfd6b8", light ? "#efbb73b0" : "#637b9c6a"));
    }
  }
  function hills(kind, w, h) {
    seed = kind === "coast" ? 9 : 48;
    const isCoast = kind === "coast";
    const back = isCoast
      ? [0, 0.15, 0.27, 0.32, 0.57, 0.55, 0.8, 0.6, 0.53, 0.3, 0.24, 0.13, 0]
      : [0, 0.2, 0.28, 0.46, 0.42, 0.61, 0.77, 0.69, 0.83, 0.86, 0.72, 0.66, 0.71, 0.53, 0.47, 0.48, 0.37, 0.26, 0.33, 0.16, 0];
    range(w, h, back, ink("#8297a3", "#293d5c"), ink("#ccd0c2", "#465978"), 4, 0);
    range(
      w,
      h,
      [0, 0.08, 0.17, 0.26, 0.37, 0.33, 0.5, 0.69, 0.61, 0.52, 0.54, 0.44, 0.32, 0.41, 0.31, 0.17, 0.21, 0.13, 0.1, 0.08, 0],
      ink("#617e81", "#162840"),
      ink("#a0b2a5", "#2c425d"),
      3,
      3.1,
    );
    range(
      w,
      h,
      [0, 0.02, 0.16, 0.18, 0.35, 0.26, 0.27, 0.34, 0.41, 0.48, 0.37, 0.31, 0.29, 0.16, 0.2, 0.13, 0.03, 0.02, 0],
      ink("#546f63", "#142239"),
      ink("#88967d", "#233954"),
      2.3,
      5.1,
    );
    const front = range(
      w,
      h,
      [0, 0.03, 0.06, 0.15, 0.11, 0.09, 0.24, 0.32, 0.3, 0.16, 0.19, 0.12, 0.26, 0.21, 0.25, 0.12, 0.04, 0],
      ink("#385653", "#0d1930"),
      ink("#526857", "#162639"),
      1.8,
      6,
    );
    for (let i = 0; i < 44; i++) {
      const x = Math.floor(rand() * (w - 80)) + 40;
      const z = h - front[x];
      if (z < 13) continue;
      for (let j = 0; j < 14; j++) {
        const xx = x + rand() * 33,
          yy = h - (4 + rand() * 0.55 * z);
        const lit = rand() > 0.42;
        rect(xx, yy, 1.4 + rand() * 3, 1.1 + rand() * 1.1, ink("#d6c8ab9c", lit ? "#ffce87" : "#3b4c65"));
      }
    }
    g.save();
    g.globalCompositeOperation = "source-atop";
    rect(0, h * 0.6, w, h * 0.4, wash(h * 0.6, h, ink("#aec4c800", "#46598700"), ink("#b3c9cc4d", "#537a992b")));
    g.restore();
    shore(w, h);
  }
  panel("marin", (w, h) => hills("marin", w, h));
  panel("coast", (w, h) => hills("coast", w, h));
  panel("ridge", (w, h) => {
    seed = 719;
    range(
      w,
      h,
      [0, 0.1, 0.48, 0.42, 0.49, 0.77, 0.63, 0.67, 0.46, 0.53, 0.54, 0.38, 0.25, 0.33, 0.2, 0.08, 0],
      ink("#899cae", "#223651"),
      ink("#c1c9c8", "#3c5468"),
      3,
      0,
    );
    range(
      w,
      h,
      [0, 0.15, 0.27, 0.18, 0.25, 0.23, 0.47, 0.37, 0.55, 0.61, 0.38, 0.34, 0.2, 0.3, 0.27, 0.13, 0],
      ink("#748997", "#1d2946"),
      ink("#a3b6b8", "#324763"),
      2.3,
      3,
    );
  });
  // Facades have different light on the short side. Lit floors, rooftop tanks
  // and small setbacks break up the silhouette without another mesh per building.
  function building(x, y, w, h, tone, side, rows = 0) {
    rect(x, y, w, h, tone);
    rect(x + w * 0.68, y, w * 0.32, h, side);
    rect(x, y, w, 1, ink("#e9ddc4aa", "#8395a68c"));
    for (let r = 1; r <= rows; r++) {
      const yy = y + (h * r) / (rows + 1);
      const lit = rand() < 0.28;
      for (let j = 0; j < 4; j++) {
        const glow = rand() < (lit ? 0.8 : 0.27);
        const warm = rand() > 0.21;
        rect(
          x + w * (0.07 + j * 0.23),
          yy,
          w * 0.135,
          Math.min(2, (h / (rows + 1)) * 0.51),
          ink("#323e497f", glow ? (warm ? "#ffba66" : "#a4dcff") : "#30415e"),
        );
      }
    }
  }
  panel("city", (w, h) => {
    seed = 614;
    range(
      w,
      h,
      [0, 0.04, 0.12, 0.26, 0.31, 0.23, 0.16, 0.24, 0.28, 0.36, 0.31, 0.22, 0.28, 0.18, 0.05, 0],
      ink("#8ba1ad", "#182540"),
      ink("#e0d4bb", "#273e55"),
      2.4,
      3,
    );
    for (let layer = 0; layer < 2; layer++) {
      for (let x = 38; x < w - 40;) {
        const width = 10 + rand() * 25;
        const rise = Math.exp(-(((x - 855) / 366) ** 2));
        const height = (0.25 + rand() * 0.74) * (rise * (176 - 55 * layer) + 35) * Math.min(1, x / 155, (w - x) / 155);
        const shade = rand() > 0.4;
        const front = ink(shade ? "#a5acaa" : "#86959c", shade ? "#1e3352" : "#223652");
        const side = ink(shade ? "#6f7f89" : "#536e80", "#11233d");
        building(x + width * 0.22, h - height - 5, width * 0.55, 7, side, side);
        building(x, h - height, width, height, front, side, Math.floor(height / 5));
        x += width * (0.72 + rand() * 0.36);
      }
    }
    // Rounded glass crown, the pyramid and Telegraph Hill's fluted tower.
    const glass = ink("#73909f", "#2d4d70"),
      shade = ink("#516b81", "#15243c");
    g.save();
    g.beginPath();
    g.moveTo(719, h);
    g.quadraticCurveTo(717, 145, 731, 46);
    g.bezierCurveTo(736, 13, 751, 13, 757, 46);
    g.quadraticCurveTo(773, 145, 771, h);
    g.clip();
    building(716, 14, 56, h, glass, shade, 55);
    for (let y = 25; y < 56; y += 3) rect(726, y, 36, 1.2, ink("#d2dad9", "#bbe1fc"));
    rect(742, 45, 4, h, "#d2edff3a");
    g.restore();
    const ivory = ink("#e0d9bf", "#506483");
    shape(
      [
        [929, h],
        [970, 49],
        [1008, h],
      ],
      ivory,
    );
    shape(
      [
        [970, 49],
        [1008, h],
        [972, h],
      ],
      ink("#89979b", "#304460"),
    );
    for (let y = 104; y < h; y += 5) rect(970 - (y - 49) * 0.154, y, (y - 49) * 0.31, 1.65, ink("#778a94", "#ffe3b0"));
    for (const x of [952, 982]) rect(x, 138, 6, 70, ivory);
    rect(969, 42, 2, 14, ink("#f1e1cb", "#ffaf81"));
    const slope = range(
      w,
      h,
      [0, 0.035, 0.12, 0.14, 0.16, 0.1, 0.12, 0.12, 0.072, 0.14, 0.27, 0.34, 0.24, 0.16, 0.21, 0.16, 0.09, 0.03, 0],
      ink("#577672", "#13253a"),
      ink("#778885", "#213448"),
      2,
      5,
    );
    for (let level = 0; level < 6; level++) {
      for (let x = 36; x < w - 48; x += 6 + rand() * 10) {
        const height = (h - slope[Math.floor(x)]) * (1 - level / 7);
        if (height < 4) continue;
        const y = h - height + rand() * 4;
        const color = rand() > 0.6 ? "#dbceb7" : "#acb3ae";
        building(x, y, 6 + rand() * 9, 10 + rand() * 7, ink(color, "#263957"), shade, 2);
      }
    }
    for (let i = 0; i < 46; i++) grove(1230 + rand() * 68, 206 + rand() * 8, 5 + rand() * 10, ink("#536f69", "#192b39"));
    building(1258, 155, 15, 43, ivory, shade, 0);
    building(1256, 149, 19, 14, ivory, shade, 1);
    for (let x = 20; x < w - 40;) {
      const width = 8 + rand() * 15,
        height = (8 + rand() * 27) * Math.min(1, x / 90, (w - x) / 90);
      building(x, h - height, width, height, ink("#bdb39f", "#18273e"), ink("#67747a", "#0e1a2d"), 3);
      x += width;
    }
    // Embarcadero sheds, pier lights and streaks of light on the edge of the bay.
    for (let x = 37; x < w - 52; x += 34 + rand() * 18) {
      const y = h - 5 - rand() * 6;
      rect(x, y, 31, h - y, ink("#afa594", "#353649"));
      shape(
        [
          [x - 2, y],
          [x + 13, y - 5],
          [x + 32, y],
        ],
        ink("#77584a", "#1b2939"),
      );
      rect(x + 5, y - 3, 2, 2, ink("#d3c1a3", "#ffaf64"));
    }
    shore(w, h);
  });
  panel("island", (w, h) => {
    seed = 17;
    const wall = ink("#e1d6b9", "#947f67"),
      side = ink("#6b7476", "#293449");
    range(w, h, [0, 0.15, 0.19, 0.36, 0.39, 0.4, 0.38, 0.29, 0.31, 0.14, 0], ink("#696d59", "#172639"), ink("#847c6a", "#2d4053"), 4, 8);
    building(157, 89, 171, 49, wall, side, 4);
    rect(155, 86, 176, 5, ink("#82604d", "#473c3c"));
    building(168, 78, 145, 9, wall, side);
    building(79, 133, 58, 33, wall, side, 3);
    building(128, 120, 82, 44, wall, side, 3);
    shape(
      [
        [132, 142],
        [139, 43],
        [151, 43],
        [158, 142],
      ],
      wall,
    );
    shape(
      [
        [149, 43],
        [151, 43],
        [158, 142],
        [151, 142],
      ],
      side,
    );
    rect(133, 40, 24, 4, side);
    rect(137, 25, 16, 16, ink("#55565b", "#ffedb0"));
    shape(
      [
        [133, 26],
        [145, 15],
        [157, 26],
      ],
      side,
    );
    for (const x of [352, 379]) {
      rect(x, 78, 3, 76, side);
      shape(
        [
          [x, 80],
          [733 - x, 129],
        ],
        side,
        2.5,
      );
    }
    building(348, 57, 38, 34, wall, side);
    shape(
      [
        [345, 57],
        [367, 51],
        [389, 57],
      ],
      side,
    );
    for (let i = 0; i < 130; i++) grove(61 + rand() * 342, 136 + rand() * 46, 5 + rand() * 16, ink("#495b50", "#142537"));
    for (let i = 0; i < 6; i++) building(124 + i * 39, 173 + rand() * 28, 34, 25, wall, side, 2);
    shore(w, h);
  });
  panel("fort", (w, h) => {
    seed = 191;
    const brick = ink("#924c36", "#3b2d37"),
      shade = ink("#543c36", "#131c2a");
    range(w, h, [0.49, 0.65, 0.6, 0.33, 0.25, 0.19, 0.11, 0.06, 0.025, 0], ink("#4e6856", "#142536"), ink("#83775d", "#313241"), 3, 8);
    building(79, 116, 244, 94, brick, shade);
    rect(74, 110, 255, 8, shade);
    for (let y = 122; y < 190; y += 24)
      for (let x = 86; x < 320; x += 20) {
        rect(x, y, 9, 13, ink("#352f2b", "#0b1622"));
        if (rand() > 0.7) rect(x, y + 1, 7, 6, ink("#534438", "#ffc887"));
      }
    rect(115, 76, 16, 36, shade);
    rect(112, 86, 22, 4, shade);
    rect(118, 77, 10, 9, ink("#c6c3ad", "#ffdd99"));
    rect(27, h - 21, 359, 20, ink("#695c50", "#203248"));
    shore(w, h);
  });
  panel("solid", (w, h) => rect(0, 0, w, h, "white"));

  const out = document.createElement("canvas");
  out.width = 2048 * scale;
  out.height = 1024 * scale;
  const ctx = out.getContext("2d");
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(canvas, 0, 0, out.width, out.height);
  return out.toDataURL("image/webp", 0.96).split(",")[1];
}

const destination = "public/assets/art/environment";
await mkdir(destination, { recursive: true });
const browser = await chromium.launch({ headless: true });
try {
  const page = await browser.newPage();
  for (const night of [false, true]) {
    for (const scale of [1, 0.5]) {
      const data = await page.evaluate(paint, { atlas, night, scale });
      const name = `bay-${night ? "night" : "day"}${scale === 0.5 ? "-mobile" : ""}.webp`;
      const bytes = Buffer.from(data, "base64");
      await writeFile(`${destination}/${name}`, bytes);
      console.log(name, bytes.length);
    }
  }
} finally {
  await browser.close();
}
