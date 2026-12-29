import { useTranslation } from 'react-i18next';
import { Icon } from './Icon';
import { useStore } from '@/store/store';
import {
  CONTEXTUAL_TIPS,
  applyTutorialAction,
  isContextualTipDismissed,
  type ContextualTipId,
  type OnboardingTutorialState
} from '@shared/onboardingTutorial';

export interface ContextualTipProps {
  tipId: ContextualTipId;
  tutorialState?: OnboardingTutorialState;
  /** Suppresses tips while the full onboarding tour is open so they don't compete. */
  suppressed?: boolean;
  onDismiss?: (next: OnboardingTutorialState) => void;
}

export function ContextualTip({
  tipId,
  tutorialState,
  suppressed,
  onDismiss
}: ContextualTipProps) {
  const { t } = useTranslation();
  const storeTutorial = useStore((s) => s.onboardingTutorial);
  const setStoreTutorial = useStore((s) => s.setOnboardingTutorial);
  const storeTutorialOpen = useStore((s) => s.tutorialOpen);

  const effectiveState = tutorialState ?? storeTutorial;
  const isSuppressed = suppressed ?? storeTutorialOpen;

  if (isSuppressed) return null;
  if (isContextualTipDismissed(effectiveState, tipId)) return null;

  const spec = CONTEXTUAL_TIPS[tipId];
  const handleDismiss = () => {
    const next = applyTutorialAction(effectiveState, { type: 'dismissTip', tipId });
    setStoreTutorial(next);
    if (onDismiss) {
      onDismiss(next);
    } else {
      void window.cth.updateConfig({ onboardingTutorial: next });
    }
  };

  return (
    <div
      role="note"
      data-contextual-tip={tipId}
      style={{
        display: 'flex',
        alignItems: 'flex-start',
        justifyContent: 'space-between',
        gap: 10,
        padding: '8px 10px',
        background: 'var(--cth-accent-soft)',
        boxShadow: 'inset 0 0 0 1px var(--cth-ink-300)',
        fontSize: 12,
        lineHeight: '17px',
        color: 'var(--cth-ink-900)'
      }}
    >
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8, minWidth: 0 }}>
        <span style={{ color: 'var(--cth-accent-text)', marginTop: 1, flexShrink: 0 }}>
          <Icon name="sparkle" />
        </span>
        <div style={{ minWidth: 0 }}>
          <strong style={{ fontWeight: 600, marginRight: 6 }}>
            {t(spec.titleKey, spec.defaultTitle)}:
          </strong>
          <span style={{ color: 'var(--cth-ink-700)' }}>
            {t(spec.bodyKey, spec.defaultBody)}
          </span>
        </div>
      </div>

      <button
        type="button"
        onClick={handleDismiss}
        aria-label={t('tutorial.dismissTip', 'Dismiss tip')}
        data-contextual-tip-dismiss={tipId}
        style={{
          background: 'transparent',
          border: 'none',
          color: 'var(--cth-ink-500)',
          cursor: 'pointer',
          padding: '0 4px',
          fontSize: 11,
          fontWeight: 600,
          lineHeight: '17px',
          flexShrink: 0
        }}
      >
        {t('tutorial.gotIt', 'Got it')}
      </button>
    </div>
  );
}
