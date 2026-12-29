import { useEffect, useLayoutEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { PixelPanel } from './PixelPanel';
import { PixelButton } from './PixelButton';
import { Icon } from './Icon';
import {
  TUTORIAL_STEPS,
  TUTORIAL_STEP_COUNT,
  clampTutorialStep,
  type TutorialStepSpec
} from '@shared/onboardingTutorial';

export interface OnboardingTutorialProps {
  open: boolean;
  stepIndex: number;
  dontShowAgain: boolean;
  onNext: () => void;
  onBack: () => void;
  onGoToStep: (index: number) => void;
  onSkip: () => void;
  onFinish: () => void;
  onClose: () => void;
  onToggleDontShowAgain: (value: boolean) => void;
  onOpenAddAgent?: () => void;
  onOpenSettings?: () => void;
}

interface SpotlightRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

function measureTarget(selector: string | undefined): SpotlightRect | null {
  if (!selector) return null;
  try {
    const el = document.querySelector(selector);
    if (!el) return null;
    const r = el.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0) return null;
    return {
      top: Math.max(4, r.top - 4),
      left: Math.max(4, r.left - 4),
      width: Math.min(window.innerWidth - 8, r.width + 8),
      height: Math.min(window.innerHeight - 8, r.height + 8)
    };
  } catch {
    return null;
  }
}

export function OnboardingTutorial({
  open,
  stepIndex,
  dontShowAgain,
  onNext,
  onBack,
  onGoToStep,
  onSkip,
  onFinish,
  onClose,
  onToggleDontShowAgain,
  onOpenAddAgent,
  onOpenSettings
}: OnboardingTutorialProps) {
  const { t } = useTranslation();
  const safeIndex = clampTutorialStep(stepIndex);
  const step: TutorialStepSpec = TUTORIAL_STEPS[safeIndex];
  const isFirst = safeIndex === 0;
  const isLast = safeIndex === TUTORIAL_STEP_COUNT - 1;
  const [spotlight, setSpotlight] = useState<SpotlightRect | null>(null);
  const [narrow, setNarrow] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth < 640 : false
  );

  useLayoutEffect(() => {
    if (!open) {
      setSpotlight(null);
      return;
    }
    const update = () => {
      setNarrow(window.innerWidth < 640);
      setSpotlight(measureTarget(step.targetSelector));
    };
    update();
    window.addEventListener('resize', update);
    const id = window.setInterval(update, 400);
    return () => {
      window.removeEventListener('resize', update);
      window.clearInterval(id);
    };
  }, [open, step.targetSelector]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      const inEditable =
        tag === 'input' ||
        tag === 'textarea' ||
        tag === 'select' ||
        target?.isContentEditable;
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }
      if (inEditable) return;
      if (e.key === 'ArrowRight' && !isLast) {
        e.preventDefault();
        onNext();
      } else if (e.key === 'ArrowLeft' && !isFirst) {
        e.preventDefault();
        onBack();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, isFirst, isLast, onNext, onBack, onClose]);

  if (!open) return null;

  return (
    <>
      {spotlight && (
        <div
          aria-hidden="true"
          data-tutorial-spotlight={step.id}
          className="cth-tutorial-spotlight"
          style={{
            position: 'fixed',
            top: spotlight.top,
            left: spotlight.left,
            width: spotlight.width,
            height: spotlight.height,
            zIndex: 615,
            pointerEvents: 'none',
            borderRadius: 2,
            boxShadow:
              '0 0 0 2px var(--cth-accent), 0 0 0 6px color-mix(in srgb, var(--cth-accent) 20%, transparent)',
            transition: 'top 180ms ease, left 180ms ease, width 180ms ease, height 180ms ease'
          }}
        >
          {step.targetLabel && (
            <span
              style={{
                position: 'absolute',
                top: -22,
                left: 0,
                padding: '2px 7px',
                background: 'var(--cth-accent)',
                color: 'var(--cth-on-accent)',
                fontFamily: 'var(--cth-font-display)',
                fontSize: 8,
                lineHeight: '12px',
                letterSpacing: 0.4,
                whiteSpace: 'nowrap',
                boxShadow: 'var(--cth-shadow-hard)'
              }}
            >
              {step.targetLabel}
            </span>
          )}
        </div>
      )}

      <div
        role="dialog"
        aria-modal="false"
        aria-labelledby="cth-tutorial-title"
        aria-describedby="cth-tutorial-summary"
        data-tutorial-dialog
        data-tutorial-step={step.id}
        className="cth-tutorial-card"
        style={{
          position: 'fixed',
          bottom: narrow ? 12 : 24,
          left: narrow ? 12 : 24,
          right: narrow ? 12 : 'auto',
          width: narrow ? 'auto' : 'min(440px, calc(100vw - 48px))',
          zIndex: 620,
          boxShadow: '0 14px 36px rgba(0, 0, 0, 0.45), var(--cth-shadow-hard)'
        }}
      >
        <PixelPanel variant="dialog" noPadding>
          {/* Header */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 8,
              padding: '10px 12px 8px',
              background: 'var(--cth-cream-200)',
              boxShadow: 'inset 0 -1px 0 var(--cth-ink-300)'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
              <span
                data-tutorial-counter
                style={{
                  padding: '2px 7px',
                  background: 'var(--cth-accent)',
                  color: 'var(--cth-on-accent)',
                  fontFamily: 'var(--cth-font-figures)',
                  fontSize: 11,
                  fontWeight: 700,
                  lineHeight: '16px',
                  flexShrink: 0
                }}
              >
                {t('tutorial.stepCounter', {
                  current: safeIndex + 1,
                  total: TUTORIAL_STEP_COUNT,
                  defaultValue: 'Step {{current}} of {{total}}'
                })}
              </span>
              <span
                style={{
                  fontFamily: 'var(--cth-font-display)',
                  fontSize: 9,
                  lineHeight: '14px',
                  color: 'var(--cth-ink-700)',
                  textTransform: 'uppercase',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap'
                }}
              >
                {t('tutorial.badge', 'Quick Tour')}
              </span>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label={t('tutorial.closeAria', 'Close tutorial')}
              data-tutorial-close
              style={{
                width: 24,
                height: 24,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                background: 'transparent',
                border: 'none',
                color: 'var(--cth-ink-700)',
                cursor: 'pointer',
                padding: 0,
                flexShrink: 0
              }}
            >
              <span aria-hidden="true" style={{ fontSize: 16, lineHeight: 1 }}>×</span>
            </button>
          </div>

          {/* Progress indicator */}
          <div
            role="progressbar"
            aria-valuenow={safeIndex + 1}
            aria-valuemin={1}
            aria-valuemax={TUTORIAL_STEP_COUNT}
            aria-label={t('tutorial.progressAria', 'Tutorial progress')}
            style={{
              display: 'grid',
              gridTemplateColumns: `repeat(${TUTORIAL_STEP_COUNT}, 1fr)`,
              gap: 3,
              padding: '8px 14px 0'
            }}
          >
            {TUTORIAL_STEPS.map((s, idx) => {
              const active = idx === safeIndex;
              const done = idx < safeIndex;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => onGoToStep(idx)}
                  aria-label={t('tutorial.goToStepAria', {
                    step: idx + 1,
                    title: t(s.titleKey, s.defaultTitle),
                    defaultValue: 'Go to step {{step}}: {{title}}'
                  })}
                  style={{
                    height: 6,
                    padding: 0,
                    border: 'none',
                    cursor: 'pointer',
                    background: active
                      ? 'var(--cth-accent)'
                      : done
                        ? 'var(--cth-mint)'
                        : 'var(--cth-cream-300)',
                    transition: 'background 150ms ease'
                  }}
                />
              );
            })}
          </div>

          {/* Step Body */}
          <div style={{ padding: '12px 14px', display: 'flex', flexDirection: 'column', gap: 10 }}>
            <h2
              id="cth-tutorial-title"
              style={{
                margin: 0,
                fontSize: 15,
                lineHeight: '21px',
                fontWeight: 700,
                color: 'var(--cth-ink-900)'
              }}
            >
              {t(step.titleKey, step.defaultTitle)}
            </h2>

            <p
              id="cth-tutorial-summary"
              style={{
                margin: 0,
                fontSize: 13,
                lineHeight: '19px',
                color: 'var(--cth-ink-700)'
              }}
            >
              {t(step.summaryKey, step.defaultSummary)}
            </p>

            <ul
              style={{
                margin: 0,
                paddingLeft: 18,
                display: 'flex',
                flexDirection: 'column',
                gap: 6,
                fontSize: 12.5,
                lineHeight: '18px',
                color: 'var(--cth-ink-700)'
              }}
            >
              {step.bullets.map((b) => (
                <li key={b.key}>{t(b.key, b.defaultText)}</li>
              ))}
            </ul>

            {/* Optional quick-jump action for hands-on steps */}
            {(step.id === 'provider' || step.id === 'create-agent') && onOpenAddAgent && (
              <div style={{ paddingTop: 2 }}>
                <PixelButton
                  variant="secondary"
                  size="sm"
                  onClick={onOpenAddAgent}
                  dataAttrs={{ 'data-tutorial-try-add-agent': 'true' }}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <Icon name="plus" /> {t('tutorial.actions.openAddAgent', 'Try: Open Add Agent')}
                  </span>
                </PixelButton>
              </div>
            )}
            {step.id === 'skills-settings-security' && onOpenSettings && (
              <div style={{ paddingTop: 2 }}>
                <PixelButton
                  variant="secondary"
                  size="sm"
                  onClick={onOpenSettings}
                  dataAttrs={{ 'data-tutorial-try-settings': 'true' }}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <Icon name="gear" /> {t('tutorial.actions.openSettings', 'Try: Open Settings')}
                  </span>
                </PixelButton>
              </div>
            )}
          </div>

          {/* Footer */}
          <div
            style={{
              padding: '10px 14px 12px',
              background: 'var(--cth-cream-100)',
              boxShadow: 'inset 0 1px 0 var(--cth-ink-100)',
              display: 'flex',
              flexDirection: 'column',
              gap: 10
            }}
          >
            <label
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
                fontSize: 12,
                lineHeight: '16px',
                color: 'var(--cth-ink-500)',
                cursor: 'pointer',
                userSelect: 'none',
                alignSelf: 'flex-start'
              }}
            >
              <input
                type="checkbox"
                checked={dontShowAgain}
                onChange={(e) => onToggleDontShowAgain(e.target.checked)}
                data-tutorial-dont-show
              />
              {t('tutorial.dontShowAgain', "Don't show again")}
            </label>

            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 8,
                flexWrap: 'wrap'
              }}
            >
              <PixelButton
                variant="ghost"
                size="sm"
                onClick={onSkip}
                dataAttrs={{ 'data-tutorial-skip': 'true' }}
              >
                {t('tutorial.skip', 'Skip tutorial')}
              </PixelButton>

              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <PixelButton
                  variant="secondary"
                  size="sm"
                  onClick={onBack}
                  disabled={isFirst}
                  dataAttrs={{ 'data-tutorial-back': 'true' }}
                >
                  {t('tutorial.back', 'Back')}
                </PixelButton>
                {isLast ? (
                  <PixelButton
                    variant="primary"
                    size="sm"
                    onClick={onFinish}
                    dataAttrs={{ 'data-tutorial-finish': 'true' }}
                  >
                    {t('tutorial.finish', 'Finish / Start Building')}
                  </PixelButton>
                ) : (
                  <PixelButton
                    variant="primary"
                    size="sm"
                    onClick={onNext}
                    dataAttrs={{ 'data-tutorial-next': 'true' }}
                  >
                    {t('tutorial.next', 'Next')}
                  </PixelButton>
                )}
              </div>
            </div>
          </div>
        </PixelPanel>
      </div>
    </>
  );
}
