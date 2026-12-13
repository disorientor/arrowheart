import React, { useEffect, useState } from 'react';

const assetUrl = (file) => `${import.meta.env.BASE_URL}assets/${file}`;

const ABOUT_PHOTOS = [
  {
    id: 'arrowheart-12',
    src: assetUrl('about-1.webp'),
    alt: 'Natalie wearing a light blue beret and dress framed by a heart-shaped cloud backdrop',
  },
  {
    id: 'purple-roses',
    src: assetUrl('about-2.webp'),
    alt: 'Natalie holding bright pink roses in front of purple drapery',
  },
  {
    id: 'red-bow',
    src: assetUrl('about-3.webp'),
    alt: 'Natalie seated on a red couch wearing a red bow dress beneath framed artwork',
  },
];

const SLIDE_INTERVAL_MS = 4500;

export default function AboutPage({ onBack, shopUrl }) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [reducedMotion, setReducedMotion] = useState(() =>
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (e) => setReducedMotion(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    if (reducedMotion) return;
    const timer = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % ABOUT_PHOTOS.length);
    }, SLIDE_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [reducedMotion]);

  return (
    <main className="about-page" aria-label="About Arrowheart Studios">
      {/* Subtle drifting clouds for visual cohesion with home stage */}
      <img
        className="about-cloud about-cloud-1"
        src={assetUrl('cloud-1.webp')}
        alt=""
        draggable="false"
        aria-hidden="true"
      />
      <img
        className="about-cloud about-cloud-2"
        src={assetUrl('cloud-2.webp')}
        alt=""
        draggable="false"
        aria-hidden="true"
      />
      <img
        className="about-cloud about-cloud-3"
        src={assetUrl('cloud-3.webp')}
        alt=""
        draggable="false"
        aria-hidden="true"
      />

      <header className="about-header">
        <button type="button" className="about-back-btn" onClick={onBack}>
          <span aria-hidden="true">←</span>
          <span>Back</span>
        </button>

        <button
          type="button"
          className="about-logo-btn"
          onClick={onBack}
          aria-label="Arrowheart Studios home"
        >
          <img
            src={assetUrl('logo-rainbow.webp')}
            alt=""
            className="about-logo-rainbow"
            draggable="false"
          />
          <img
            src={assetUrl('logo-base.webp')}
            alt="Arrowheart Studios"
            className="about-logo-base"
            draggable="false"
          />
        </button>
      </header>

      <section className="about-content">
        <div className="about-photo-column">
          <div
            className="about-slideshow"
            role="region"
            aria-roledescription="carousel"
            aria-label="Photos of Natalie from Arrowheart Studios"
          >
            {ABOUT_PHOTOS.map((photo, index) => (
              <img
                key={photo.id}
                src={photo.src}
                alt={photo.alt}
                className={`about-slide-img ${index === activeIndex ? 'is-active' : ''}`}
                aria-hidden={index !== activeIndex}
                draggable="false"
              />
            ))}
          </div>

          <div className="about-dots" role="tablist" aria-label="Choose photo">
            {ABOUT_PHOTOS.map((photo, index) => (
              <button
                key={photo.id}
                type="button"
                role="tab"
                aria-selected={index === activeIndex}
                aria-label={`Show photo ${index + 1} of ${ABOUT_PHOTOS.length}`}
                className={`about-dot ${index === activeIndex ? 'is-active' : ''}`}
                onClick={() => setActiveIndex(index)}
              />
            ))}
          </div>
        </div>

        <article className="about-text-column">
          <h1 className="about-heading">About</h1>

          <p className="about-copy">
            Arrowheart Studios is run by Natalie- a digital artist from Boorloo Western Australia.
            <br />
            Natalie creates art that focuses on radical optimism, introspection and relief from
            emotional heaviness through a vibrant colour palette and playful imagery.
          </p>

          <p className="about-copy">
            Natalie’s goal is to create art that will make people feel connected to themselves, to
            make people feel passionate about being alive, to help people express their feelings
            without shame, to find meaning in the human experience and to give people the courage
            to wear their heart on their sleeve.
          </p>

          <div className="about-actions">
            <a href={shopUrl} className="about-action-primary">
              Visit Shop
            </a>
            <button type="button" className="about-action-secondary" onClick={onBack}>
              Return Home
            </button>
          </div>
        </article>
      </section>
    </main>
  );
}
