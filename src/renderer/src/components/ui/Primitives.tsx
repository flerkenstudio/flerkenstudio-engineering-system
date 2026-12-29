import type { CSSProperties, ReactNode } from 'react';
import { NavIcon, type NavIconName } from '../shell/NavIcons';

export function DashboardCard({
  title,
  subtitle,
  action,
  children,
  style,
  noPadding = false
}: {
  title?: string;
  subtitle?: string;
  action?: ReactNode;
  children: ReactNode;
  style?: CSSProperties;
  noPadding?: boolean;
}) {
  return (
    <section
      className="faes-card"
      style={{
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
        ...style
      }}
    >
      {(title || action) && (
        <header
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            padding: '12px 16px',
            borderBottom: '1px solid var(--faes-border)'
          }}
        >
          <div style={{ minWidth: 0 }}>
            {title && (
              <h2 style={{ margin: 0, fontSize: 14, fontWeight: 600, color: 'var(--faes-text)', lineHeight: '20px' }}>
                {title}
              </h2>
            )}
            {subtitle && (
              <p style={{ margin: '2px 0 0', fontSize: 12, color: 'var(--faes-text-muted)', lineHeight: '16px' }}>
                {subtitle}
              </p>
            )}
          </div>
          {action && <div style={{ flexShrink: 0 }}>{action}</div>}
        </header>
      )}
      <div style={{ padding: noPadding ? 0 : 16, flex: 1, minHeight: 0 }}>{children}</div>
    </section>
  );
}

export function MetricCard({
  label,
  value,
  sublabel,
  icon,
  tone = 'purple',
  onClick
}: {
  label: string;
  value: string | number;
  sublabel?: string;
  icon: NavIconName;
  tone?: 'purple' | 'blue' | 'success' | 'warning' | 'error' | 'muted';
  onClick?: () => void;
}) {
  const toneColor: Record<string, string> = {
    purple: 'var(--faes-purple)',
    blue: 'var(--faes-blue)',
    success: 'var(--faes-success)',
    warning: 'var(--faes-warning)',
    error: 'var(--faes-error)',
    muted: 'var(--faes-text-muted)'
  };
  const accent = toneColor[tone];
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className="faes-card"
      style={{
        padding: '14px 16px',
        display: 'flex',
        flexDirection: 'column',
        gap: 8,
        textAlign: 'left',
        cursor: onClick ? 'pointer' : 'default',
        width: '100%'
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <span style={{ fontSize: 12, fontWeight: 500, color: 'var(--faes-text-muted)' }}>{label}</span>
        <span
          style={{
            width: 28,
            height: 28,
            borderRadius: 8,
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: `color-mix(in srgb, ${accent} 16%, transparent)`,
            color: accent
          }}
        >
          <NavIcon name={icon} size={15} color={accent} />
        </span>
      </div>
      <div
        style={{
          fontFamily: 'var(--cth-font-figures)',
          fontSize: 22,
          fontWeight: 700,
          lineHeight: '28px',
          color: 'var(--faes-text)'
        }}
      >
        {value}
      </div>
      {sublabel && (
        <div style={{ fontSize: 12, color: 'var(--faes-text-muted)', lineHeight: '16px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {sublabel}
        </div>
      )}
    </Tag>
  );
}

export function QuickAction({
  label,
  description,
  icon,
  onClick,
  disabled = false
}: {
  label: string;
  description?: string;
  icon: NavIconName;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="faes-card-elevated faes-nav-item"
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 12,
        padding: '10px 12px',
        minHeight: 44,
        width: '100%',
        textAlign: 'left',
        cursor: disabled ? 'not-allowed' : 'pointer',
        opacity: disabled ? 0.55 : 1
      }}
    >
      <span
        style={{
          width: 32,
          height: 32,
          borderRadius: 8,
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: 'var(--faes-purple-soft)',
          color: 'var(--faes-purple)',
          flexShrink: 0
        }}
      >
        <NavIcon name={icon} size={16} color="var(--faes-purple)" />
      </span>
      <div style={{ minWidth: 0, flex: 1 }}>
        <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--faes-text)' }}>{label}</div>
        {description && (
          <div style={{ fontSize: 11, color: 'var(--faes-text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {description}
          </div>
        )}
      </div>
    </button>
  );
}

export interface TimelineEvent {
  id: string;
  title: string;
  detail?: string;
  ts: number;
  tone?: 'info' | 'success' | 'warning' | 'error';
  category?: string;
}

export function ActivityTimeline({
  events,
  emptyMessage = 'No recent activity recorded yet.'
}: {
  events: TimelineEvent[];
  emptyMessage?: string;
}) {
  if (events.length === 0) {
    return <EmptyState icon="activity" title="No activity yet" description={emptyMessage} />;
  }
  const dotColor: Record<NonNullable<TimelineEvent['tone']>, string> = {
    info: 'var(--faes-blue)',
    success: 'var(--faes-success)',
    warning: 'var(--faes-warning)',
    error: 'var(--faes-error)'
  };
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      {events.map((ev) => (
        <div
          key={ev.id}
          style={{
            display: 'flex',
            alignItems: 'flex-start',
            gap: 10,
            padding: '8px 10px',
            borderRadius: 'var(--faes-radius-sm)',
            background: 'var(--faes-elevated)',
            border: '1px solid var(--faes-border)'
          }}
        >
          <span
            style={{
              width: 8,
              height: 8,
              borderRadius: '50%',
              marginTop: 5,
              flexShrink: 0,
              background: dotColor[ev.tone ?? 'info']
            }}
          />
          <div style={{ minWidth: 0, flex: 1 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
              <span style={{ fontSize: 13, fontWeight: 500, color: 'var(--faes-text)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {ev.title}
              </span>
              <span style={{ fontFamily: 'var(--cth-font-mono)', fontSize: 11, color: 'var(--faes-text-muted)', flexShrink: 0 }}>
                {new Date(ev.ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
              </span>
            </div>
            {ev.detail && (
              <div style={{ fontSize: 12, color: 'var(--faes-text-muted)', marginTop: 2, wordBreak: 'break-word' }}>
                {ev.detail}
              </div>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}

export function EmptyState({
  icon = 'info',
  title,
  description,
  action
}: {
  icon?: NavIconName | 'info';
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        textAlign: 'center',
        padding: '28px 20px',
        gap: 8,
        color: 'var(--faes-text-muted)'
      }}
    >
      <div
        style={{
          width: 40,
          height: 40,
          borderRadius: 10,
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: 'var(--faes-elevated)',
          border: '1px solid var(--faes-border)'
        }}
      >
        <NavIcon name={icon === 'info' ? 'help' : icon} size={18} color="var(--faes-text-muted)" />
      </div>
      <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--faes-text)' }}>{title}</div>
      <div style={{ fontSize: 12, maxWidth: 360, lineHeight: '18px' }}>{description}</div>
      {action && <div style={{ marginTop: 6 }}>{action}</div>}
    </div>
  );
}

export function LoadingState({ label = 'Loading…' }: { label?: string }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24, gap: 10, color: 'var(--faes-text-muted)', fontSize: 13 }}>
      <NavIcon name="refresh" size={16} color="var(--faes-purple)" />
      <span>{label}</span>
    </div>
  );
}

export function ErrorState({ title = 'Unable to load', message, onRetry }: { title?: string; message: string; onRetry?: () => void }) {
  return (
    <div
      role="alert"
      style={{
        padding: 16,
        borderRadius: 'var(--faes-radius-md)',
        background: 'rgba(255, 100, 124, 0.10)',
        border: '1px solid rgba(255, 100, 124, 0.35)',
        display: 'flex',
        flexDirection: 'column',
        gap: 6
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--faes-error)', fontWeight: 600, fontSize: 13 }}>
        <NavIcon name="alert" size={16} color="var(--faes-error)" />
        <span>{title}</span>
      </div>
      <div style={{ fontSize: 12, color: 'var(--faes-text-muted)' }}>{message}</div>
      {onRetry && (
        <div>
          <button
            type="button"
            onClick={onRetry}
            style={{
              marginTop: 4,
              padding: '6px 12px',
              borderRadius: 'var(--faes-radius-sm)',
              border: '1px solid var(--faes-border-strong)',
              background: 'var(--faes-elevated)',
              color: 'var(--faes-text)',
              fontSize: 12,
              cursor: 'pointer'
            }}
          >
            Retry
          </button>
        </div>
      )}
    </div>
  );
}
