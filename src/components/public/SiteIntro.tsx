'use client';

import {useEffect, useState} from 'react';
import Image from 'next/image';

const INTRO_MS = 5000;
const REDUCED_MS = 2200;
const FADE_MS = 500;

/**
 * First-visit loading intro: a 5 second coffee-brewing video with the café
 * brand. It mounts once per full page load and then removes itself. A Skip
 * button and a CSS auto-hide keep the page usable if JavaScript is slow.
 */
export function SiteIntro() {
  const [leaving, setLeaving] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const hold = reduce ? REDUCED_MS : INTRO_MS;
    const previousOverflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    window.scrollTo(0, 0);

    const leaveTimer = window.setTimeout(() => setLeaving(true), hold);
    const doneTimer = window.setTimeout(() => setDone(true), hold + FADE_MS + 50);

    return () => {
      window.clearTimeout(leaveTimer);
      window.clearTimeout(doneTimer);
      document.documentElement.style.overflow = previousOverflow;
    };
  }, []);

  // Always release the scroll lock once the intro has gone, including Skip.
  useEffect(() => {
    if (!done) return;
    document.documentElement.style.overflow = '';
  }, [done]);

  if (done) return null;

  function skip() {
    setLeaving(true);
    window.setTimeout(() => setDone(true), FADE_MS);
  }

  return (
    <div
      className={`site-intro ${leaving ? 'is-leaving' : ''}`}
      role="status"
      aria-live="polite"
      aria-label="Loading The Coffee Bean"
    >
      <video
        className="site-intro-video"
        autoPlay
        muted
        loop
        playsInline
        preload="auto"
        poster="/videos/coffee-brew-poster.jpg"
        aria-hidden="true"
        tabIndex={-1}
      >
        <source src="/videos/coffee-brew.mp4" type="video/mp4" />
      </video>
      <div className="site-intro-inner">
        <Image src="/logo-mark.svg" alt="" width={64} height={64} className="site-intro-logo" priority />
        <p className="site-intro-brand">The Coffee Bean</p>
        <span className="site-intro-tag">Borivali West · Mumbai</span>
        <p className="site-intro-line">Freshly brewed coffee, comforting plates and a seat that feels like yours.</p>
        <div className="site-intro-bar" aria-hidden="true">
          <span />
        </div>
        <p className="site-intro-pct">Brewing something good…</p>
      </div>
      <button type="button" className="site-intro-skip" onClick={skip}>
        Skip intro
      </button>
    </div>
  );
}
