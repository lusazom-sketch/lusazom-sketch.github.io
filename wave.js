// ============================================================
// Procedural Klein-Blue Organic Serif Matrix Field
// 古典衬线体大小写+数字混合 · 非周期域扭曲(Domain Warping)流体波浪场
// ============================================================
(function () {
  // 大小写与数字自然混排，按墨量轻重分层
  const GLYPH_TIERS = [
    [".", "·", ":", ";", ",", "'"],
    ["-", "~", "/", "i", "l", "r", "t", ":", "·"],
    ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9", "a", "c", "e", "n", "s", "x"],
    ["a", "b", "d", "e", "f", "g", "h", "k", "m", "n", "r", "v", "x", "y", "0", "3", "5", "7", "9", "A", "C", "E", "N", "S"],
    ["A", "C", "E", "F", "H", "K", "M", "N", "R", "S", "V", "X", "a", "e", "f", "m", "0", "2", "4", "6", "8", "="]
  ];

  // 轻量级 2D 光滑伪随机噪声（用于打破周期规律、制造有机随机拉伸）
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

  // 双层 fBm 噪声：输出 [-1, 1]
  function fbm(x, y) {
    return (noise2(x, y) * 0.68 + noise2(x * 2.13 + 5.2, y * 2.13 + 1.3) * 0.32) * 2 - 1;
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

    const pointer = { x: -9999, y: -9999, active: false, tx: -9999, ty: -9999 };
    const section = canvas.parentElement;

    // 每次页面加载生成一个随机相位种子，让波浪形态更自然独特
    const seedX = Math.random() * 17.3;
    const seedY = Math.random() * 11.7;

    function resize() {
      const rect = section.getBoundingClientRect();
      width = Math.max(1, Math.floor(rect.width));
      height = Math.max(1, Math.floor(rect.height));
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    if (section) {
      section.addEventListener("pointermove", (e) => {
        const rect = section.getBoundingClientRect();
        pointer.tx = e.clientX - rect.left;
        pointer.ty = e.clientY - rect.top;
        pointer.active = true;
      });
      section.addEventListener("pointerleave", () => {
        pointer.active = false;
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

    function draw(now) {
      animId = requestAnimationFrame(draw);
      if (!running || document.hidden) return;

      const t = (now - startTime) * 0.00042;

      if (pointer.active) {
        if (pointer.x < -1000) {
          pointer.x = pointer.tx;
          pointer.y = pointer.ty;
        } else {
          pointer.x += (pointer.tx - pointer.x) * 0.08;
          pointer.y += (pointer.ty - pointer.y) * 0.08;
        }
      }

      ctx.clearRect(0, 0, width, height);
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";

      const isHero = mode === "hero";
      const cols = isHero
        ? Math.min(134, Math.max(66, Math.floor(width / 12.5)))
        : Math.min(120, Math.max(58, Math.floor(width / 13.5)));
      const rows = isHero
        ? Math.min(64, Math.max(34, Math.floor(height / 13.5)))
        : Math.min(28, Math.max(16, Math.floor(height / 13.5)));

      const padX = width * 0.06;
      const spanX = width + padX * 2;
      // 上下均向外溢出，无论波浪如何起伏都不会在顶边/底边露空，营造无垠全覆盖感
      const baseY = -height * 0.08;
      const spanY = height * 1.16;

      const slowStep = Math.floor(t * 0.65);

      for (let r = 0; r < rows; r++) {
        const v = r / (rows - 1);
        const persp = 0.65 + v * 0.35;
        const rowY = baseY + Math.pow(v, 1.06) * spanY;

        const fontSize = Math.round((isHero ? 8.5 : 8) + persp * 3.3);
        const isItalicRow = r % 3 === 1;
        ctx.font = `${isItalicRow ? "italic " : ""}500 ${fontSize}px "Cormorant Garamond", "Cinzel", Georgia, serif`;

        for (let c = 0; c < cols; c++) {
          const u = c / (cols - 1);

          // 域扭曲（Domain Warping）：用光滑噪声局部拉伸/压缩波浪坐标，彻底打破机械周期感
          const warpX = fbm(u * 2.2 + seedX + t * 0.28, v * 2.0 + seedY - t * 0.21);
          const warpY = fbm(u * 1.9 + seedY - t * 0.19, v * 2.4 + seedX + t * 0.25);

          const wu = u + warpX * 0.22;
          const wv = v + warpY * 0.20;

          // 非均匀的局部振幅拉伸（有的波浪宽缓拉长，有的被旋涡收紧）
          const stretch = 0.65 + 0.75 * noise2(wu * 2.6 + seedX, wv * 2.3 + t * 0.18);

          // 混合斜向流场 + 噪声起伏
          const ridge = Math.sin(wu * 5.2 + wv * 3.1 + t * 0.95) * 0.45
                      + fbm(wu * 3.1 - t * 0.32, wv * 2.8 + t * 0.24) * 0.55;

          let amp = ridge * stretch;

          // 坐标本身也随流体微微横向拉伸，形成丝绸褶皱/波浪聚散感
          const baseX = -padX + u * spanX + warpX * (isHero ? 26 : 16) * persp;
          let y = rowY + amp * (isHero ? 36 : 20) * persp;
          let x = baseX;

          if (pointer.active) {
            const dx = x - pointer.x;
            const dy = y - pointer.y;
            const dist = Math.sqrt(dx * dx + dy * dy);
            if (dist < 230) {
              const falloff = 1 - dist / 230;
              const ripple = Math.sin(dist * 0.042 - t * 5.5) * falloff * falloff * 0.65 + falloff * 0.32;
              amp += ripple;
              y += ripple * (isHero ? 24 : 14);
              x += (dx / (dist + 1)) * falloff * 10;
            }
          }

          const crest = Math.max(0, Math.min(1, (amp + 1.05) * 0.5));

          const leftFade = isHero ? 0.42 + 0.58 * Math.pow(u, 0.6) : 0.45 + 0.55 * Math.pow(u, 0.55);
          const alpha = (0.24 + crest * 0.74) * leftFade;

          if (alpha < 0.06) continue;

          const tierIdx = Math.min(GLYPH_TIERS.length - 1, Math.floor(crest * GLYPH_TIERS.length));
          const pool = GLYPH_TIERS[tierIdx];
          const hash = (c * 31 + r * 17 + (crest > 0.72 ? slowStep : 0)) % pool.length;
          const ch = pool[hash];

          if (crest > 0.74) {
            ctx.fillStyle = `rgba(245, 240, 230, ${(alpha * 0.78).toFixed(3)})`;
          } else {
            ctx.fillStyle = `rgba(116, 164, 255, ${(alpha * 0.94).toFixed(3)})`;
          }

          ctx.fillText(ch, x, y);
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
