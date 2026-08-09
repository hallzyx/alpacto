"use client";

import { useEffect, useState } from "react";
import { Compass, Loader2 } from "lucide-react";
import { useAuth } from "~~/components/alpacto/AuthProvider";
import { Button } from "~~/components/ui/button";
import {
  hasCompletedProducerOnboardingTour,
  resetProducerOnboardingTour,
  startProducerOnboardingTour,
} from "~~/lib/producer-tour";

type Props = {
  /** Dashboard finished loading — anchors are in the DOM. */
  ready: boolean;
};

/**
 * Auto-starts the producer onboarding tour once per account (localStorage v2).
 * Depends on userId (not the whole user object) so auth refreshes don't cancel the timer.
 */
export function ProducerOnboardingTour({ ready }: Props) {
  const { user } = useAuth();
  const userId = user?.id;
  const role = user?.role;

  useEffect(() => {
    if (!ready || !userId || role !== "producer") return;
    if (hasCompletedProducerOnboardingTour(userId)) return;

    let cancelled = false;
    // Wait for sidebar + optional session-key banner to settle before filtering steps.
    const timer = window.setTimeout(() => {
      if (cancelled) return;
      if (hasCompletedProducerOnboardingTour(userId)) return;
      startProducerOnboardingTour({ userId });
    }, 1100);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [ready, userId, role]);

  return null;
}

export function ProducerTourReplayButton({ className }: { className?: string }) {
  const { user } = useAuth();
  const [busy, setBusy] = useState(false);

  if (!user || user.role !== "producer") return null;

  const replay = () => {
    setBusy(true);
    resetProducerOnboardingTour(user.id);
    window.setTimeout(() => {
      const started = startProducerOnboardingTour({
        userId: user.id,
        force: true,
        onDestroyed: () => setBusy(false),
      });
      if (!started) setBusy(false);
      window.setTimeout(() => setBusy(false), 60_000);
    }, 50);
  };

  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      disabled={busy}
      onClick={replay}
      className={className}
      data-tour="producer-tour-replay"
    >
      {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Compass className="h-4 w-4" />}
      Tour del panel
    </Button>
  );
}
