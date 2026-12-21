const frame = () => new Promise<number>((resolve) => requestAnimationFrame(resolve));
const pause = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

// The application is mounted exactly once. This overlay only covers first paint.
export async function prepare(cover: HTMLElement) {
  const app = document.getElementById('root')!;
  const meter = document.getElementById('launch-progress')!;
  const retry = document.getElementById('launch-retry')!;
  const copy = document.getElementById('launch-copy')!;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');

  let target = 12;
  let shown = 0;
  let last = performance.now();
  let raf = 0;

  function count(time: number) {
    const dt = Math.max(1, time - last);
    last = time;
    shown = reduced.matches ? target : shown + (target - shown) * (1 - Math.exp(-dt / 120));
    if (target - shown < 0.7) shown = target;
    meter.textContent = `${Math.floor(shown)}%`;
    raf = shown < target ? requestAnimationFrame(count) : 0;
  }

  function progress(n: number) {
    target = Math.max(target, n);
    if (!raf) raf = requestAnimationFrame(count);
  }

  function reveal() {
    clearTimeout((window as Window & { kaptBootTimer?: number }).kaptBootTimer);
    retry.hidden = true;
    progress(100);
    meter.textContent = '100%';
    performance.mark('kapt-prepared');
    cover.setAttribute('data-leaving', '');
    app.inert = false;
    const finish = () => {
      if (!cover.isConnected) return;
      cover.remove();
      const focus = app.querySelector<HTMLElement>('[role="dialog"] button, main');
      focus?.focus({ preventScroll: true });
      performance.mark('kapt-open');
    };
    if (reduced.matches) finish();
    else {
      cover.addEventListener('transitionend', finish, { once: true });
      window.setTimeout(finish, 260);
    }
  }

  progress(18);
  await frame();

  // Reveal as soon as the React shell has mounted. Do not block on auth/session
  // resolution or decorative glass canvases — the app renders its own skeletons.
  const deadline = performance.now() + 2200;
  let sawShell = false;
  while (performance.now() < deadline) {
    const shell = app.querySelector<HTMLElement>('.kapt-shell');
    const main = shell?.querySelector('main');
    if (main) {
      const rect = main.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        sawShell = true;
        progress(90);
        // One extra frame so the first real paint is committed.
        await frame();
        break;
      }
    }
    if (shell) progress(60);
    await pause(40);
  }

  if (app.querySelector('[data-load-failure]')) {
    copy.textContent = 'Your space could not load.';
    retry.hidden = false;
    retry.focus();
    return;
  }

  // If the shell never appeared, still reveal so the app/loading state is visible.
  if (!sawShell) progress(90);
  await Promise.race([document.fonts.ready.catch(() => undefined), pause(250)]);
  reveal();
}
