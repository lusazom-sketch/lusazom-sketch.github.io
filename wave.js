(function () {

  const VALLEY_GLYPHS = [".", "·", ":", ";", ",", "'", "-", "~", "/"];

  const BODY_GLYPHS = [
    "0", "1", "2", "3", "4", "5", "6", "7", "8", "9",
    "a", "b", "c", "d", "e", "f", "g", "h", "i", "k", "m", "n", "r", "s", "t", "v", "x", "y",
    "A", "C", "E", "F", "H", "K", "M", "N", "R", "S", "V", "X"
  ];

  const CODE_SNIPPETS = [

    "mov rax, rdi", "xor eax, eax", "push rbp", "lea rcx, [rip]", "jmp .wake", "syscall", "ret 0",

    "def wave(t):", "yield from", "lambda x: x", "async def", "for i in seq:", "return None",

    "fn main()", "let mut p", "match opt", "Some(val)", "&mut self", "impl Trait", "Ok(())",

    "void *ptr", "struct node", "std::move", "template<T>", "nullptr", "sizeof(u8)", "const auto&",

    "public void", "final int", "extends Base", "new Stream()", "implements", "throws IO",

    "async Task", "var res =", "using System", "sealed class", "yield return", "=> default"
  ];

  function hash2(ix, iy) {
    const n = Math.sin(ix * 127.1 + iy * 311.7) * 43758.5453123;
    return n - Math.floor(n);
  }

  function noise2(x, y) {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const fx = x - ix;
    const fy = y - iy;
    const ux = fx * fx * (3 - 2 * fx);
    const uy = fy * fy * (3 - 2 * fy);
    const a = hash2(ix, iy);
    const b = hash2(ix + 1, iy);
    const c = hash2(ix, iy + 1);
    const d = hash2(ix + 1, iy + 1);
    return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
  }

  function fbm(x, y) {
    return (noise2(x, y) * 0.68 + noise2(x * 2.13 + 5.2, y * 2.13 + 1.3) * 0.32) * 2 - 1;
  }

  const OCEAN_WAVES = [
    { kx: 5.0,  ky: 8.6,  speed: 1.02, amp: 0.50, steep: 0.68 },
    { kx: 8.4,  ky: 3.2,  speed: 0.78, amp: 0.34, steep: 0.54 },
    { kx: 2.8,  ky: 11.4, speed: 1.24, amp: 0.16, steep: 0.36 }
  ];

  const PRISM_STOPS = [
    [28, 25, 22],
    [98, 92, 82],
    [0, 47, 167],
    [60, 56, 50]
  ];
  const FOOTER_STOPS = [
    [28, 25, 22],
    [82, 76, 68],
    [0, 47, 167],
    [46, 42, 38]
  ];

  function sampleSpectrum(t, darkMode) {
    const stops = darkMode ? FOOTER_STOPS : PRISM_STOPS;
    const f = ((t % 1) + 1) % 1 * 4.0;
    const i0 = Math.floor(f) % 4;
    const i1 = (i0 + 1) % 4;
    const k = f - Math.floor(f);
    const a = stops[i0];
    const b = stops[i1];
    return [
      a[0] + (b[0] - a[0]) * k,
      a[1] + (b[1] - a[1]) * k,
      a[2] + (b[2] - a[2]) * k
    ];
  }

  function buildGlyphGrid(rows, cols) {
    const grid = new Array(rows);
    const isCode = new Array(rows);
    const codeSlots = [];
    for (let r = 0; r < rows; r++) {
      const rowChars = new Array(cols);
      const rowCode = new Uint8Array(cols);
      let c = 0;
      while (c < cols) {
        const rnd = hash2(c * 1.37 + r * 7.13, r * 3.91 + 11.4);
        if (rnd < 0.33 && cols - c >= 8) {
          rowChars[c] = " ";
          c++;
          const startCol = c;
          const snipIdx = Math.floor(hash2(c * 5.1, r * 9.7) * CODE_SNIPPETS.length);
          const snip = CODE_SNIPPETS[snipIdx];
          for (let k = 0; k < snip.length && c < cols; k++, c++) {
            rowChars[c] = snip[k];
            if (snip[k] !== " ") rowCode[c] = 1;
          }
          codeSlots.push({ r, startCol, len: c - startCol });
          if (c < cols) {
            rowChars[c] = " ";
            c++;
          }
          const gap = 2 + Math.floor(hash2(c * 2.3, r * 4.1) * 2);
          for (let g = 0; g < gap && c < cols; g++, c++) {
            const bi = Math.floor(hash2(c * 13.1, r * 17.3) * BODY_GLYPHS.length);
            rowChars[c] = BODY_GLYPHS[bi];
          }
        } else {
          const bi = Math.floor(hash2(c * 11.7, r * 19.3) * BODY_GLYPHS.length);
          rowChars[c] = BODY_GLYPHS[bi];
          c++;
        }
      }
      grid[r] = rowChars;
      isCode[r] = rowCode;
    }
    return { grid, isCode, codeSlots };
  }

  function initWaveCanvas(canvas, mode) {
    if (!canvas) return;
    const ctx = canvas.getContext("2d", { alpha: true });
    if (!ctx) return;

    let width = 0;
    let height = 0;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    let animId = null;
    let running = true;

    let cols = 0;
    let rows = 0;
    let glyphGrid = [];
    let codeGrid = [];
    let codeSlots = [];
    let lastMutateAt = 0;

    const pointer = { x: -9999, y: -9999, tx: -9999, ty: -9999, active: false };

    const wakeTrail = [];
    const MAX_WAKE_POINTS = 32;
    const WAKE_DELAY_MS = 160;
    const WAKE_LIFE_MS = 3200;
    let lagX = -9999;
    let lagY = -9999;
    let lastWakeX = -9999;
    let lastWakeY = -9999;

    const section = canvas.parentElement;
    const seedX = Math.random() * 19.1;
    const seedY = Math.random() * 13.7;
    const isHero = mode === "hero";

    function resize() {
      const rect = section.getBoundingClientRect();
      width = Math.max(1, Math.floor(rect.width));
      height = Math.max(1, Math.floor(rect.height));
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const nextCols = isHero
        ? Math.min(152, Math.max(74, Math.floor(width / 11)))
        : Math.min(136, Math.max(66, Math.floor(width / 12)));
      const nextRows = isHero
        ? Math.min(72, Math.max(38, Math.floor(height / 12)))
        : Math.min(32, Math.max(18, Math.floor(height / 12)));

      if (nextCols !== cols || nextRows !== rows) {
        cols = nextCols;
        rows = nextRows;
        const built = buildGlyphGrid(rows, cols);
        glyphGrid = built.grid;
        codeGrid = built.isCode;
        codeSlots = built.codeSlots;
      }
    }

    if (section) {
      section.addEventListener("pointermove", (e) => {
        const rect = section.getBoundingClientRect();
        const px = e.clientX - rect.left;
        const py = e.clientY - rect.top;

        pointer.tx = px;
        pointer.ty = py;
        pointer.active = true;
      });
      section.addEventListener("pointerleave", () => {
        pointer.active = false;
        lagX = -9999;
        lagY = -9999;
        lastWakeX = -9999;
        lastWakeY = -9999;
      });
    }

    const io = new IntersectionObserver(
      (entries) => {
        running = entries[0].isIntersecting;
      },
      { threshold: 0.02 }
    );
    io.observe(section || canvas);

    window.addEventListener("resize", resize, { passive: true });
    resize();

    const startTime = performance.now();
    const WAVES = OCEAN_WAVES;

    function draw(now) {
      animId = requestAnimationFrame(draw);
      if (!running || document.hidden) return;

      const t = (now - startTime) * 0.00043;

      if (now - lastMutateAt > 420 && rows > 0 && cols > 0) {
        lastMutateAt = now;

        const flipCount = isHero ? 16 : 8;
        for (let m = 0; m < flipCount; m++) {
          const rr = Math.floor(Math.random() * rows);
          const cc = Math.floor(Math.random() * cols);
          if (codeGrid[rr][cc] === 0 && glyphGrid[rr][cc] !== " ") {
            glyphGrid[rr][cc] = BODY_GLYPHS[Math.floor(Math.random() * BODY_GLYPHS.length)];
          }
        }

        if (codeSlots.length > 0 && Math.random() < 0.55) {
          const slot = codeSlots[Math.floor(Math.random() * codeSlots.length)];
          const candidates = CODE_SNIPPETS.filter((s) => s.length <= slot.len);
          if (candidates.length > 0) {
            const nextSnip = candidates[Math.floor(Math.random() * candidates.length)];
            const rowC = glyphGrid[slot.r];
            const rowFlag = codeGrid[slot.r];
            for (let k = 0; k < slot.len; k++) {
              const colIdx = slot.startCol + k;
              if (k < nextSnip.length) {
                rowC[colIdx] = nextSnip[k];
                rowFlag[colIdx] = nextSnip[k] === " " ? 0 : 1;
              } else {
                rowC[colIdx] = BODY_GLYPHS[Math.floor(Math.random() * BODY_GLYPHS.length)];
                rowFlag[colIdx] = 0;
              }
            }
          }
        }
      }

      if (pointer.active) {
        if (pointer.x < -1000) {
          pointer.x = pointer.tx;
          pointer.y = pointer.ty;
          lagX = pointer.tx;
          lagY = pointer.ty;
        } else {
          pointer.x += (pointer.tx - pointer.x) * 0.08;
          pointer.y += (pointer.ty - pointer.y) * 0.08;

          lagX += (pointer.tx - lagX) * 0.055;
          lagY += (pointer.ty - lagY) * 0.055;
        }

        const dx = lagX - lastWakeX;
        const dy = lagY - lastWakeY;
        const step = Math.sqrt(dx * dx + dy * dy);
        if (step > 12) {
          const speed = Math.min(1.25, step / 22);
          wakeTrail.push({
            x: lagX,
            y: lagY,
            speed: Math.max(0.4, speed),
            born: now
          });
          if (wakeTrail.length > MAX_WAKE_POINTS) {
            wakeTrail.shift();
          }
          lastWakeX = lagX;
          lastWakeY = lagY;
        }
      }

      while (wakeTrail.length > 0 && now - wakeTrail[0].born > WAKE_LIFE_MS + WAKE_DELAY_MS) {
        wakeTrail.shift();
      }

      const activeWakes = [];
      for (let i = 0; i < wakeTrail.length; i++) {
        const w = wakeTrail[i];
        const elapsed = now - w.born;
        if (elapsed <= 0) continue;

        const riseT = Math.min(1, elapsed / (WAKE_DELAY_MS * 2.2));
        const rise = riseT * riseT * (3 - 2 * riseT);
        const age = Math.min(1, elapsed / (WAKE_LIFE_MS + WAKE_DELAY_MS));
        const decay = (1 - age) * (1 - age);
        const radius = 20 + Math.pow(age, 0.85) * 92 * w.speed;
        activeWakes.push({
          x: w.x,
          y: w.y,
          age,
          life: rise * decay * w.speed,
          radius,
          r2: radius * radius
        });
      }

      ctx.clearRect(0, 0, width, height);

      const minDim = Math.min(width, height);
      const nebLobes = [
        {
          x: width * (0.26 + 0.26 * Math.sin(t * 0.45 + seedX)),
          y: height * (0.44 + 0.26 * Math.cos(t * 0.36 + seedY)),
          r: minDim * (isHero ? 0.46 : 0.68),
          hue: (t * 0.12 + 0.02) % 1,
          strength: 1.35
        },
        {
          x: width * (0.72 + 0.24 * Math.cos(t * 0.38 + seedY + 1.4)),
          y: height * (0.54 + 0.26 * Math.sin(t * 0.48 + seedX + 0.8)),
          r: minDim * (isHero ? 0.50 : 0.72),
          hue: (t * 0.11 + 0.50) % 1,
          strength: 1.30
        },
        {
          x: width * (0.50 + 0.30 * Math.sin(t * 0.31 - seedX + 2.2)),
          y: height * (0.36 + 0.30 * Math.cos(t * 0.40 + seedY + 2.6)),
          r: minDim * (isHero ? 0.42 : 0.62),
          hue: (t * 0.13 + 0.76) % 1,
          strength: 1.25
        }
      ];

      ctx.textAlign = "center";
      ctx.textBaseline = "middle";

      const padX = width * 0.07;
      const spanX = width + padX * 2;
      const baseY = -height * 0.08;
      const spanY = height * 1.16;

      for (let r = 0; r < rows; r++) {
        const v = r / (rows - 1);
        const persp = 0.68 + v * 0.32;
        const rowY = baseY + Math.pow(v, 1.05) * spanY;
        const rowChars = glyphGrid[r];
        const rowCode = codeGrid[r];

        const baseFontSize = Math.round((isHero ? 8.2 : 7.8) + persp * 3.1);
        const isItalicRow = r % 3 === 1;
        const regularFont = `${isItalicRow ? "italic " : ""}500 ${baseFontSize}px "Cormorant Garamond", "Cinzel", Georgia, serif`;
        const crestFont = `${isItalicRow ? "italic " : ""}600 ${baseFontSize + 1}px "Cormorant Garamond", "Cinzel", Georgia, serif`;
        ctx.font = regularFont;
        let usingCrestFont = false;

        for (let c = 0; c < cols; c++) {
          const u = c / (cols - 1);

          const warpX = fbm(u * 1.55 + seedX + t * 0.11, v * 1.55 + seedY - t * 0.09);
          const warpY = fbm(u * 1.40 + seedY - t * 0.08, v * 1.65 + seedX + t * 0.10);
          const wu = u + warpX * 0.15;
          const wv = v + warpY * 0.12;

          const envelope = 0.22 + 0.98 * Math.pow(noise2(wu * 2.1 + seedX - t * 0.18, wv * 2.0 + seedY + t * 0.13), 1.25);

          let dispY = 0;
          let dispX = 0;
          let crestSum = 0;
          let trailSum = 0;

          for (let i = 0; i < WAVES.length; i++) {
            const wvCfg = WAVES[i];
            const phase = wu * wvCfg.kx + wv * wvCfg.ky - t * wvCfg.speed;
            const s = Math.sin(phase);
            const cs = Math.cos(phase);
            const peak01 = (s + 1) * 0.5;
            const finePeak = Math.pow(peak01, 2.9);
            dispY -= (finePeak * 2 - 0.6) * wvCfg.amp;
            dispX += cs * wvCfg.amp * wvCfg.steep;
            crestSum += finePeak * wvCfg.amp;
            const trail01 = (Math.sin(phase - 0.42) + 1) * 0.5;
            trailSum += Math.pow(trail01, 2.5) * wvCfg.amp;
          }

          dispY *= envelope;
          dispX *= envelope;

          let x = -padX + u * spanX + dispX * (isHero ? 10 : 6.5) * persp;
          let y = rowY + dispY * (isHero ? 17 : 11) * persp;

          let waveHeight = Math.max(0, Math.min(1, crestSum * envelope * 2.0));
          let waveTrail = Math.max(0, Math.min(1, trailSum * envelope * 1.6));

          let hoverFoam = 0;
          if (pointer.active) {
            const hdx = x - pointer.x;
            const hdy = y - pointer.y;
            const hd2 = hdx * hdx + hdy * hdy;
            if (hd2 < 118 * 118) {
              const hdist = Math.sqrt(hd2);
              const hfall = 1 - hdist / 118;
              const hfall2 = hfall * hfall;
              const hwave = Math.sin(hdist * 0.082 - t * 6.0);
              y -= hwave * hfall2 * 4.5;
              x += (hdx / (hdist + 6)) * hwave * hfall2 * 2.2;
              hoverFoam = Math.max(0, (hwave * 0.5 + 0.5) * hfall2 * 0.45);
            }
          }

          let wakeFoam = 0;
          if (activeWakes.length > 0) {
            for (let k = 0; k < activeWakes.length; k++) {
              const wk = activeWakes[k];
              const dx = x - wk.x;
              const dy = y - wk.y;
              const d2 = dx * dx + dy * dy;
              if (d2 < wk.r2) {
                const dist = Math.sqrt(d2);
                const norm = dist / wk.radius;

                const ring = Math.exp(-Math.pow((norm - (0.30 + wk.age * 0.48)) * 3.6, 2));
                const core = (1 - norm) * (1 - norm) * (1 - wk.age * 0.72);
                const strength = (ring * 0.72 + core * 0.42) * wk.life;

                if (strength > 0.015) {

                  const invD = 1 / (dist + 10);
                  const gentleWave = Math.sin(norm * Math.PI * 2.2 - wk.age * 4.5);
                  x += dx * invD * strength * 3.4;
                  y += dy * invD * strength * 2.2 - strength * 3.6 + gentleWave * strength * 1.8;
                  wakeFoam = Math.min(1, wakeFoam + strength * 0.92);
                }
              }
            }
          }

          const cellSeed = hash2(c * 3.71 + r * 1.13, r * 5.29 + c * 0.47);
          const cellSeed2 = hash2(c * 1.93 + 7.1, r * 4.17 + 2.3);
          const cellLag = (cellSeed - 0.5) * 1.55;
          const cellBias = (cellSeed2 - 0.5) * 0.28;
          const tCell = t + cellLag;

          const lagWave = cellSeed > 0.5
            ? waveHeight * (1 - (cellSeed - 0.5) * 0.7) + waveTrail * ((cellSeed - 0.5) * 0.7)
            : waveHeight;

          const poreSmall = noise2(c * 0.72 - t * 1.6 + seedX + 3.1, r * 0.78 + t * 0.8 + seedY);
          const porePatch = noise2(c * 0.34 + t * 0.9 + seedY, r * 0.38 - t * 0.7 + seedX + 9.4);

          const smallCut = poreSmall < 0.36 ? 0.0 : Math.min(1.0, (poreSmall - 0.36) / 0.22);
          const patchCut = porePatch < 0.32 ? 0.12 : Math.min(1.0, (porePatch - 0.32) / 0.24);
          const poreMask = smallCut * patchCut;

          const nFine = noise2(c * 0.58 - tCell * 2.4 + seedX, r * 0.68 + tCell * 0.95 + seedY);
          const nMicro = noise2(c * 1.25 + tCell * 1.5, r * 1.35 - tCell * 1.1);
          const lace = nFine * (0.42 + 0.58 * nMicro);

          const pulseOffset = Math.sin(t * 2.1 + cellSeed * 6.283) * 0.09;
          const staggeredHeight = lagWave + pulseOffset + cellBias;
          let tipFoam = 0;
          if (staggeredHeight > 0.48) {
            const crestNorm = (staggeredHeight - 0.48) / 0.52;
            const sculpted = Math.pow(crestNorm, 1.30) * (0.45 + lace * 1.08) * poreMask;
            tipFoam = Math.max(0, Math.min(1, (sculpted - 0.12) / 0.88));
          }

          let trailLace = 0;
          const staggeredTrail = waveTrail + cellBias * 0.75 + pulseOffset * 0.6;
          if (staggeredTrail > 0.42 && lace > 0.40) {
            trailLace = Math.min(0.60, ((staggeredTrail - 0.42) / 0.58) * ((lace - 0.40) / 0.60) * 0.85 * poreMask);
          }

          const brokenWake = wakeFoam > 0.04
            ? Math.max(0, Math.min(1, wakeFoam * (0.52 + lace * 0.85)))
            : 0;
          const brokenHover = hoverFoam > 0.04
            ? Math.max(0, Math.min(0.75, hoverFoam * (0.55 + lace * 0.75)))
            : 0;

          const totalFoam = Math.max(tipFoam, trailLace, brokenWake, brokenHover);

          const leftFade = isHero ? 0.62 + 0.38 * Math.pow(u, 0.5) : 0.65 + 0.35 * Math.pow(u, 0.48);

          const isCodeChar = rowCode[c] === 1;

          let ch;
          if (isCodeChar) {
            ch = rowChars[c];
          } else if (rowChars[c] === " ") {
            continue;
          } else if (waveHeight < 0.16 && totalFoam < 0.12) {
            ch = VALLEY_GLYPHS[(c * 13 + r * 7) % VALLEY_GLYPHS.length];
          } else {
            ch = rowChars[c];
          }

          let nebW = 0;
          let nebR = 0;
          let nebG = 0;
          let nebB = 0;
          for (let n = 0; n < 3; n++) {
            const lb = nebLobes[n];
            const ndx = x - lb.x;
            const ndy = y - lb.y;
            const nd2 = ndx * ndx + ndy * ndy;
            const r2 = lb.r * lb.r;
            if (nd2 < r2) {
              const rn = Math.sqrt(nd2) / lb.r;
              const u0 = 1 - rn;
              const s0 = u0 * u0 * (3 - 2 * u0);
              const wi = s0 * (0.30 + 0.70 * s0) * lb.strength;

              const ang = Math.atan2(ndy, ndx) * 0.15915494;
              const sp = sampleSpectrum(lb.hue + ang * 0.24 - rn * 0.28, !isHero);
              nebW += wi;
              nebR += sp[0] * wi;
              nebG += sp[1] * wi;
              nebB += sp[2] * wi;
            }
          }

          const nebMix = Math.min(1.0, Math.pow(Math.min(1.2, nebW), 0.78) * 0.98);
          const hasNeb = nebW > 0.001;
          const tR = hasNeb ? nebR / nebW : 0;
          const tG = hasNeb ? nebG / nebW : 47;
          const tB = hasNeb ? nebB / nebW : 167;

          if (totalFoam > 0.12) {
            const isBrightTip = totalFoam > 0.56;
            if (isBrightTip && !usingCrestFont) {
              ctx.font = crestFont;
              usingCrestFont = true;
            } else if (!isBrightTip && usingCrestFont) {
              ctx.font = regularFont;
              usingCrestFont = false;
            }

            const spark = hash2(c * 2.13 + Math.floor(t * 2.6), r * 3.17);
            const sprayLift = totalFoam > 0.72 && spark > 0.68 ? -(1.0 + (totalFoam - 0.72) * 4.0) : 0;

            const f = Math.min(1, totalFoam + (isCodeChar ? 0.08 : 0));
            const alpha = Math.min(0.62, (0.16 + f * 0.34 + nebMix * 0.14) * leftFade);
            let rCol = 32 + (1 - f) * 48;
            let gCol = 29 + (1 - f) * 42;
            let bCol = 26 + (1 - f) * 34;

            const foamTint = nebMix * 0.72;
            rCol = Math.round(rCol + (tR - rCol) * foamTint);
            gCol = Math.round(gCol + (tG - gCol) * foamTint);
            bCol = Math.round(bCol + (tB - bCol) * foamTint);

            ctx.fillStyle = `rgba(${rCol}, ${gCol}, ${bCol}, ${alpha.toFixed(3)})`;
            ctx.fillText(ch, x, y + sprayLift);
          } else {
            if (usingCrestFont) {
              ctx.font = regularFont;
              usingCrestFont = false;
            }
            const baseAlpha = Math.max(0.04, (0.04 + waveHeight * 0.09) * leftFade);
            const bodyAlpha = Math.min(0.32, baseAlpha + nebMix * 0.18 + (isCodeChar ? 0.06 : 0));

            const bR = 46;
            const bG = 42;
            const bB = 38;

            const rCol = Math.round(bR + (tR - bR) * nebMix);
            const gCol = Math.round(bG + (tG - bG) * nebMix);
            const bCol = Math.round(bB + (tB - bB) * nebMix);
            ctx.fillStyle = `rgba(${rCol}, ${gCol}, ${bCol}, ${bodyAlpha.toFixed(3)})`;
            ctx.fillText(ch, x, y);
          }
        }
      }
    }

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        animId = requestAnimationFrame(draw);
      });
    } else {
      animId = requestAnimationFrame(draw);
    }

    return () => {
      cancelAnimationFrame(animId);
      io.disconnect();
    };
  }

  document.addEventListener("DOMContentLoaded", () => {
    initWaveCanvas(document.getElementById("hero-wave"), "hero");
    initWaveCanvas(document.getElementById("footer-wave"), "footer");
  });
})();
