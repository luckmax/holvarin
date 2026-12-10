/* Holvarin motion layer.
   Built on GSAP 3 (ScrollTrigger, SplitText; gsap.com standard no-charge licence) and Lenis (MIT,
   darkroomengineering). The decrypt, spotlight and rolling-digit effects are vanilla ports of ideas from
   React Bits by David Haz (MIT + Commons Clause): DecryptedText, SpotlightCard, Counter.
   <html data-hfx="a|b|c"> picks the level:
     a  calm:      smooth scroll, the headline rises line by line, the countdown digits roll
     b  precise:   a + the CVE decrypts, cards carry a cursor spotlight
     c  cinematic: b + section headings rise as they arrive, the alert card eases back as you scroll on
   Nothing runs under prefers-reduced-motion. */
(() => {
  const root = document.documentElement;
  const level = { a: 1, b: 2, c: 3 }[root.dataset.hfx] || 0;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  if (!level || reduced || !window.gsap) { root.classList.add('fx-off'); return; }
  const { gsap } = window;
  gsap.registerPlugin(ScrollTrigger, SplitText);

  /* 1. Lenis smooth scroll, driven by GSAP's ticker so ScrollTrigger and Lenis share one clock */
  const lenis = new Lenis({ lerp: 0.11, anchors: { offset: -72 }, autoRaf: false });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add(t => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
  window.holvarinLenis = lenis;

  /* 2. hero entrance: kicker, then the headline line by line from under a mask, then lead, buttons, card */
  const hero = document.querySelector('.hero');
  const go = () => {
    const h1 = hero.querySelector('h1');
    const split = SplitText.create(h1, { type: 'lines', mask: 'lines', linesClass: 'fx-line' });
    const tl = gsap.timeline({ defaults: { ease: 'power3.out' } });
    tl.from(hero.querySelector('.hero__kicker'), { y: 12, autoAlpha: 0, duration: 0.6 })
      .from(split.lines, { yPercent: 105, duration: 0.9, stagger: 0.09 }, '-=0.35')
      .from(hero.querySelectorAll('.hero__lead, .btn-row'), { y: 16, autoAlpha: 0, duration: 0.7, stagger: 0.08 }, '-=0.55')
      .from(hero.querySelector('.alert'), { y: 28, autoAlpha: 0, scale: 0.98, duration: 1 }, 0.25)
      .from(hero.querySelector('.ly-float'), { y: 16, autoAlpha: 0, duration: 0.7 }, 0.9);
    root.classList.add('fx-ready');
  };
  (document.fonts ? document.fonts.ready : Promise.resolve()).then(go);

  /* 3. rolling countdown digits (Counter idea): each digit is a column 0-9 that slides to its value */
  const cd = document.getElementById('cd');
  if (cd) {
    const cols = [];
    const build = str => {
      cd.textContent = '';
      cd.classList.add('fx-roll');
      [...str].forEach(ch => {
        if (/\d/.test(ch)) {
          const col = document.createElement('span'); col.className = 'fx-digit';
          const strip = document.createElement('span'); strip.className = 'fx-strip';
          strip.textContent = '0123456789'.split('').join('\n');
          col.append(strip); cd.append(col); cols.push(strip);
        } else { const s = document.createElement('span'); s.className = 'fx-sep'; s.textContent = ch; cd.append(s); cols.push(null); }
      });
    };
    cd.__roll = str => {
      if (!cols.length) build(str);
      [...str].forEach((ch, i) => { const s = cols[i]; if (s) s.style.transform = `translateY(${-Number(ch)}em)`; });
    };
    cd.__roll(cd.textContent.trim());
  }

  if (level >= 2) {
    /* 4. decrypt (DecryptedText idea): the CVE line resolves from scrambled glyphs, left to right */
    const glyphs = 'ABCDEF0123456789#%&$';
    const decrypt = (el, delay = 0) => {
      const text = el.textContent; const n = text.length; let frame = 0;
      el.setAttribute('aria-label', text);
      const total = 26;
      setTimeout(() => {
        const tick = () => {
          frame++;
          const done = Math.floor((frame / total) * n);
          el.textContent = [...text].map((c, i) => (i < done || c === ' ' || c === '-' || c === '.') ? c : glyphs[(Math.random() * glyphs.length) | 0]).join('');
          if (frame < total) requestAnimationFrame(tick); else el.textContent = text;
        };
        tick();
      }, delay);
    };
    const cve = document.querySelector('.alert__cve');
    if (cve) decrypt(cve, 900);
    document.querySelectorAll('.draft dd').forEach(dd => {
      if (!/CVE|libwebp|3\.2/.test(dd.textContent)) return;
      ScrollTrigger.create({ trigger: dd, start: 'top 85%', once: true, onEnter: () => decrypt(dd) });
    });

    /* 5. cursor spotlight (SpotlightCard idea) on the service panels, the drafts and the form */
    if (fine) document.querySelectorAll('#service .panel, #start .panel, #rules .panel, .draft, .alert').forEach(el => {
      el.classList.add('fx-spot');
      el.addEventListener('pointermove', e => {
        const r = el.getBoundingClientRect();
        el.style.setProperty('--fx-x', `${e.clientX - r.left}px`);
        el.style.setProperty('--fx-y', `${e.clientY - r.top}px`);
      });
    });
  }

  if (level >= 3) {
    /* 6. section headings rise word by word as they arrive (once), never hiding text for long */
    document.querySelectorAll('main > section:not(.hero):not([data-moment]) h2').forEach(h2 => {
      const s = SplitText.create(h2, { type: 'words', mask: 'words' });
      gsap.from(s.words, { yPercent: 100, duration: 0.8, ease: 'power3.out', stagger: 0.04,
        scrollTrigger: { trigger: h2, start: 'top 88%', once: true } });
    });
    /* 7. the service cards settle in, a short stagger per row */
    gsap.utils.toArray('#service .grid').forEach(row => {
      gsap.from(row.querySelectorAll('.card'), { y: 32, autoAlpha: 0, duration: 0.9, ease: 'power3.out', stagger: 0.12,
        scrollTrigger: { trigger: row, start: 'top 82%', once: true } });
    });
    /* 8. the alert card eases back and the float card drifts as the hero scrolls away */
    const card = document.querySelector('.hero .alert');
    if (card) gsap.to(card, { scale: 0.94, y: 40, ease: 'none', scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: true } });
    const fl = document.querySelector('.hero .ly-float');
    if (fl) gsap.to(fl, { y: -30, ease: 'none', scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: true } });
  }
})();
