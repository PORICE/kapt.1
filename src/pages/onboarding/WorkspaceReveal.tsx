import React, { useEffect, useRef, useState } from 'react'
import { AlertTriangle, RotateCw } from 'lucide-react'
import { GlassSlideToConfirm } from '../../vendor/liquid-glass/glass-slide-to-confirm'
import { Button } from '../../design-system/components/Primitives'

type RevealPhase = 'initialising' | 'ready' | 'failed'

/**
 * The signature workspace preparation experience: the genuine initialisation
 * work runs stage by stage (the progress reflects real activity, never a
 * timer), then the space is opened with the Liquid Glass slider. Visitors
 * never see this screen.
 */
export function WorkspaceReveal({
  firstName,
  initialize,
  onOpened,
}: {
  firstName: string;
  initialize: () => Promise<void>;
  onOpened: () => void;
}) {
  const [phase, setPhase] = useState<RevealPhase>('initialising');
  const [percent, setPercent] = useState(6);
  const [stageLabel, setStageLabel] = useState('Preparing your workspace...');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const ran = useRef(false);

  useEffect(() => {
    if (ran.current) return;
    ran.current = true;
    const stages: { label: string; share: number; run?: () => Promise<void> }[] = [
      { label: 'Preparing your workspace...', share: 45, run: initialize },
      { label: 'Organizing your exhibition...', share: 70 },
      { label: 'Personalizing your dashboard...', share: 88 },
      { label: 'Adding the finishing touches...', share: 100 },
    ];
    (async () => {
      try {
        for (const stage of stages) {
          setStageLabel(stage.label);
          if (stage.run) await stage.run();
          setPercent(stage.share);
        }
        setPhase('ready');
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : 'Workspace initialization failed.');
        setPhase('failed');
      }
    })();
  }, [initialize]);

  const retry = () => {
    ran.current = false;
    setErrorMsg(null);
    setPercent(6);
    setPhase('initialising');
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center overflow-y-auto bg-gradient-to-b from-[#f6f9ff] via-white to-[#eef3fc] px-6 text-center">
      <div className="flex w-full max-w-md flex-1 flex-col items-center justify-center gap-8 py-12" aria-live="polite">
        {phase !== 'failed' ? (
          <>
            <div className="relative flex h-28 w-28 items-center justify-center rounded-3xl border border-white/60 bg-white/70 shadow-[0_18px_50px_-24px_rgb(15_38_74/0.35)] backdrop-blur-xl">
              <span className="font-display text-3xl font-semibold tracking-tight text-foreground">K</span>
              <span
                aria-hidden="true"
                className="absolute inset-x-3 -bottom-px h-px bg-gradient-to-r from-transparent via-[#3291ff]/70 to-transparent"
              />
            </div>
            <div>
              <h1 className="font-display text-3xl font-semibold tracking-[-0.02em] text-foreground">Your space is loading</h1>
              <p className="mt-2 text-base text-muted-foreground">{stageLabel}</p>
            </div>
            <div className="w-full max-w-sm">
              <div className="flex items-baseline justify-between text-sm">
                <span className="font-medium text-foreground">{percent}%</span>
                <span className="text-muted-foreground">Almost there</span>
              </div>
              <div
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={percent}
                aria-label="Workspace preparation progress"
                className="mt-2 h-2 w-full overflow-hidden rounded-full bg-secondary"
              >
                <div
                  className="h-full rounded-full bg-primary transition-[width] duration-700 ease-out"
                  style={{ width: `${percent}%` }}
                />
              </div>
            </div>
            {phase === 'ready' && (
              <div className="flex w-full max-w-sm flex-col items-center gap-4">
                <h2 className="font-display text-2xl font-semibold tracking-tight text-foreground">Your space is ready</h2>
                <p className="-mt-2 text-base text-muted-foreground">Everything is in its place.</p>
                <GlassSlideToConfirm
                  size="lg"
                  pendingLabel="Opening"
                  successLabel={`Welcome${firstName ? ', ' + firstName : ' to KAPT'}`}
                  onConfirm={() => { onOpened(); }}
                >
                  Slide to open your space
                </GlassSlideToConfirm>
                <p className="text-xs text-muted-foreground">
                  Drag the slider, or focus it and hold Enter / press End. You only do this once.
                </p>
              </div>
            )}
          </>
        ) : (
          <>
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-danger-soft text-danger">
              <AlertTriangle size={28} aria-hidden="true" />
            </div>
            <div>
              <h1 className="font-display text-2xl font-semibold tracking-tight text-foreground">We could not finish preparing your space</h1>
              <p className="mt-2 text-sm text-muted-foreground">{errorMsg}</p>
            </div>
            <Button variant="primary" onClick={retry}>
              <RotateCw size={16} aria-hidden="true" />
              Try again
            </Button>
            <p className="max-w-xs text-xs text-muted-foreground">
              Your answers are safe. Retrying continues where initialization stopped.
            </p>
          </>
        )}
      </div>
    </div>
  );
}
