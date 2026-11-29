const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const navigation = document.querySelector('.navigation');
const menuButton = navigation.querySelector('summary');

document.addEventListener('click', (event) => {
  if (!navigation.contains(event.target) || event.target.closest('.navigation nav a')) {
    navigation.open = false;
  }
});
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && navigation.open) {
    navigation.open = false;
    menuButton.focus();
  }
});

// Keep the picker modal until its exit animation finishes.
const bookingDialog = document.querySelector('.booking-dialog');
document.querySelectorAll('[data-booking]').forEach((button) => {
  button.addEventListener('click', () => bookingDialog.showModal());
});
function closeBookingDialog() {
  if (!bookingDialog.open || bookingDialog.classList.contains('is-closing')) return;

  if (reducedMotion.matches) {
    bookingDialog.close();
    return;
  }

  bookingDialog.classList.add('is-closing');
  const exit = bookingDialog.getAnimations().find((animation) => animation.animationName === 'booking-exit');
  const finish = () => {
    bookingDialog.close();
    bookingDialog.classList.remove('is-closing');
  };
  if (exit) exit.finished.then(finish, finish);
  else finish();
}
bookingDialog.addEventListener('cancel', (event) => {
  event.preventDefault();
  closeBookingDialog();
});
bookingDialog.addEventListener('submit', (event) => {
  event.preventDefault();
  closeBookingDialog();
});
bookingDialog.addEventListener('click', (event) => {
  if (event.target === bookingDialog || event.target.closest('.booking-options a')) {
    closeBookingDialog();
  }
});

// Header direction and progress also work with native scroll.
const header = document.querySelector('.header');
const progressBar = document.querySelector('.scroll-progress');
let previousY = window.scrollY;
let scheduledScroll;
function paintScroll() {
  scheduledScroll = undefined;
  const y = Math.max(0, window.scrollY);
  const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
  progressBar.style.transform = `scaleX(${maxScroll > 0 ? Math.min(1, y / maxScroll) : 0})`;
  header.classList.toggle('is-scrolled', y > 16);
  const delta = y - previousY;
  if (y < 100 || reducedMotion.matches || navigation.open) {
    header.classList.remove('is-hidden');
    previousY = y;
  } else if (Math.abs(delta) > 5) {
    header.classList.toggle('is-hidden', delta > 0);
    previousY = y;
  }
}
function scheduleScroll() {
  if (scheduledScroll === undefined) scheduledScroll = requestAnimationFrame(paintScroll);
}
window.addEventListener('scroll', scheduleScroll, { passive: true });
window.addEventListener('resize', scheduleScroll);
header.addEventListener('focusin', () => header.classList.remove('is-hidden'));
reducedMotion.addEventListener('change', scheduleScroll);
paintScroll();

// Keep the opening sequence short, with extra reading time on both profiles.
const slides = [...document.querySelectorAll('[data-hero-slide]')];
let activeSlide = 0;
let photoTimer;
function schedulePhoto() {
  clearTimeout(photoTimer);
  if (document.hidden || reducedMotion.matches) return;
  photoTimer = setTimeout(() => {
    slides[activeSlide].classList.remove('is-current');
    slides[activeSlide].setAttribute('aria-hidden', 'true');
    activeSlide = (activeSlide + 1) % slides.length;
    slides[activeSlide].classList.add('is-current');
    slides[activeSlide].removeAttribute('aria-hidden');
    schedulePhoto();
  }, activeSlide === 0 ? 2200 : 6500);
}
function updatePhotoMotion() {
  slides.forEach((slide, index) => {
    if (reducedMotion.matches || index === activeSlide) slide.removeAttribute('aria-hidden');
    else slide.setAttribute('aria-hidden', 'true');
  });
  schedulePhoto();
}
document.addEventListener('visibilitychange', schedulePhoto);
reducedMotion.addEventListener('change', updatePhotoMotion);
updatePhotoMotion();

// Use the original range control for mouse, touch and keyboard interaction.
const comparisons = document.querySelectorAll('.comparison');
comparisons.forEach((comparison) => {
  const slider = comparison.querySelector('.compare-slider');
  const updateSplit = () => comparison.style.setProperty('--split', `${slider.value}%`);
  slider.addEventListener('input', updateSplit);
  updateSplit();
});

// The second set closes the visual loop. It is hidden from assistive technology.
const reviews = document.querySelector('.reviews-window');
const reviewTrack = reviews.querySelector('.reviews-track');
const reviewList = reviews.querySelector('.reviews-list');
const reviewCopy = reviewList.cloneNode(true);
reviewCopy.setAttribute('aria-hidden', 'true');
reviewList.after(reviewCopy);
let reviewOffset = 0;
let reviewWidth = 0;
let reviewFrame;
let previousTime;
let reviewsInView = false;
let dragging;
function moveReviews(offset) {
  if (!reviewWidth) return;
  reviewOffset = ((offset % reviewWidth) + reviewWidth) % reviewWidth;
  reviewTrack.style.transform = `translateX(${-reviewOffset}px)`;
}
function animateReviews(time) {
  const elapsed = Math.min(time - (previousTime ?? time), 50);
  previousTime = time;
  if (!dragging && !reviews.matches(':hover, :focus-within')) {
    moveReviews(reviewOffset + elapsed * .042);
  }
  reviewFrame = requestAnimationFrame(animateReviews);
}
function updateReviews() {
  cancelAnimationFrame(reviewFrame);
  previousTime = undefined;
  const motion = !reducedMotion.matches;
  reviews.classList.toggle('is-running', motion);
  reviewWidth = reviewList.offsetWidth;
  if (motion) moveReviews(reviewOffset);
  else reviewTrack.style.removeProperty('transform');
  if (motion && reviewsInView && !document.hidden) reviewFrame = requestAnimationFrame(animateReviews);
}
reviews.addEventListener('pointerdown', (event) => {
  if (reducedMotion.matches || !event.isPrimary || event.button !== 0) return;
  dragging = { id: event.pointerId, x: event.clientX, offset: reviewOffset };
  reviews.setPointerCapture(event.pointerId);
  reviews.classList.add('is-dragging');
});
reviews.addEventListener('pointermove', (event) => {
  if (dragging?.id !== event.pointerId) return;
  moveReviews(dragging.offset + dragging.x - event.clientX);
});
reviews.addEventListener('lostpointercapture', () => {
  dragging = undefined;
  reviews.classList.remove('is-dragging');
});
reviews.addEventListener('keydown', (event) => {
  if (reducedMotion.matches || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
  event.preventDefault();
  const step = reviewList.firstElementChild.offsetWidth + 12;
  moveReviews(reviewOffset + (event.key === 'ArrowRight' ? step : -step));
});
new ResizeObserver(updateReviews).observe(reviewList);
new IntersectionObserver(([entry]) => {
  reviewsInView = entry.isIntersecting;
  updateReviews();
}).observe(reviews);
reducedMotion.addEventListener('change', updateReviews);
document.addEventListener('visibilitychange', updateReviews);
updateReviews();

const marquee = document.querySelector('.service-marquee');
new IntersectionObserver(([entry]) => {
  marquee.classList.toggle('is-in-view', entry.isIntersecting);
}).observe(marquee);

// Wrap text nodes only, so italic emphasis and whitespace stay intact.
function splitHeading(heading) {
  if (heading.querySelector('.word-ink')) return heading.querySelectorAll('.word-ink');
  const walker = document.createTreeWalker(heading, NodeFilter.SHOW_TEXT);
  const nodes = [];
  while (walker.nextNode()) nodes.push(walker.currentNode);
  for (const node of nodes) {
    const fragment = document.createDocumentFragment();
    for (const word of node.textContent.split(/(\s+)/).filter(Boolean)) {
      if (/^\s+$/.test(word)) {
        fragment.append(word);
      } else {
        const mask = document.createElement('span');
        const ink = document.createElement('span');
        mask.className = 'word-mask';
        ink.className = 'word-ink';
        ink.textContent = word;
        mask.append(ink);
        fragment.append(mask);
      }
    }
    node.replaceWith(fragment);
  }
  return heading.querySelectorAll('.word-ink');
}

if (window.gsap && window.ScrollTrigger && window.Lenis) {
  const { gsap, ScrollTrigger, Lenis } = window;
  gsap.registerPlugin(ScrollTrigger);
  gsap.ticker.lagSmoothing(0);
  const motion = gsap.matchMedia();

  motion.add('(prefers-reduced-motion: no-preference)', () => {
    // Lenis and ScrollTrigger share one clock; touch keeps the native scroll.
    const lenis = new Lenis({ autoRaf: false, smoothWheel: true, syncTouch: false, anchors: false });
    const tick = (seconds) => lenis.raf(seconds * 1000);
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add(tick);

    const intro = gsap.timeline({ defaults: { ease: 'power3.out' } });
    intro.from('.hero-copy > *', { opacity: 0, y: 24, duration: .68, stagger: .12 }, .06);
    intro.from('.hero-slides', { scale: 1.15, opacity: 0, duration: .85 }, 0);

    document.querySelectorAll('[data-split]').forEach((heading) => {
      gsap.from(splitHeading(heading), {
        yPercent: 108, duration: .62, stagger: .045, ease: 'power3.out',
        scrollTrigger: { trigger: heading, start: 'top 92%', once: true }
      });
    });
    document.querySelectorAll('[data-stagger]').forEach((group) => {
      gsap.from(group.querySelectorAll('[data-fade]'), {
        y: 24, opacity: 0, duration: .62, stagger: .11, ease: 'power2.out',
        scrollTrigger: { trigger: group, start: 'top 88%', once: true }
      });
    });
    document.querySelectorAll('[data-fade]').forEach((item) => {
      if (item.closest('[data-stagger]')) return;
      gsap.from(item, {
        y: 20, opacity: 0, duration: .62, ease: 'power2.out',
        scrollTrigger: { trigger: item, start: 'top 93%', once: true }
      });
    });
    document.querySelectorAll('[data-image-reveal]').forEach((item) => {
      gsap.fromTo(item, { clipPath: 'inset(0 0 100% 0 round 1rem)' }, {
        clipPath: 'inset(0 0 0% 0 round 1rem)', duration: .82, ease: 'power3.out', clearProps: 'clipPath',
        scrollTrigger: { trigger: item, start: 'top 92%', once: true }
      });
    });
    document.querySelectorAll('[data-count]').forEach((counter) => {
      const finalValue = Number(counter.dataset.count);
      const state = { value: 0 };
      gsap.to(state, {
        value: finalValue, duration: .95, ease: 'power2.out',
        onUpdate: () => { counter.textContent = Math.round(state.value); },
        scrollTrigger: { trigger: counter, start: 'top 90%', once: true }
      });
    });

    return () => {
      gsap.ticker.remove(tick);
      lenis.destroy();
      document.querySelectorAll('[data-count]').forEach((item) => { item.textContent = item.dataset.count; });
    };
  });

  motion.add('(min-width: 900px) and (pointer: fine) and (prefers-reduced-motion: no-preference)', () => {
    gsap.to('[data-hero-parallax]', {
      y: 36, ease: 'none',
      scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true }
    });
    comparisons.forEach((comparison) => {
      gsap.to(comparison.querySelectorAll('.compare-image'), {
        yPercent: 1.5, scale: 1.04, ease: 'none',
        scrollTrigger: { trigger: comparison, start: 'top bottom', end: 'bottom top', scrub: true }
      });
    });
  });
}
