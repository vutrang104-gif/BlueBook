import { useLayoutEffect, useRef } from 'react';
import { ArrowDown, ArrowRight } from 'lucide-react';
import gsap from 'gsap';
import { Observer } from 'gsap/Observer';
import { AliceBook, PromoRotor } from './PromoRotor';
import { ALICE_CAMPAIGN, PROMO_CAMPAIGNS } from './campaigns';
import type { PublicCampaign } from '../../types/campaign';
import { ProductLaunchActions } from './ProductLaunchActions';

gsap.registerPlugin(Observer);

const scrollTo = (selector: string) => document.querySelector(selector)?.scrollIntoView({ behavior: 'smooth' });

export function CinematicHome({ campaign, placementStatus }: { campaign: PublicCampaign | null; placementStatus: 'loading' | 'active' | 'none' | 'error' }) {
  const alice = Boolean(campaign);
  const root = useRef<HTMLElement>(null);
  const introRevealed = useRef(false);
  const navigateToState = useRef<(state: number) => void>(() => undefined);

  useLayoutEffect(() => {
    const element = root.current;
    if (!element) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    element.dataset.cinematicState = '0';
    element.dataset.cinematicActive = 'false';
    element.dataset.cinematicVisible = 'false';
    const context = gsap.context(() => {
      if (reduced) {
        gsap.set(['.cinematic-scene', '.story-copy', '.story-book-shell'], { clearProps: 'all' });
        gsap.set('.scene-one h1 .hero-mask', { overflow: 'visible' });
        navigateToState.current = state => scrollTo(alice ? ['.scene-one', '.scene-two', '.scene-three'][state] : '#books');
        return;
      }

      if (!introRevealed.current) {
        introRevealed.current = true;
        gsap.from('.hero-reveal', {
          yPercent: 105,
          duration: .68,
          stagger: .055,
          ease: 'power3.out',
          onComplete: () => {
            gsap.set('.scene-one h1 .hero-mask', { overflow: 'visible' });
            gsap.set('.scene-one h1 .hero-reveal', { clearProps: 'transform' });
          },
        });
        gsap.from('.brand-book-object', { scale: .76, z: -280, rotateX: 11, rotateY: -22, opacity: 0, duration: .82, ease: 'power3.out' });
        gsap.from('.brand-book-page', { rotateY: 0, duration: .7, stagger: .045, delay: .12, ease: 'power2.out' });
      }
      const compactStage = window.matchMedia('(max-width: 600px)').matches;
      const idleTween = gsap.timeline({ repeat: -1, yoyo: true, delay: 1.05, defaults: { ease: 'sine.inOut' } })
        .to('.brand-book-wrap', { y: -8, rotationZ: .18, duration: 4.6 }, 0)
        .to('.brand-world-aura', { scale: 1.045, opacity: compactStage ? .38 : .58, duration: 4.6 }, 0)
        .to('.brand-world-stars', { y: -5, opacity: compactStage ? .48 : .82, duration: 3.8 }, .25)
        .to('.page-three', { rotateY: -9, duration: 4.4 }, 0)
        .to('.page-two', { rotateY: -21, duration: 4.4 }, 0)
        .to('.page-one', { rotateY: -34, duration: 4.4 }, 0);

      const siteHeader = document.querySelector('.site-header');
      // Native snap/focus restoration can settle a few pixels into the hero after an async placement fetch.
      // Treat the area covered by the existing header as the opening, without changing its geometry or animation timing.
      const openingTolerance = Math.max(2, (siteHeader?.querySelector('.header-inner')?.getBoundingClientRect().bottom ?? 0) + 2);
      const atOpening = () => window.scrollY <= element.offsetTop + openingTolerance;
      const sceneCoversHeader = () => {
        const edge = siteHeader?.querySelector('.header-inner')?.getBoundingClientRect().bottom ?? 0;
        const bounds = element.getBoundingClientRect();
        return bounds.top <= edge && bounds.bottom > edge;
      };
      const syncHeaderScene = () => { element.dataset.cinematicVisible = String(sceneCoversHeader()); };
      const featuredNavButton = siteHeader?.querySelector<HTMLAnchorElement>('nav a[href="/#featured-stage"]');
      const status = element.querySelector<HTMLElement>('.cinematic-sr-status');
      siteHeader?.classList.remove('header-on-paper');
      if (!alice) {
        // The opening is a standalone hero: native scrolling, no Alice timelines or input interception.
        navigateToState.current = () => scrollTo('#books');
        return;
      }

      const introToFeatured = gsap.timeline({ paused: true })
        .to('.scene-one-copy', { y: -68, opacity: 0, duration: .2, ease: 'power3.in' }, 0)
        .to('.brand-book-object', { scale: .64, rotateY: -30, rotateX: 4, z: -440, opacity: 0, duration: .29, ease: 'power2.in' }, 0)
        .to('.scene-one', { autoAlpha: 0, duration: .15 }, .17)
        .fromTo('.scene-two', { autoAlpha: 0 }, { autoAlpha: 1, duration: .2 }, .16)
        .fromTo('.promo-atmosphere, .promo-heading, .promo-caption', { opacity: 0, y: 16 }, { opacity: 1, y: 0, stagger: .03, duration: .3, ease: 'power2.out' }, .23)
        .fromTo('.promo-installation', { z: -420, scale: .7, opacity: 0 }, { z: 0, scale: 1, opacity: 1, duration: .61, ease: 'power3.out' }, .2)
        .fromTo('.promo-rotor', { rotateY: compactStage ? -68 : -94, rotateX: compactStage ? -2 : -4 }, { rotateY: 0, rotateX: 0, duration: compactStage ? .72 : .86, ease: 'power2.inOut' }, .18)
        .fromTo('.alice-shared-book', { x: compactStage ? -138 : -270, z: -40, rotateY: compactStage ? -68 : -94, scale: .8, opacity: 0 }, { x: 0, z: 72, rotateY: -5, scale: 1, opacity: 1, duration: compactStage ? .72 : .86, ease: 'power2.inOut' }, .18);

      const featuredToStory = gsap.timeline({ paused: true })
        .to('.promo-face:not(.promo-face-alice), .promo-axis, .promo-floor', { opacity: 0, z: -220, duration: .36, ease: 'power2.inOut' }, 0)
        .to('.promo-heading, .promo-caption, .promo-atmosphere', { opacity: 0, y: -18, duration: .28, ease: 'power2.in' }, .04)
        .to('.promo-face-alice', { z: compactStage ? 70 : 130, scale: 1.05, duration: .34, ease: 'power2.inOut' }, .02)
        .to('.alice-shared-book', { z: compactStage ? 120 : 190, scale: compactStage ? .94 : 1.12, duration: .25, ease: 'power2.out' }, 0)
        .fromTo('.scene-three', { autoAlpha: 0 }, { autoAlpha: 1, duration: .01 }, .16)
        .fromTo('.alice-world-reveal', {
          clipPath: `circle(${compactStage ? 8 : 7}vmin at 50% 51%)`,
        }, {
          clipPath: 'circle(110vmax at 50% 51%)',
          duration: .62,
          ease: 'power2.inOut',
        }, .16)
        .fromTo('.alice-cover-portal', { scale: .48, rotate: -4, opacity: 0 }, { scale: compactStage ? 3.8 : 5.8, rotate: 3, opacity: .72, duration: .48, ease: 'power2.in' }, .14)
        .to('.alice-cover-portal', { opacity: 0, duration: .18, ease: 'power1.out' }, .46)
        .fromTo('.alice-page-wing', { rotateY: 0, scaleX: .86, opacity: .85 }, { rotateY: (index: number) => index ? 74 : -74, scaleX: 1.45, opacity: 0, stagger: .025, duration: .36, ease: 'power2.in' }, .17)
        .to('.alice-shared-book', { x: compactStage ? '-17vw' : '-25vw', y: compactStage ? '-18vh' : '9vh', z: 90, scale: compactStage ? .83 : 1.35, rotateY: -7, duration: .5, ease: 'power2.inOut' }, .17)
        .to('.promo-face-alice, .promo-installation', { opacity: 0, duration: .16 }, .4)
        .fromTo('.alice-world-title', { xPercent: -6, opacity: 0 }, { xPercent: 0, opacity: 1, duration: .38, ease: 'power2.out' }, .38)
        .fromTo('.alice-watch', { scale: .82, rotate: -7, opacity: 0 }, { scale: 1, rotate: 0, opacity: 1, duration: .38, ease: 'power2.out' }, .4)
        .fromTo('.alice-world-copy > *', { y: 20, opacity: 0 }, { y: 0, opacity: 1, stagger: .025, duration: .28, ease: 'power2.out' }, .43)
        .to('.scene-two', { autoAlpha: 0, duration: .16 }, .53);

      const exitToContent = gsap.timeline({ paused: true })
        .fromTo('.alice-page-exit', { scaleX: .05, scaleY: .88, rotateY: -84, x: 0, opacity: 0 }, { scaleX: 7.2, scaleY: 2.5, rotateY: 0, x: '-24vw', opacity: 1, duration: .46, ease: 'power3.inOut' }, 0)
        .to('.alice-world-layout, .alice-world-title, .alice-watch, .alice-shared-book', { opacity: 0, duration: .18, ease: 'power2.in' }, .28);

      const transitions = [introToFeatured, featuredToStory];
      let currentStateIndex = 0;
      let targetStateIndex = 0;
      let isAnimating = false;
      let cinematicInputEnabled = atOpening();
      let gestureReady = true;
      let gestureStopped = true;
      let gestureDelta = 0;
      let activeInput: 'gesture' | 'keyboard' = 'gesture';
      let returnPrepared = false;
      let pendingScrollState: number | null = null;
      let exitReset: gsap.core.Tween | undefined;
      let gestureRearm: gsap.core.Tween | undefined;

      const stateNames = ['Giới thiệu BlueBook', 'BlueBook giới thiệu Alice', 'Thế giới Alice'];
      const updateStableState = (state: number) => {
        currentStateIndex = state;
        targetStateIndex = state;
        element.dataset.cinematicState = String(state);
        element.style.setProperty('--cinematic-progress', String((state + 1) / stateNames.length));
        if (status) status.textContent = `Chương ${state + 1} trên ${stateNames.length}: ${stateNames[state]}`;
        idleTween.paused(state !== 0);
      };

      const setImmediateState = (state: number) => {
        introToFeatured.progress(state >= 1 ? 1 : 0, true).pause();
        featuredToStory.progress(state >= 2 ? 1 : 0, true).pause();
        exitToContent.progress(0, true).pause();
        updateStableState(state);
      };

      const enableCinematicInput = () => {
        if (cinematicInputEnabled) return;
        cinematicInputEnabled = true;
        element.dataset.cinematicActive = 'true';
        siteHeader?.classList.remove('header-on-paper');
        observer.enable();
      };

      const disableCinematicInput = () => {
        if (!cinematicInputEnabled) return;
        cinematicInputEnabled = false;
        element.dataset.cinematicActive = 'false';
        observer.disable();
      };

      const rearmGesture = () => {
        gestureRearm?.kill();
        gestureRearm = gsap.delayedCall(.22, () => {
          if (!isAnimating && gestureStopped) gestureReady = true;
        });
      };

      const finishTransition = (state: number) => {
        isAnimating = false;
        updateStableState(state);
        if (activeInput === 'keyboard') gestureReady = true;
        else if (gestureStopped) rearmGesture();
      };

      const playAdjacentTransition = (nextState: number, input: 'gesture' | 'keyboard') => {
        if (isAnimating || nextState === currentStateIndex || nextState < 0 || nextState >= stateNames.length) return;
        const forward = nextState > currentStateIndex;
        const transition = forward ? transitions[currentStateIndex] : transitions[nextState];
        if (!transition || Math.abs(nextState - currentStateIndex) !== 1) return;
        isAnimating = true;
        activeInput = input;
        targetStateIndex = nextState;
        element.dataset.cinematicState = `to-${nextState}`;
        if (status) status.textContent = `Đang chuyển đến chương ${targetStateIndex + 1}: ${stateNames[targetStateIndex]}`;
        idleTween.pause();
        gsap.to(element, { '--cinematic-progress': (nextState + 1) / stateNames.length, duration: transition.duration(), ease: 'none', overwrite: true });
        transition.eventCallback(forward ? 'onComplete' : 'onReverseComplete', () => finishTransition(nextState));
        forward ? transition.play() : transition.reverse();
      };

      const releaseToContent = (input: 'gesture' | 'keyboard') => {
        if (isAnimating) return;
        isAnimating = true;
        activeInput = input;
        idleTween.pause();
        returnPrepared = true;
        window.scrollTo({ top: element.offsetTop + element.offsetHeight, behavior: 'smooth' });
        exitToContent.eventCallback('onComplete', () => {
          isAnimating = false;
          disableCinematicInput();
          siteHeader?.classList.add('header-on-paper');
          exitReset?.kill();
          exitReset = gsap.delayedCall(.8, () => exitToContent.progress(0, true).pause());
        }).play(0);
      };

      const requestDirection = (direction: -1 | 1, input: 'gesture' | 'keyboard') => {
        if (!cinematicInputEnabled || isAnimating) return;
        if (direction > 0 && currentStateIndex === stateNames.length - 1) {
          releaseToContent(input);
          return;
        }
        playAdjacentTransition(currentStateIndex + direction, input);
      };

      const handleGesture = (direction: -1 | 1) => {
        gestureRearm?.kill();
        gestureStopped = false;
        if (!gestureReady || isAnimating) return;
        gestureReady = false;
        requestDirection(direction, 'gesture');
      };

      Observer.getById('bluebook-cinematic-observer')?.kill();
      const observer = Observer.create({
        id: 'bluebook-cinematic-observer',
        target: window,
        type: 'wheel,touch,pointer',
        tolerance: 1,
        dragMinimum: 24,
        preventDefault: true,
        allowClicks: true,
        lockAxis: true,
        onChangeY: self => {
          const wheelInput = self.event?.type === 'wheel';
          const normalizedDelta = self.deltaY * (wheelInput ? 1 : -1);
          if (gestureDelta && Math.sign(normalizedDelta) !== Math.sign(gestureDelta)) gestureDelta = 0;
          gestureDelta += normalizedDelta;
          if (Math.abs(gestureDelta) < 40) return;
          const direction = gestureDelta > 0 ? 1 : -1;
          gestureDelta = 0;
          handleGesture(direction);
        },
        onStopDelay: .2,
        onStop: () => {
          gestureDelta = 0;
          gestureStopped = true;
          if (!isAnimating) rearmGesture();
        },
      });

      navigateToState.current = state => {
        if (state < 0 || state >= stateNames.length) return;
        if (!atOpening()) {
          setImmediateState(state);
          pendingScrollState = state;
          returnPrepared = false;
          window.scrollTo({ top: element.offsetTop, behavior: 'smooth' });
          return;
        }
        playAdjacentTransition(state, 'keyboard');
      };

      const onKeyDown = (event: KeyboardEvent) => {
        if (!cinematicInputEnabled || event.repeat || event.altKey || event.ctrlKey || event.metaKey) return;
        const target = event.target as HTMLElement | null;
        if (target?.matches('input, textarea, select, [contenteditable="true"]')) return;
        if (event.key === 'ArrowDown' || event.key === 'PageDown') {
          event.preventDefault();
          requestDirection(1, 'keyboard');
        } else if (event.key === 'ArrowUp' || event.key === 'PageUp') {
          event.preventDefault();
          requestDirection(-1, 'keyboard');
        }
      };

      const onFeaturedNavClick = () => navigateToState.current(1);

      const onScroll = () => {
        syncHeaderScene();
        const atCinematicTop = atOpening();
        if (atCinematicTop && !cinematicInputEnabled && !isAnimating) {
          if (pendingScrollState !== null) setImmediateState(pendingScrollState);
          else if (returnPrepared) setImmediateState(stateNames.length - 1);
          pendingScrollState = null;
          returnPrepared = false;
          gestureReady = true;
          gestureStopped = true;
          enableCinematicInput();
        } else if (!atCinematicTop && cinematicInputEnabled && !isAnimating) {
          disableCinematicInput();
        }
        if (!cinematicInputEnabled && !returnPrepared && pendingScrollState === null && !sceneCoversHeader()) {
          setImmediateState(stateNames.length - 1);
          returnPrepared = true;
          siteHeader?.classList.add('header-on-paper');
        }
      };
      const onHashNavigation = () => {
        if (window.location.hash === '#featured-stage') navigateToState.current(1);
        else pendingScrollState = null;
      };

      // A direct featured link can scroll before the async campaign is mounted.
      // Honor its destination instead of mistaking that native scroll for a return to the final scene.
      const featuredEntry = window.location.hash === '#featured-stage';
      if (featuredEntry) {
        // This is explicit route navigation, not a focus-scroll suppression.
        // Cancel the earlier native hash scroll before enabling the staged scene input.
        window.scrollTo({ top: element.offsetTop, behavior: 'instant' });
        cinematicInputEnabled = true;
      }
      setImmediateState(featuredEntry ? 1 : atOpening() ? 0 : stateNames.length - 1);
      element.dataset.cinematicActive = String(cinematicInputEnabled);
      syncHeaderScene();
      if (!cinematicInputEnabled) observer.disable();
      window.addEventListener('keydown', onKeyDown);
      window.addEventListener('scroll', onScroll, { passive: true });
      window.addEventListener('resize', syncHeaderScene);
      window.addEventListener('hashchange', onHashNavigation);
      featuredNavButton?.addEventListener('click', onFeaturedNavClick);

      return () => {
        navigateToState.current = () => undefined;
        observer.kill();
        exitReset?.kill();
        gestureRearm?.kill();
        window.removeEventListener('keydown', onKeyDown);
        window.removeEventListener('scroll', onScroll);
        window.removeEventListener('resize', syncHeaderScene);
        window.removeEventListener('hashchange', onHashNavigation);
        featuredNavButton?.removeEventListener('click', onFeaturedNavClick);
      };

    }, element);
    return () => {
      navigateToState.current = () => undefined;
      document.querySelector('.site-header')?.classList.remove('header-on-paper');
      context.revert();
    };
  }, [alice, campaign?.id]);

  return <section className="cinematic-home" ref={root} data-campaign-mode={alice ? 'alice' : 'baseline'} data-placement-status={placementStatus} aria-label="Chiến dịch giới thiệu sách của BlueBook">
    <span className="featured-scroll-anchor" id="featured-stage" aria-hidden="true"/>
    <div className="cinematic-stage">
      {alice && <AliceBook className="alice-shared-book"/>}
      <section className="cinematic-scene scene-one" aria-label="Giới thiệu BlueBook">
        <div className="scene-one-grain"/>
        <div className="scene-one-copy">
          <div className="hero-mask"><span className="hero-reveal hero-kicker">BLUEBOOK / KHÔNG GIAN DÀNH CHO NGƯỜI YÊU SÁCH</span></div>
          <h1><span className="hero-mask"><span className="hero-reveal">Mỗi cuốn sách</span></span><span className="hero-mask"><span className="hero-reveal hero-line-accent">mở ra một thế giới.</span></span></h1>
          <div className="hero-mask"><p className="hero-reveal">Khám phá những cuốn sách đáng đọc, tìm cảm hứng mới và để BlueBook dẫn bạn đến câu chuyện tiếp theo.</p></div>
          <div className="hero-actions hero-reveal">
            <button className="cinematic-primary" onClick={() => scrollTo('#books')}>Khám phá tủ sách <ArrowRight/></button>
            {alice && <button className="cinematic-secondary" onClick={() => navigateToState.current(1)}>Xem chiến dịch mới <ArrowDown/></button>}
          </div>
        </div>
        <div className="brand-book-wrap" aria-hidden="true">
          <div className="brand-world-aura"><span className="brand-world-arc"/><span className="brand-world-stars"/></div>
          <div className="brand-orbit orbit-one"/><div className="brand-orbit orbit-two"/>
          <div className="brand-book-object">
            <span className="brand-book-back"/>
            <span className="brand-book-page page-three"/><span className="brand-book-page page-two"/><span className="brand-book-page page-one"/>
            <span className="brand-book-front"><img className="brand-book-cover" src="/home-assets/bluebook-horizons-cover.svg" alt="" width="300" height="430"/></span>
            <span className="brand-book-spine">BLUEBOOK</span>
            <span className="brand-book-ribbon"/>
          </div>
        </div>
        <div className="hero-index"><span>01</span><i/><small>CUỘN ĐỂ KHÁM PHÁ</small></div>
      </section>

      {alice && <><section className="cinematic-scene scene-two" aria-label="BlueBook giới thiệu Alice's Adventures in Wonderland">
        <div className="promo-atmosphere" aria-hidden="true"><span className="promo-arch"/><span className="promo-linework"/></div>
        <div className="promo-heading"><span>BLUEBOOK PRESENTS</span><small>A CURATED PROMOTIONAL INSTALLATION</small></div>
        <PromoRotor campaigns={PROMO_CAMPAIGNS}/>
        <div className="promo-caption"><span>02 / FEATURED STORY</span><p>Một câu chuyện được BlueBook lựa chọn.<br/>Xoay góc nhìn. Bước qua trang sách.</p></div>
      </section>

      <section className="cinematic-scene scene-three" aria-label="Thế giới Alice's Adventures in Wonderland">
        <div className="alice-world-reveal" aria-hidden="true">
          <span className="alice-cover-portal"/>
          <span className="alice-page-wing alice-page-wing-left"/>
          <span className="alice-page-wing alice-page-wing-right"/>
        </div>
        <div className="alice-world-title" aria-hidden="true"><b>ALICE</b></div>
        <div className="alice-world-motif" aria-hidden="true"><span className="alice-watch"><i/><b>10</b><em>6</em></span></div>
        <div className="alice-page-exit" aria-hidden="true"><span>BLUEBOOK / TURN THE PAGE</span></div>
        <div className="alice-world-layout">
          <div className="alice-world-book-space" aria-hidden="true"><AliceBook className="alice-reduced-world-book"/></div>
          <div className="alice-world-copy">
            <span className="alice-world-kicker">03 / A BLUEBOOK CAMPAIGN</span>
            <h2 aria-label="Alice's Adventures in Wonderland"><span>Alice&apos;s</span><span>Adventures</span><em>{ALICE_CAMPAIGN.subtitle}</em></h2>
            <p className="alice-world-author">Lewis Carroll</p>
            <p className="alice-world-description">Theo Alice qua một cánh cửa rất nhỏ để bước vào thế giới nơi logic đổi chiều, thời gian dừng lại và trí tò mò dẫn đường.</p>
            <div className="alice-world-rule"><span>1865</span><i/><small>THE CURIOUS EDITION</small></div>
            {campaign && <ProductLaunchActions campaign={campaign}/>}
          </div>
        </div>
      </section></>}
      <div className="cinematic-progress" aria-hidden="true"><span/></div>
      <span className="cinematic-sr-status" aria-live="polite">Chương 1 trên {alice ? 3 : 1}: Giới thiệu BlueBook</span>
    </div>
  </section>;
}
