/* Original vector drawings for PrismPress. All coordinates use a 800 × 1000
 * artboard. Seeded woodcut marks are regenerated, never fetched. */
const PrismArt = (() => {
  'use strict';

  const titles = ['Pacifica', 'Alpine', 'Orbital'];
  // Condensed capitals cut specifically for this poster series.
  const letters = {
    A: [100, 'M0 156 24 0H76L100 156H66L63 131H37L34 156ZM40 105H60L50 23Z'],
    B: [93, 'M0 0H54Q91 0 91 34V49Q91 69 72 75Q93 80 93 105V122Q93 156 55 156H0ZM34 26V63H45Q57 63 57 50V39Q57 26 45 26ZM34 89V130H46Q59 130 59 116V103Q59 89 46 89Z'],
    C: [94, 'M94 58H59V39Q59 26 47 26Q35 26 35 39V117Q35 130 47 130Q59 130 59 117V91H94V116Q94 158 47 158Q0 158 0 116V40Q0 -2 47 -2Q94 -2 94 40Z'],
    E: [82, 'M0 0H82V29H35V61H73V89H35V127H82V156H0Z'],
    F: [80, 'M0 0H80V29H35V63H74V91H35V156H0Z'],
    I: [35, 'M0 0H35V156H0Z'], L: [79, 'M0 0H35V127H79V156H0Z'],
    N: [99, 'M0 0H36L68 85L66 0H99V156H64L31 69L33 156H0Z'],
    O: [96, 'M0 40Q0 -2 48 -2Q96 -2 96 40V116Q96 158 48 158Q0 158 0 116ZM35 39V117Q35 130 48 130Q61 130 61 117V39Q61 26 48 26Q35 26 35 39Z'],
    P: [92, 'M0 0H51Q92 0 92 37V62Q92 100 51 100H35V156H0ZM35 26V74H44Q58 74 58 60V40Q58 26 44 26Z'],
    R: [95, 'M0 0H52Q93 0 93 37V56Q93 79 77 87L96 156H60L45 96H35V156H0ZM35 26V70H44Q58 70 58 56V40Q58 26 44 26Z'],
    T: [96, 'M0 0H96V29H66V156H30V29H0Z']
  };

  function draw(index, size = 1800) {
    const board = document.createElement('canvas');
    board.width = size;
    board.height = Math.round(size * 1.25);
    const ctx = board.getContext('2d', { alpha: false, willReadFrequently: true });
    ctx.scale(board.width / 800, board.height / 1000);
    const white = '#FFFFFF', blue = '#0044FF', red = '#FF1500', gold = '#FFD400', dark = '#251842';
    let seed = 3112001 + index;
    function rand() {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    }
    const r = (min, max) => min + rand() * (max - min);
    const pick = array => array[Math.floor(rand() * array.length)];
    const tint = (color, amount) => color + Math.round(amount * 255).toString(16).padStart(2, '0');
    function fill(path, color) {
      ctx.fillStyle = color; ctx.fill(new Path2D(path), 'evenodd');
    }
    function rect(x, y, w, h, color) {
      ctx.fillStyle = color; ctx.fillRect(x, y, w, h);
    }
    function oval(x, y, w, h, color) {
      ctx.beginPath(); ctx.ellipse(x, y, w, h, 0, 0, 2 * Math.PI);
      ctx.fillStyle = color; ctx.fill();
    }
    function polygon(points, color) {
      ctx.beginPath();
      for (const p of points) ctx.lineTo(p[0], p[1]);
      ctx.closePath(); ctx.fillStyle = color; ctx.fill();
    }
    function line(x1, y1, x2, y2, width, color) {
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2);
      ctx.lineWidth = width; ctx.strokeStyle = color; ctx.stroke();
    }
    function rough(x1, y1, x2, y2, amp, depth = 5) {
      if (!depth) return [[x1, y1]];
      const x = (x1 + x2) * 0.5 + r(-amp, amp) * 0.4;
      const y = (y1 + y2) * 0.5 + r(-amp, amp);
      return rough(x1, y1, x, y, amp * 0.53, depth - 1)
        .concat(rough(x, y, x2, y2, amp * 0.53, depth - 1));
    }
    function caption(x, y, w, txt, color) {
      ctx.font = 'bold 17px Arial, sans-serif'; ctx.fillStyle = color;
      const step = (w - ctx.measureText(txt).width) / (txt.length - 1);
      for (const c of txt) {
        ctx.fillText(c, x, y);
        x += ctx.measureText(c).width + step;
      }
    }
    function frame(title, series, left, right) {
      rect(0, 0, 800, 1000, white);
      caption(37, 48, 203, series, blue);
      caption(562, 48, 199, 'FIELD NOTES  0' + (index + 1), blue);
      line(260, 42, 370, 42, 1.6, blue); line(430, 42, 540, 42, 1.6, blue);
      for (let i = 0; i < 3; i++) {
        const x = 381 + i * 10;
        polygon([[x, 51], [x + 7, 32], [x + 15, 32], [x + 8, 51]], [blue, dark, red][i]);
      }
      const glyphs = Array.from(title, c => letters[c]);
      const width = glyphs.reduce((w, [gw]) => w + gw + 7, -7);
      ctx.save();
      ctx.translate(37, 69); ctx.scale(726 / width, 1.025);
      for (const [gw, shape] of glyphs) { fill(shape, blue); ctx.translate(gw + 7, 0); }
      ctx.restore();
      caption(37, 966, 190, left, blue);
      caption(537, 966, 226, right, blue);
      line(251, 960, 376, 960, 1.6, blue); line(424, 960, 513, 960, 1.6, blue);
      for (let i = 0; i < 8; i++) {
        const a = Math.PI * i / 8;
        const x = Math.cos(a) * 12, y = Math.sin(a) * 12;
        line(400 - x, 960 - y, 400 + x, 960 + y, 2.2, red);
      }
      ctx.beginPath(); ctx.rect(37, 250, 726, 681); ctx.clip();
    }
    function gull(x, y, size, angle, color) {
      ctx.save(); ctx.translate(x, y); ctx.rotate(angle); ctx.scale(size, size);
      fill('M-33 -12Q-11 -12 0 2Q10 -10 34 -7Q12 -4 0 10Q-9 -4 -33 -12Z', color);
      ctx.restore();
    }
    function streak(x, y, len, height, color) {
      polygon([[x, y], [x + len * 0.2, y - height * 0.62], [x + len * 0.6, y - height * 0.38],
        [x + len, y], [x + len * 0.6, y + height * 0.4], [x + len * 0.07, y + height * 0.3]], color);
    }
    function cloud(x, y, w, h, color) {
      for (let i = 0; i < 68; i++) {
        const k = Math.pow(rand(), 2);
        const u = x + w * r(-0.5, 0.5) * (1 - k);
        const v = y - k * h;
        streak(u - w * k * 0.3, v, w * r(0.16, 0.6) * (1 - k * 0.74), r(0.7, h / 6), color);
      }
      streak(x - 0.64 * w, y, w * 1.43, h / 6, color);
    }
    function lighthouse() {
      // Lantern room, weather vane, walk and rail.
      rect(178, 252, 2, 29, blue); oval(179, 255, 3.4, 3.4, blue);
      polygon([[177, 256], [159, 258], [177, 263]], red);
      fill('M143 302L158 291Q164 278 178 277Q195 278 201 291L216 302Z', blue);
      fill('M152 296L162 291Q166 280 177 279L169 294Z', white);
      rect(151, 304, 57, 32, blue); rect(155, 305, 48, 29, red);
      rect(156, 305, 20, 29, white);
      for (let i = 0; i < 4; i++) rect(152 + i * 13.3, 303, 2.3, 33, blue);
      for (let i = 0; i <= 9; i++) rect(134 + i * 10, 323, 1.8, 16, blue);
      rect(133, 322, 92, 2.6, blue); rect(132, 336, 94, 6, blue);
      fill('M133 341H224L213 356H205L228 515H128L153 356H146Z', blue);
      fill('M157 357H184L191 499H136Z', white);
      fill('M149 402H213L217 432H144Z', red);
      fill('M184 402H213L217 432H186Z', dark);
      for (let i = 0; i < 3; i++) rect(169 - i * 2, 366 + 37 * i, 6.5, 16, blue);
      for (let i = 0; i < 32; i++) {
        const y = r(357, 492);
        streak(192 + (y - 358) * 0.11, y, r(2, 10), 1.3, tint(white, 0.52));
      }
      // Keeper's cottage.
      rect(208, 458, 82, 45, white); rect(265, 459, 28, 44, blue);
      rect(227, 431, 9, 13, blue);
      fill('M198 460L221 437H273L299 460Z', red);
      fill('M245 460L271 437L297 460Z', blue);
      rect(211, 460, 55, 3, blue); rect(215, 469, 13, 22, blue);
      rect(236, 466, 10, 12, blue); rect(252, 466, 10, 12, blue);
      rect(271, 468, 9, 11, white); rect(276, 468, 1.6, 11, blue);
      for (let j = 0; j < 9; j++) rect(91 + 16 * j, 480 + j * 0.4, 2.6, 20, blue);
      line(91, 481, 220, 484, 2.4, blue); line(91, 489, 220, 492, 2.4, blue);
    }

    function sea() {
      rect(37, 593, 726, 350, blue);
      // Three scales of wave-cut lines.
      for (let i = 0; i < 1480; i++) {
        const y = r(594, 936);
        const k = (y - 594) / 340;
        const x = r(38, 770);
        const length = r(8, 87) * (0.78 + k);
        const reflection = Math.abs(x + length * 0.5 - 538) < (182 - k * 96) * r(0.43, 1.16);
        const color = reflection && rand() < 0.71 ? red : pick([white, white, white, blue, blue]);
        streak(x, y, length, r(1, 3.7 + k * 8), color);
      }
      for (let i = 0; i < 74; i++) {
        const y = r(594, 697), x = r(370, 631);
        streak(x, y, r(16, 120), r(1, 6), red);
      }
      for (let j = 0; j < 7; j++) {
        ctx.save();
        ctx.translate(399 + 180 * (j % 3), 732 + j * 37);
        ctx.scale(r(0.8, 1.8), r(0.75, 1.55));
        fill('M-124 36Q-78 30 -39 7Q12 -19 80 -5Q29 -8 18 -1Q47 -6 64 -3Q36 0 8 14Q-38 34 -124 36Z', blue);
        fill('M-113 32Q-79 25 -44 6Q10 -23 81 -5Q23 -15 -7 -4Q24 -10 44 -7Q1 -5 -18 6Q-65 30 -113 32Z', white);
        for (let i = 0; i < 28; i++) {
          const x = r(-57, 38);
          oval(x, -r(4, 23) + 0.006 * (x - 23) ** 2, r(0.8, 3), r(0.8, 1.6), white);
        }
        ctx.restore();
      }
    }

    function rock(x, y, w, h, shade, cut) {
      ctx.save(); ctx.translate(x, y); ctx.scale(w / 100, h / 100);
      polygon([[0, 51], ...rough(4, 35, 53, 2, 8, 4), ...rough(53, 2, 84, 21, 11, 4),
        ...rough(84, 21, 100, 87, 8, 4), [80, 99], [14, 92]], shade);
      for (let i = 0; i < 18; i++) {
        const u = r(8, 85), v = 13 + Math.abs(u - 53) * 0.71 + r(0, 18);
        polygon([[u, v], [u + r(0.4, 3.1), v - 2], [u - r(-2, 15), v + r(3, 35)]], cut);
      }
      ctx.restore();
    }
    function headland() {
      const cliff = [
        [24, 438], ...rough(40, 446, 137, 491, 18), ...rough(137, 491, 293, 489, 7),
        ...rough(293, 489, 391, 601, 21), ...rough(391, 601, 527, 688, 16),
        ...rough(527, 688, 396, 737, 12), ...rough(396, 737, 286, 787, 24),
        ...rough(286, 787, 125, 854, 28), [121, 935], [20, 935]
      ];
      polygon(cliff, blue);
      for (let i = 0; i < 32; i++) {
        const x = r(30, 310), y = Math.min(491, 448 + 0.49 * (x - 38)) + r(-4, 4);
        oval(x, y, r(3, 12), r(3, 12), blue);
      }
      for (let i = 0; i < 15; i++) {
        const x = r(25, 332), y = 524 + x * 0.27;
        rock(x, y, r(50, 164), r(55, 182), blue, pick([white, red, white]));
      }
      rock(173, 636, 194, 116, blue, tint(white, 0.73));
      rock(66, 497, 210, 143, blue, tint(white, 0.54));
      rock(236, 490, 119, 95, blue, white);
      rock(313, 564, 91, 83, blue, white);
      rock(357, 615, 116, 77, blue, white);
      rock(444, 667, 98, 51, blue, white);
      for (let i = 0; i < 42; i++) {
        const x = r(40, 242);
        const y = 525 - x * 0.13 + r(0, 22);
        streak(x, y, r(5, 58), r(0.6, 2.2), white);
      }
      for (let i = 0; i < 340; i++) {
        const x = r(64, 545), y = 892 - x * 0.34;
        oval(x, y + r(-24, 17), r(0.8, 4.8), r(0.7, 3.5), white);
      }
      rock(17, 759, 206, 191, dark, red);
      rock(151, 820, 147, 121, blue, white);
      rock(27, 818, 203, 144, blue, white);
      rock(236, 883, 185, 80, dark, red);
    }

    function pacifica() {
      frame('PACIFICA', 'PACIFIC COAST', 'POINT REYES', 'CALIFORNIA, USA');
      oval(538, 447, 190, 190, red);
      ctx.save();
      ctx.beginPath(); ctx.arc(538, 447, 190, 0, 2 * Math.PI); ctx.clip();
      for (let i = 0; i < 38; i++) {
        const y = 428 + i * 4.6;
        streak(304 + r(0, 57), y, r(220, 470), 0.4 + i * 0.083, tint(white, 0.65));
      }
      cloud(385, 396, 146, 19, white); cloud(722, 505, 244, 38, white);
      ctx.restore();
      cloud(688, 353, 218, 22, white);
      cloud(50, 405, 110, 16, tint(red, 0.38));
      cloud(357, 463, 211, 22, white);
      cloud(697, 535, 192, 19, white);
      for (let j = 0; j < 2; j++) {
        const h = 562 + 18 * j;
        polygon([[207, 601], ...rough(207, h, 552, h + 12, 24),
          ...rough(552, h + 12, 764, h - 36, 12), [764, 602]], tint(blue, 0.25 + 0.25 * j));
      }
      gull(293, 364, 0.77, -0.15, blue); gull(339, 311, 0.45, -0.24, blue);
      gull(333, 380, 0.4, -0.17, blue);
      gull(63, 348, 0.35, 0.16, blue);
      sea(); lighthouse(); headland();
    }
    function alpine() {
      frame('ALPINE', 'HIGH COUNTRY', 'BERNESE ALPS', 'SWITZERLAND');
      oval(237, 424, 149, 149, red);
      cloud(154, 409, 240, 17, white);
      cloud(683, 330, 159, 15, tint(blue, 0.3));
      for (let i = 0; i < 2; i++) {
        const y = 467 + i * 54;
        polygon([[12, 795], ...rough(12, y + 32, 270, y, 65), ...rough(270, y, 549, y + 95, 79),
          ...rough(549, y + 95, 780, y - 2, 79), [780, 788]], tint(blue, 0.28 + 0.25 * i));
      }
      function peak(x, y, w, h, ink, lit) {
        ctx.save(); ctx.translate(x, y); ctx.scale(w / 400, h / 400);
        const light = rough(0, 0, -115, 175, 16);
        const shadow = rough(0, 0, 114, 216, 21);
        const ridge = rough(0, 0, 12, 140, 24).concat(rough(12, 140, -64, 303, 39));
        polygon([...light, ...rough(-115, 175, -319, 337, 24), [-345, 431],
          [297, 420], ...rough(297, 340, 114, 216, 24), ...shadow.reverse()], white);
        polygon([...rough(0, 0, 114, 216, 21), ...rough(114, 216, 297, 340, 29),
          [328, 423], [-128, 419], ...ridge.reverse()], ink);
        for (let j = 0; j < 155; j++) {
          const dx = r(0, 194);
          const dy = r(dx * 1.15, Math.min(dx * 2.31 + 82, 359)) + 28;
          const slope = r(25, 116);
          const sign = j % 3 === 0 ? 1 : -1;
          const k = sign < 0 ? pick([ink, lit, lit]) : white;
          polygon([[dx * sign, dy], [(dx + 10) * sign, dy + 28], [(dx + slope * r(0.24, 0.82)) * sign, dy + slope]], k);
        }
        ctx.restore();
      }
      peak(301, 421, 341, 291, blue, red);
      peak(522, 276, 385, 419, blue, red);
      peak(684, 489, 310, 250, dark, blue);
      cloud(557, 614, 432, 41, white); cloud(240, 661, 448, 52, white);
      function pine(x, y, h, c) {
        const w = h * r(0.11, 0.23);
        rect(x - h * 0.011, y - h * 0.93, h * 0.022, h * 0.94, c);
        for (let j = 0; j < 14; j++) {
          const t = (j + 1) / 16, k = w * t, v = y - h * (1 - t);
          polygon([[x, v - h / 13], [x + k * r(0.6, 1.2), v + h / 22],
            [x, v], [x - k * r(0.6, 1.2), v + h / 24]], c);
        }
      }
      for (let j = 0; j < 4; j++) {
        const color = [red, blue, red, dark][j];
        const ridge = [];
        for (let x = 20; x < 799; x += 5) {
          const y = 668 + j * 89 + 52 * Math.sin(x / 202 + j * 2.21) + 14 * Math.sin(x / 45);
          pine(x, y, r(15, 52 + j * 17), color);
          ridge.push([x, y - 11]);
        }
        polygon([...ridge, [800, 965], [0, 965]], color);
      }
      for (let i = 0; i < 15; i++) {
        const x = r(20, 218);
        pine(x, 955, 370 - x + r(-90, 89), blue);
      }
      gull(112, 364, 0.52, -0.13, blue); gull(146, 327, 0.34, 0.08, blue);
    }

    function orbital() {
      frame('ORBITAL', 'SOLAR SYSTEM', 'SATURN', 'OUTER PLANETS');
      rect(37, 250, 727, 684, blue);
      for (let i = 0; i < 550; i++) oval(r(37, 763), r(250, 920), r(0.6, 2.3), r(0.6, 2.1), white);
      for (let i = 0; i < 22; i++) {
        const x = r(37, 763), y = r(250, 890), s = r(4, 12);
        polygon([[x - s, y], [x - 1.2, y - 1.2], [x, y - s * 1.3], [x + 1.2, y - 1.2],
          [x + s, y], [x + 1.2, y + 1.2], [x, y + s * 1.3], [x - 1.2, y + 1.2]], white);
      }
      for (let i = 0; i < 3; i++) {
        const x = [135, 631, 672][i], y = [361, 699, 339][i];
        oval(x, y, 23, 23, white); oval(x + 7, y + 1, 19, 19, dark);
      }
      ctx.save(); ctx.translate(406, 518); ctx.rotate(-0.37);
      function rings(front) {
        for (let i = 0; i < 17; i++) {
          ctx.beginPath();
          ctx.ellipse(0, 0, 208 + i * 7.85, 44 + i * 2.4, 0, front ? 0 : Math.PI, front ? Math.PI : Math.PI * 2);
          ctx.lineWidth = [1.5, 4, 3, 6, 2.3, 6.2, 1.3][i % 7];
          ctx.strokeStyle = [white, white, red, white, blue, gold, red][i % 7];
          ctx.stroke();
        }
      }
      rings(false);
      oval(0, 0, 176, 176, red);
      ctx.save(); ctx.beginPath(); ctx.arc(0, 0, 175, 0, Math.PI * 2); ctx.clip();
      for (let i = 0; i < 165; i++) {
        const y = r(-170, 171);
        streak(-240, y, 510, r(1.5, 13), pick([white, red, gold, red, red]));
      }
      fill('M-106 -160C208 -135 68 153 -114 152L99 220L221 75L152 -243Z', tint(blue, 0.81));
      ctx.restore();
      rings(true);
      ctx.restore();
      for (let i = 0; i < 3; i++) {
        const y = 707 + i * 92;
        polygon([[0, 969], ...rough(25, y, 376, y + 94, 51), ...rough(376, y + 94, 819, y - 52, 64),
          [828, 970]], [red, white, dark][i]);
      }
      for (let i = 0; i < 193; i++) {
        const x = r(0, 812);
        streak(x, r(868, 944) - Math.abs(x - 380) * 0.065, r(21, 144), r(2, 14), blue);
      }
      rock(14, 788, 189, 205, dark, white);
      rock(612, 797, 183, 172, blue, red);
    }

    [pacifica, alpine, orbital][index]();
    return board;
  }

  return Object.freeze({ titles, draw });
})();
