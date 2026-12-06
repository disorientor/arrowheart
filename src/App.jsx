import React, { useEffect, useRef, useState } from 'react';

const assetUrl = (file) => `${import.meta.env.BASE_URL}assets/${file}`;

const PRELOAD_ASSETS = [
  assetUrl('logo-base.png'),
  assetUrl('logo-rainbow.png'),
  assetUrl('cloud-1.png'),
  assetUrl('cloud-2.png'),
  assetUrl('cloud-3.png'),
  assetUrl('cloud-4.png'),
  assetUrl('butterfly-pink.png'),
  assetUrl('butterfly-yellow.png'),
  assetUrl('butterfly-orange.png'),
  assetUrl('butterfly-blue.png'),
];

const clamp = (v, min = 0, max = 1) => Math.min(max, Math.max(min, v));
const lerp = (a, b, t) => a + (b - a) * t;
const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
const easeInCubic = (t) => t * t * t;

// Quadratic Bezier point for organic curved flight paths
const quadBezier = (p0, p1, p2, t) => {
  const u = 1 - t;
  return {
    x: u * u * p0.x + 2 * u * t * p1.x + t * t * p2.x,
    y: u * u * p0.y + 2 * u * t * p1.y + t * t * p2.y,
  };
};

// Fitted circular arc along the centerline of logo-rainbow.png (1600x929)
// Center (764, 647.5), radius 465, strokeWidth 430 -> covers radial band [250, 680] (0px clipped)
// Sweeps clockwise from 192deg (left behind 'A') to 348deg (right behind heart), arc length ~1266
const RAINBOW_ARC_PATH = 'M 309.2 550.8 A 465 465 0 0 1 1218.8 550.8';

export default function App() {
  const runwayRef = useRef(null);
  const [introStage, setIntroStage] = useState(0); // 0: blue bg, 1: logo base, 2: rainbow sweep, 3: clouds + butterflies, 4: scroll prompt
  const [progress, setProgress] = useState(0);
  const [viewport, setViewport] = useState(() => ({
    w: typeof window !== 'undefined' ? window.innerWidth : 1440,
    h: typeof window !== 'undefined' ? window.innerHeight : 900,
  }));

  // Track viewport size for pixel-exact corner docking and responsive layouts
  useEffect(() => {
    const onResize = () => {
      setViewport({ w: window.innerWidth, h: window.innerHeight });
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Preload all artwork then orchestrate the exact intro sequence:
  // 1. Blue background
  // 2. Logo appears first (without rainbow)
  // 3. Rainbow sweeps in smoothly from left to right
  // 4. Clouds & butterflies fade in
  useEffect(() => {
    let cancelled = false;
    const timers = [];

    const preload = Promise.all(
      PRELOAD_ASSETS.map(
        (src) =>
          new Promise((resolve) => {
            const img = new Image();
            img.onload = resolve;
            img.onerror = resolve;
            img.src = src;
          })
      )
    );

    const fallback = new Promise((resolve) => setTimeout(resolve, 650));

    Promise.race([preload, fallback]).then(() => {
      if (cancelled) return;
      timers.push(setTimeout(() => setIntroStage(1), 180));   // Logo base fades in
      timers.push(setTimeout(() => setIntroStage(2), 1080));  // Rainbow sweeps left -> right
      timers.push(setTimeout(() => setIntroStage(3), 2320));  // Clouds & butterflies fade in
      timers.push(setTimeout(() => setIntroStage(4), 3100));  // Subtle scroll hint appears
    });

    return () => {
      cancelled = true;
      timers.forEach(clearTimeout);
    };
  }, []);

  // Smooth rAF-damped scroll progress (0 -> 1)
  useEffect(() => {
    let targetP = 0;
    let currentP = 0;
    let rafId = null;

    const computeTarget = () => {
      const runway = runwayRef.current;
      if (!runway) return 0;
      const maxScroll = Math.max(1, runway.offsetHeight - window.innerHeight);
      return clamp(window.scrollY / maxScroll, 0, 1);
    };

    const tick = () => {
      const diff = targetP - currentP;
      if (Math.abs(diff) < 0.0004) {
        currentP = targetP;
        setProgress(currentP);
        rafId = null;
        return;
      }
      currentP += diff * 0.11;
      setProgress(currentP);
      rafId = requestAnimationFrame(tick);
    };

    const onScroll = () => {
      targetP = computeTarget();
      if (rafId === null) {
        rafId = requestAnimationFrame(tick);
      }
    };

    targetP = computeTarget();
    currentP = targetP;
    setProgress(currentP);

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (rafId !== null) cancelAnimationFrame(rafId);
    };
  }, []);

  const { w: vw, h: vh } = viewport;
  const isMobile = vw < 768;

  // ==================== LOGO MOTION (Center -> Top-Right Corner) ====================
  const logoT = easeInOutCubic(progress);
  const logoStartW = isMobile
    ? Math.min(vw * 0.88, 520)
    : Math.min(vw * 0.56, vh * 0.88, 760);
  const logoStartH = logoStartW * (929 / 1600);

  const logoEndW = isMobile
    ? Math.max(118, Math.min(vw * 0.32, 165))
    : Math.max(158, Math.min(vw * 0.145, 212));
  const logoEndH = logoEndW * (929 / 1600);
  const logoEndScale = logoEndW / logoStartW;

  const padRight = isMobile ? 16 : 30;
  const padTop = isMobile ? 16 : 22;

  const logoStartPt = { x: vw * 0.5, y: vh * 0.51 };
  const logoEndPt = {
    x: vw - padRight - logoEndW / 2,
    y: padTop + logoEndH / 2,
  };
  const logoCtrlPt = {
    x: lerp(logoStartPt.x, logoEndPt.x, 0.58),
    y: Math.min(logoStartPt.y, logoEndPt.y) + vh * 0.04,
  };
  const logoPos = quadBezier(logoStartPt, logoCtrlPt, logoEndPt, logoT);
  const logoScale = lerp(1, logoEndScale, logoT);

  // ==================== CLOUDS (Gentle Outward Parting on Scroll) ====================
  const cloudT = easeInOutCubic(progress);
  const clouds = [
    {
      id: 'cloud-1',
      src: assetUrl('cloud-1.png'),
      width: isMobile ? vw * 0.54 : Math.min(vw * 0.28, vh * 0.44, 390),
      start: { x: isMobile ? vw * 0.34 : vw * 0.23, y: isMobile ? vh * 0.15 : vh * 0.17 },
      end: { x: isMobile ? vw * 0.12 : vw * 0.09, y: isMobile ? vh * 0.09 : vh * 0.09 },
      endOpacity: 0.48,
      fadeDelay: '0ms',
      driftDur: '15s',
      driftDelay: '-2s',
      driftX: '10px',
      driftY: '4px',
    },
    {
      id: 'cloud-2',
      src: assetUrl('cloud-2.png'),
      width: isMobile ? vw * 0.48 : Math.min(vw * 0.25, vh * 0.39, 348),
      start: { x: isMobile ? vw * 0.76 : vw * 0.74, y: isMobile ? vh * 0.31 : vh * 0.28 },
      end: { x: isMobile ? vw * 0.96 : vw * 0.92, y: isMobile ? vh * 0.28 : vh * 0.29 },
      endOpacity: 0.38,
      fadeDelay: '110ms',
      driftDur: '17s',
      driftDelay: '-6s',
      driftX: '-9px',
      driftY: '5px',
    },
    {
      id: 'cloud-3',
      src: assetUrl('cloud-3.png'),
      width: isMobile ? vw * 0.48 : Math.min(vw * 0.25, vh * 0.39, 345),
      start: { x: isMobile ? vw * 0.31 : vw * 0.25, y: isMobile ? vh * 0.72 : vh * 0.72 },
      end: { x: isMobile ? vw * 0.1 : vw * 0.09, y: isMobile ? vh * 0.82 : vh * 0.82 },
      endOpacity: 0.48,
      fadeDelay: '210ms',
      driftDur: '16s',
      driftDelay: '-4s',
      driftX: '8px',
      driftY: '-5px',
    },
    {
      id: 'cloud-4',
      src: assetUrl('cloud-4.png'),
      width: isMobile ? vw * 0.46 : Math.min(vw * 0.24, vh * 0.38, 330),
      start: { x: isMobile ? vw * 0.74 : vw * 0.76, y: isMobile ? vh * 0.88 : vh * 0.87 },
      end: { x: isMobile ? vw * 0.92 : vw * 0.91, y: isMobile ? vh * 0.94 : vh * 0.93 },
      endOpacity: 0.48,
      fadeDelay: '300ms',
      driftDur: '18s',
      driftDelay: '-9s',
      driftX: '-8px',
      driftY: '-4px',
    },
  ];

  // ==================== BUTTERFLIES ====================
  // 1. Orange butterfly flies off horizontally to the right side of the screen
  const orangeT = easeInCubic(clamp(progress / 0.82, 0, 1));
  const orangeWidth = isMobile ? vw * 0.24 : Math.min(vw * 0.106, vh * 0.175, 148);
  const orangeStart = { x: isMobile ? vw * 0.78 : vw * 0.77, y: isMobile ? vh * 0.73 : vh * 0.73 };
  const orangePos = {
    x: lerp(orangeStart.x, vw + orangeWidth * 1.6 + 80, orangeT),
    y: orangeStart.y - Math.sin(orangeT * Math.PI * 0.65) * vh * 0.09,
  };
  const orangeRot = lerp(0, 14, orangeT);
  const orangeScale = lerp(1, 1.06, orangeT);

  // 2. Three nav butterflies glide into the center along organic curved flight paths
  const navT = easeInOutCubic(clamp(progress / 0.96, 0, 1));
  const labelReveal = easeOutCubic(clamp((progress - 0.72) / 0.24, 0, 1));
  const navReady = progress > 0.78;

  const navButterflies = [
    {
      id: 'pink',
      label: 'About',
      src: assetUrl('butterfly-pink.png'),
      zIndex: 30,
      width: isMobile ? vw * 0.2 : Math.min(vw * 0.094, vh * 0.155, 130),
      start: { x: isMobile ? vw * 0.22 : vw * 0.21, y: isMobile ? vh * 0.27 : vh * 0.28 },
      ctrl: { x: isMobile ? vw * 0.24 : vw * 0.18, y: isMobile ? vh * 0.34 : vh * 0.49 },
      end: isMobile
        ? { x: vw * 0.5, y: vh * 0.31 }
        : { x: vw * 0.305, y: vh * 0.525 },
      startRot: 0,
      endRot: -4,
      endScale: isMobile ? 1.12 : 1.16,
      fadeDelay: '220ms',
      bobDur: '4.9s',
      bobDelay: '-0.5s',
    },
    {
      id: 'blue',
      label: 'Shop',
      src: assetUrl('butterfly-blue.png'),
      zIndex: 30,
      width: isMobile ? vw * 0.26 : Math.min(vw * 0.118, vh * 0.19, 162),
      start: { x: isMobile ? vw * 0.24 : vw * 0.23, y: isMobile ? vh * 0.85 : vh * 0.85 },
      ctrl: { x: isMobile ? vw * 0.36 : vw * 0.37, y: isMobile ? vh * 0.72 : vh * 0.74 },
      end: isMobile
        ? { x: vw * 0.5, y: vh * 0.53 }
        : { x: vw * 0.5, y: vh * 0.475 },
      startRot: 0,
      endRot: 2,
      endScale: isMobile ? 1.0 : 1.05,
      fadeDelay: '340ms',
      bobDur: '5.5s',
      bobDelay: '-1.8s',
    },
    {
      id: 'yellow',
      label: 'Contact',
      src: assetUrl('butterfly-yellow.png'),
      // Sits above clouds (10) and behind the logo (20) so it glides behind the logo on scroll
      zIndex: 15,
      width: isMobile ? vw * 0.25 : Math.min(vw * 0.115, vh * 0.19, 162),
      start: { x: isMobile ? vw * 0.75 : vw * 0.74, y: isMobile ? vh * 0.13 : vh * 0.15 },
      ctrl: { x: isMobile ? vw * 0.72 : vw * 0.67, y: isMobile ? vh * 0.44 : vh * 0.34 },
      end: isMobile
        ? { x: vw * 0.5, y: vh * 0.75 }
        : { x: vw * 0.695, y: vh * 0.525 },
      startRot: 0,
      endRot: -6,
      endScale: isMobile ? 0.94 : 0.96,
      fadeDelay: '160ms',
      bobDur: '4.8s',
      bobDelay: '-1.1s',
    },
  ];

  const promptOpacity = clamp(1 - progress / 0.14, 0, 1);

  const stageClasses = [
    'stage',
    introStage >= 1 ? 'logo-in' : '',
    introStage >= 2 ? 'rainbow-in' : '',
    introStage >= 3 ? 'assets-in' : '',
    introStage >= 4 ? 'prompt-in' : '',
  ]
    .filter(Boolean)
    .join(' ');

  const scrollToBottom = () => {
    const runway = runwayRef.current;
    if (!runway) return;
    window.scrollTo({
      top: runway.offsetHeight - window.innerHeight,
      behavior: 'smooth',
    });
  };

  const scrollToTop = () => {
    if (progress < 0.35) return;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <main className="scroll-runway" ref={runwayRef}>
      <section className={stageClasses} aria-label="Arrowheart Studios">
        {/* ==================== 4 PAINTERLY CLOUDS ==================== */}
        {clouds.map((cloud) => {
          const x = lerp(cloud.start.x, cloud.end.x, cloudT);
          const y = lerp(cloud.start.y, cloud.end.y, cloudT);
          const opacity = lerp(1, cloud.endOpacity, cloudT);

          return (
            <div
              key={cloud.id}
              className="cloud-anchor"
              style={{
                width: `${cloud.width}px`,
                opacity,
                transform: `translate3d(${x}px, ${y}px, 0) translate3d(-50%, -50%, 0)`,
              }}
            >
              <div className="cloud-fade" style={{ transitionDelay: cloud.fadeDelay }}>
                <div
                  className="cloud-float"
                  style={{
                    '--drift-dur': cloud.driftDur,
                    '--drift-delay': cloud.driftDelay,
                    '--drift-x': cloud.driftX,
                    '--drift-y': cloud.driftY,
                  }}
                >
                  <img className="cloud-img" src={cloud.src} alt="" draggable="false" />
                </div>
              </div>
            </div>
          );
        })}

        {/* ==================== ARROWHEART STUDIOS LOGO ==================== */}
        <div
          className={`logo-anchor ${progress > 0.6 ? 'is-docked' : ''}`}
          onClick={scrollToTop}
          role={progress > 0.6 ? 'button' : undefined}
          tabIndex={progress > 0.6 ? 0 : undefined}
          aria-label="Arrowheart Studios"
          onKeyDown={(e) => {
            if (progress > 0.6 && (e.key === 'Enter' || e.key === ' ')) {
              e.preventDefault();
              scrollToTop();
            }
          }}
          style={{
            width: `${logoStartW}px`,
            height: `${logoStartH}px`,
            marginLeft: `${-logoStartW / 2}px`,
            marginTop: `${-logoStartH / 2}px`,
            transform: `translate3d(${logoPos.x}px, ${logoPos.y}px, 0) scale(${logoScale})`,
          }}
        >
          <div className="logo-intro-wrap">
            {/* Layer 1 (behind): Rainbow revealed smoothly left-to-right along its arch */}
            <svg
              className="logo-svg"
              viewBox="0 0 1600 929"
              xmlns="http://www.w3.org/2000/svg"
              aria-hidden="true"
            >
              <defs>
                <mask
                  id="rainbow-sweep-mask"
                  maskUnits="userSpaceOnUse"
                  x="-100"
                  y="-100"
                  width="1800"
                  height="1129"
                >
                  <rect x="-100" y="-100" width="1800" height="1129" fill="black" />
                  <path className="rainbow-mask-arc" d={RAINBOW_ARC_PATH} />
                </mask>
              </defs>
              <image
                href={assetUrl('logo-rainbow.png')}
                x="0"
                y="0"
                width="1600"
                height="929"
                mask="url(#rainbow-sweep-mask)"
              />
            </svg>

            {/* Layer 2 (front): Arrowheart Studios lettering, heart, arrow & stars */}
            <img
              className="logo-base-img"
              src={assetUrl('logo-base.png')}
              alt="Arrowheart Studios"
              draggable="false"
            />
          </div>
        </div>

        {/* ==================== ORANGE BUTTERFLY (Flies Off To Side) ==================== */}
        <div
          className="butterfly-anchor"
          style={{
            width: `${orangeWidth}px`,
            zIndex: 30,
            transform: `translate3d(${orangePos.x}px, ${orangePos.y}px, 0) translate3d(-50%, -50%, 0) rotate(${orangeRot}deg) scale(${orangeScale})`,
            pointerEvents: 'none',
          }}
        >
          <div className="butterfly-fade" style={{ transitionDelay: '440ms' }}>
            <div
              className="butterfly-float"
              style={{
                '--bob-dur': '5.2s',
                '--bob-delay': '-3.1s',
              }}
            >
              <img
                className="butterfly-img"
                src={assetUrl('butterfly-orange.png')}
                alt=""
                draggable="false"
              />
            </div>
          </div>
        </div>

        {/* ==================== 3 CENTER NAV BUTTERFLIES (About, Shop, Contact) ==================== */}
        {navButterflies.map((bf) => {
          const pos = quadBezier(bf.start, bf.ctrl, bf.end, navT);
          const rot = lerp(bf.startRot, bf.endRot, navT);
          const scale = lerp(1, bf.endScale, navT);

          return (
            <div
              key={bf.id}
              className="butterfly-anchor"
              style={{
                width: `${bf.width}px`,
                zIndex: bf.zIndex,
                transform: `translate3d(${pos.x}px, ${pos.y}px, 0) translate3d(-50%, -50%, 0) scale(${scale})`,
              }}
            >
              <div className="butterfly-fade" style={{ transitionDelay: bf.fadeDelay }}>
                <div
                  className={`butterfly-interactive ${navReady ? 'is-nav-ready' : ''}`}
                  aria-label={bf.label}
                >
                  <div
                    className="butterfly-tilt"
                    style={{ transform: `rotate(${rot}deg)` }}
                  >
                    <div
                      className="butterfly-float"
                      style={{
                        '--bob-dur': bf.bobDur,
                        '--bob-delay': bf.bobDelay,
                      }}
                    >
                      <img
                        className="butterfly-img"
                        src={bf.src}
                        alt={`${bf.label} butterfly`}
                        draggable="false"
                      />
                    </div>
                  </div>
                  <span
                    className="butterfly-label"
                    style={{
                      opacity: labelReveal,
                      transform: `translate3d(0, ${lerp(10, 0, labelReveal)}px, 0)`,
                    }}
                  >
                    {bf.label}
                  </span>
                </div>
              </div>
            </div>
          );
        })}

        {/* ==================== SUBTLE SCROLL PROMPT ==================== */}
        <button
          type="button"
          className="scroll-prompt"
          onClick={scrollToBottom}
          style={{
            '--prompt-opacity': promptOpacity,
            pointerEvents: promptOpacity > 0.15 ? 'auto' : 'none',
          }}
        >
          <span>Scroll to enter</span>
          <span className="scroll-arrow" aria-hidden="true">
            ↓
          </span>
        </button>
      </section>
    </main>
  );
}
