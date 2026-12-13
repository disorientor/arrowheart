import React, { useEffect, useRef, useState } from 'react';
import AboutPage from './AboutPage';

const assetUrl = (file) => `${import.meta.env.BASE_URL}assets/${file}`;
const SHOPIFY_STORE_URL =
  import.meta.env.VITE_SHOPIFY_STORE_URL || 'https://shop.arrowheartstudios.com';

const CONTACT_LINKS = [
  {
    id: 'email',
    label: 'Email',
    handle: 'arrowheartstudios@outlook.com',
    href: 'mailto:arrowheartstudios@outlook.com',
  },
  {
    id: 'instagram',
    label: 'Instagram',
    handle: '@arrowheartstudios',
    href: 'https://www.instagram.com/arrowheartstudios/',
  },
  {
    id: 'tiktok',
    label: 'TikTok',
    handle: '@arrowheartstudios',
    href: 'https://www.tiktok.com/@arrowheartstudios',
  },
];

const PRELOAD_ASSETS = [
  assetUrl('logo-base.webp'),
  assetUrl('logo-rainbow.webp'),
  assetUrl('logo-wordmark-mask.webp'),
  assetUrl('cloud-1.webp'),
  assetUrl('cloud-2.webp'),
  assetUrl('cloud-3.webp'),
  assetUrl('cloud-4.webp'),
  assetUrl('butterfly-pink.webp'),
  assetUrl('butterfly-yellow.webp'),
  assetUrl('butterfly-orange.webp'),
  assetUrl('butterfly-blue.webp'),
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

// Exact centers of the 3 hand-drawn yellow stars in logo-base.png (1600x929), left to right
const LOGO_STARS = [
  { id: 'star-left', cx: 48.2, cy: 575.2, delay: '0ms' },
  { id: 'star-mid', cx: 772.2, cy: 760.4, delay: '440ms' },
  { id: 'star-right', cx: 1346.0, cy: 231.5, delay: '880ms' },
];

export default function App() {
  const runwayRef = useRef(null);
  const introTimersRef = useRef([]);
  const contactRef = useRef(null);
  // 0: blue bg, 1: logo base, 2: arrowheart emission glow, 3: rainbow sweep, 4: stars twinkle, 5: clouds + butterflies, 6: scroll prompt
  const [introStage, setIntroStage] = useState(0);
  const [progress, setProgress] = useState(0);
  const [contactOpen, setContactOpen] = useState(false);
  const [currentView, setCurrentView] = useState(() =>
    typeof window !== 'undefined' && window.location.hash === '#about' ? 'about' : 'home'
  );
  const [viewport, setViewport] = useState(() => ({
    w: typeof window !== 'undefined' ? window.innerWidth : 1440,
    h: typeof window !== 'undefined' ? window.innerHeight : 900,
  }));

  // Keep view synced with URL hash (#about) for deep links and browser Back/Forward
  useEffect(() => {
    const onHashChange = () => {
      const nextView = window.location.hash === '#about' ? 'about' : 'home';
      setCurrentView(nextView);
      if (nextView === 'about') {
        setContactOpen(false);
        window.scrollTo({ top: 0, behavior: 'auto' });
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const openAboutPage = () => {
    setContactOpen(false);
    if (window.location.hash !== '#about') {
      window.location.hash = '#about';
    } else {
      setCurrentView('about');
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  };

  const goHome = () => {
    clearIntroTimers();
    if (window.location.hash) {
      window.history.pushState(null, '', window.location.pathname + window.location.search);
    }
    setCurrentView('home');
    setIntroStage(6);
    setProgress(1);
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        const runway = runwayRef.current;
        if (runway) {
          window.scrollTo({ top: runway.offsetHeight - window.innerHeight, behavior: 'auto' });
        }
      });
    });
  };

  // Track viewport size for pixel-exact corner docking and responsive layouts
  useEffect(() => {
    const onResize = () => {
      setViewport({ w: window.innerWidth, h: window.innerHeight });
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const clearIntroTimers = () => {
    introTimersRef.current.forEach(clearTimeout);
    introTimersRef.current = [];
  };

  const scheduleIntroSequence = (initialDelay = 0) => {
    clearIntroTimers();
    const schedule = (fn, delay) => {
      introTimersRef.current.push(setTimeout(fn, delay));
    };

    schedule(() => setIntroStage(1), initialDelay + 180);   // Logo base fades in
    schedule(() => setIntroStage(2), initialDelay + 920);   // Emission glow sweeps L -> R across Arrowheart
    schedule(() => setIntroStage(3), initialDelay + 1960);  // Rainbow sweeps L -> R
    schedule(() => setIntroStage(4), initialDelay + 3280);  // Stars individually glow & twinkle once each
    schedule(() => setIntroStage(5), initialDelay + 4580);  // Clouds & butterflies fade in
    schedule(() => setIntroStage(6), initialDelay + 5320);  // Subtle scroll hint appears
  };

  // Preload all artwork then orchestrate the exact intro sequence:
  // 1. Blue background
  // 2. Logo appears first (without rainbow)
  // 3. Rainbow sweeps in smoothly from left to right
  // 4. Clouds & butterflies fade in
  useEffect(() => {
    let cancelled = false;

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
      scheduleIntroSequence(0);
    });

    return () => {
      cancelled = true;
      clearIntroTimers();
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
      src: assetUrl('cloud-1.webp'),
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
      src: assetUrl('cloud-2.webp'),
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
      src: assetUrl('cloud-3.webp'),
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
      src: assetUrl('cloud-4.webp'),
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

  // Close Contact dropdown when scrolling away, clicking outside, or pressing Escape
  useEffect(() => {
    if (!navReady && contactOpen) {
      setContactOpen(false);
    }
  }, [navReady, contactOpen]);

  useEffect(() => {
    if (!contactOpen) return;
    const onPointerDown = (e) => {
      if (contactRef.current && !contactRef.current.contains(e.target)) {
        setContactOpen(false);
      }
    };
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setContactOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [contactOpen]);

  const navButterflies = [
    {
      id: 'pink',
      label: 'About',
      href: '#about',
      src: assetUrl('butterfly-pink.webp'),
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
      href: SHOPIFY_STORE_URL,
      src: assetUrl('butterfly-blue.webp'),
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
      src: assetUrl('butterfly-yellow.webp'),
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
    introStage >= 2 ? 'glow-in' : '',
    introStage >= 3 ? 'rainbow-in' : '',
    introStage >= 4 ? 'stars-in' : '',
    introStage >= 5 ? 'assets-in' : '',
    introStage >= 6 ? 'prompt-in' : '',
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

  const replaySplash = () => {
    if (progress < 0.35) return;
    clearIntroTimers();
    setIntroStage(0);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    scheduleIntroSequence(1150);
  };

  if (currentView === 'about') {
    return <AboutPage onBack={goHome} shopUrl={SHOPIFY_STORE_URL} />;
  }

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
          onClick={replaySplash}
          role={progress > 0.6 ? 'button' : undefined}
          tabIndex={progress > 0.6 ? 0 : undefined}
          aria-label="Arrowheart Studios"
          onKeyDown={(e) => {
            if (progress > 0.6 && (e.key === 'Enter' || e.key === ' ')) {
              e.preventDefault();
              replaySplash();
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
                href={assetUrl('logo-rainbow.webp')}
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
              src={assetUrl('logo-base.webp')}
              alt="Arrowheart Studios"
              draggable="false"
            />

            {/* Layer 3 (overlay): Pre-rainbow Arrowheart emission/glow sweep + post-rainbow individual star twinkles */}
            <svg
              className="logo-fx-svg"
              viewBox="0 0 1600 929"
              xmlns="http://www.w3.org/2000/svg"
              aria-hidden="true"
            >
              <defs>
                {/* Exact alpha mask of the 'Arrowheart' lettering */}
                <mask
                  id="wordmark-alpha-mask"
                  maskUnits="userSpaceOnUse"
                  x="0"
                  y="0"
                  width="1600"
                  height="929"
                >
                  <image
                    href={assetUrl('logo-wordmark-mask.webp')}
                    x="0"
                    y="0"
                    width="1600"
                    height="929"
                  />
                </mask>

                {/* Soft tilted luminous band for the left-to-right emission sweep */}
                <linearGradient id="arrowheart-emission-grad" x1="0%" y1="0%" x2="100%" y2="14%">
                  <stop offset="0%" stopColor="#fff7e8" stopOpacity="0" />
                  <stop offset="28%" stopColor="#ffdbf0" stopOpacity="0.45" />
                  <stop offset="50%" stopColor="#fffdf4" stopOpacity="0.96" />
                  <stop offset="72%" stopColor="#ffe0c2" stopOpacity="0.48" />
                  <stop offset="100%" stopColor="#fff7e8" stopOpacity="0" />
                </linearGradient>

                {/* Atmospheric outer bloom blur for genuine light emission */}
                <filter
                  id="emission-bloom-filter"
                  x="-20%"
                  y="-30%"
                  width="140%"
                  height="160%"
                >
                  <feGaussianBlur stdDeviation="24" />
                </filter>

                {/* Warm golden radial halo & core gradients for individual star twinkles */}
                <radialGradient id="star-halo-grad" cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor="#fffbe0" stopOpacity="0.95" />
                  <stop offset="38%" stopColor="#ffe57f" stopOpacity="0.62" />
                  <stop offset="72%" stopColor="#ffd25a" stopOpacity="0.18" />
                  <stop offset="100%" stopColor="#ffd25a" stopOpacity="0" />
                </radialGradient>

                <radialGradient id="star-core-grad" cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor="#ffffff" stopOpacity="1" />
                  <stop offset="55%" stopColor="#fff6bd" stopOpacity="0.72" />
                  <stop offset="100%" stopColor="#ffe066" stopOpacity="0" />
                </radialGradient>
              </defs>

              {/* Outer atmospheric emission halo radiating off Arrowheart letters */}
              <g filter="url(#emission-bloom-filter)" className="emission-outer-layer">
                <g mask="url(#wordmark-alpha-mask)">
                  <g className="emission-sweep-beam">
                    <rect
                      x="-460"
                      y="340"
                      width="440"
                      height="540"
                      fill="url(#arrowheart-emission-grad)"
                    />
                  </g>
                </g>
              </g>

              {/* Crisp luminous core sheen gliding inside Arrowheart letters */}
              <g mask="url(#wordmark-alpha-mask)" className="emission-inner-layer">
                <g className="emission-sweep-beam">
                  <rect
                    x="-460"
                    y="340"
                    width="440"
                    height="540"
                    fill="url(#arrowheart-emission-grad)"
                  />
                </g>
              </g>

              {/* Individual star glow & twinkle (fires once each, left -> right, after rainbow) */}
              {LOGO_STARS.map((star) => (
                <g key={star.id} transform={`translate(${star.cx}, ${star.cy})`}>
                  <g
                    className="star-twinkle-group"
                    style={{ '--star-delay': star.delay }}
                  >
                    <circle
                      className="star-halo"
                      r="86"
                      fill="url(#star-halo-grad)"
                    />
                    <circle
                      className="star-core"
                      r="36"
                      fill="url(#star-core-grad)"
                    />
                    {/* Crisp 4-point retro sparkle glint */}
                    <path
                      className="star-sparkle"
                      d="M 0 -64 Q 5 -5 64 0 Q 5 5 0 64 Q -5 5 -64 0 Q -5 -5 0 -64 Z"
                      fill="#fffef2"
                    />
                    {/* Subtle diagonal secondary glint */}
                    <path
                      className="star-sparkle-sub"
                      d="M 0 -30 Q 2.5 -2.5 30 0 Q 2.5 2.5 0 30 Q -2.5 2.5 -30 0 Q -2.5 -2.5 0 -30 Z"
                      fill="#fff6c4"
                    />
                  </g>
                </g>
              ))}
            </svg>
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
                src={assetUrl('butterfly-orange.webp')}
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
          const isContact = bf.id === 'yellow';
          const isAbout = bf.id === 'pink';
          const InteractiveTag = bf.href ? 'a' : isContact ? 'button' : 'div';

          return (
            <div
              key={bf.id}
              ref={isContact ? contactRef : undefined}
              className={`butterfly-anchor ${isContact && contactOpen ? 'is-contact-open' : ''}`}
              style={{
                width: `${bf.width}px`,
                zIndex: isContact && contactOpen ? 45 : bf.zIndex,
                transform: `translate3d(${pos.x}px, ${pos.y}px, 0) translate3d(-50%, -50%, 0) scale(${scale})`,
              }}
            >
              <div className="butterfly-fade" style={{ transitionDelay: bf.fadeDelay }}>
                <InteractiveTag
                  className={`butterfly-interactive ${navReady ? 'is-nav-ready' : ''} ${
                    isContact && contactOpen ? 'is-active' : ''
                  }`}
                  aria-label={bf.label}
                  {...(bf.href
                    ? {
                        href: bf.href,
                        tabIndex: navReady ? 0 : -1,
                        onClick: (e) => {
                          if (!navReady) {
                            e.preventDefault();
                            return;
                          }
                          if (isAbout) {
                            e.preventDefault();
                            openAboutPage();
                          }
                        },
                      }
                    : isContact
                    ? {
                        type: 'button',
                        tabIndex: navReady ? 0 : -1,
                        'aria-expanded': contactOpen,
                        'aria-haspopup': 'menu',
                        onClick: () => {
                          if (navReady) setContactOpen((open) => !open);
                        },
                      }
                    : {})}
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
                </InteractiveTag>

                {isContact && (
                  <div
                    className={`contact-dropdown ${contactOpen && navReady ? 'is-open' : ''}`}
                    role="menu"
                    aria-label="Contact links"
                    aria-hidden={!(contactOpen && navReady)}
                  >
                    {CONTACT_LINKS.map((item) => {
                      const isExternal = item.href.startsWith('http');
                      return (
                        <a
                          key={item.id}
                          href={item.href}
                          {...(isExternal
                            ? { target: '_blank', rel: 'noopener noreferrer' }
                            : {})}
                          role="menuitem"
                          tabIndex={contactOpen && navReady ? 0 : -1}
                          className="contact-dropdown-link"
                          onClick={() => setContactOpen(false)}
                        >
                          <span className="contact-icon" aria-hidden="true">
                            {item.id === 'email' ? (
                              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                                <rect x="2.5" y="4.5" width="19" height="15" rx="3" />
                                <path d="M3.5 6.5 12 13l8.5-6.5" />
                              </svg>
                            ) : item.id === 'instagram' ? (
                              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                                <rect x="2.5" y="2.5" width="19" height="19" rx="5.5" />
                                <circle cx="12" cy="12" r="4.2" />
                                <circle cx="17.4" cy="6.6" r="1" fill="currentColor" stroke="none" />
                              </svg>
                            ) : (
                              <svg viewBox="0 0 24 24" fill="currentColor">
                                <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64 2.93 2.93 0 0 1 .88.13V9.4a6.84 6.84 0 0 0-1-.05A6.33 6.33 0 0 0 5 20.1a6.34 6.34 0 0 0 10.86-4.43v-7a8.16 8.16 0 0 0 4.77 1.52v-3.4a4.85 4.85 0 0 1-1-.1z" />
                              </svg>
                            )}
                          </span>
                          <span className="contact-link-text">
                            <span className="contact-platform">{item.label}</span>
                            <span className="contact-handle">{item.handle}</span>
                          </span>
                        </a>
                      );
                    })}
                  </div>
                )}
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
