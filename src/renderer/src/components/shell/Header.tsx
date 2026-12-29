import type { CSSProperties } from 'react';
import { windowBarRef, OWN_FRAME } from '@/design/windowChrome';
import { WindowMenuButton } from '@/components/WindowMenuButton';
import { UpdateBadge } from '@/components/UpdateBadge';
import { LimitsChip } from '@/components/limits/LimitsChip';
import { NavIcon } from './NavIcons';
import type { NavRoute } from './navConfig';
import brandLogo from '@brand/logo.png?url';

export interface HeaderProps {
  activeRoute: NavRoute;
  onNavigate: (route: NavRoute) => void;
  onOpenCommandPalette: () => void;
  onToggleNotifications: () => void;
  unreadNotifications: number;
  appTheme: 'light' | 'dark';
  onToggleTheme: () => void;
  onReplayTutorial: () => void;
  fullscreenActive: boolean;
  onToggleFocusMode: () => void;
  autoMode: boolean;
}

const ICON_BTN: CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  width: 30,
  height: 30,
  borderRadius: 'var(--faes-radius-sm)',
  border: '1px solid var(--faes-border)',
  background: 'var(--faes-panel)',
  color: 'var(--faes-text-muted)',
  cursor: 'pointer',
  position: 'relative',
  padding: 0
};

export function Header({
  activeRoute,
  onNavigate,
  onOpenCommandPalette,
  onToggleNotifications,
  unreadNotifications,
  appTheme,
  onToggleTheme,
  onReplayTutorial,
  fullscreenActive,
  onToggleFocusMode,
  autoMode
}: HeaderProps) {
  return (
    <header
      ref={windowBarRef}
      className="cth-titlebar-drag cth-window-bar cth-window-bar-flat"
      data-window-bar-color="var(--faes-sidebar)"
      style={{
        height: 44,
        minHeight: 44,
        background: 'var(--faes-sidebar)',
        borderBottom: '1px solid var(--faes-border)',
        display: 'flex',
        alignItems: 'center',
        paddingLeft: OWN_FRAME ? 12 : 92,
        paddingRight: 12,
        gap: 10,
        userSelect: 'none'
      }}
    >
      <WindowMenuButton />
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0, overflow: 'hidden', flexShrink: 1 }}>
        {!OWN_FRAME && (
          <img
            src={brandLogo}
            alt="FlerkenStudio FAES"
            style={{ height: 20, width: 'auto', display: 'block', borderRadius: 4, flexShrink: 0 }}
          />
        )}
        <span
          style={{
            fontSize: 13,
            fontWeight: 700,
            letterSpacing: '-0.01em',
            color: 'var(--faes-text)',
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis'
          }}
        >
          FlerkenStudio FAES
        </span>
        <span
          style={{
            fontFamily: 'var(--cth-font-mono)',
            fontSize: 10,
            fontWeight: 600,
            padding: '2px 6px',
            borderRadius: 999,
            background: 'var(--faes-purple-soft)',
            color: 'var(--faes-purple)',
            border: '1px solid rgba(155, 92, 255, 0.35)',
            flexShrink: 0
          }}
        >
          v4.1
        </span>
        <UpdateBadge />
        <span
          className="faes-hide-narrow"
          style={{
            fontSize: 11,
            color: autoMode ? 'var(--faes-success)' : 'var(--faes-text-muted)',
            padding: '2px 7px',
            borderRadius: 999,
            background: autoMode ? 'rgba(53, 217, 154, 0.12)' : 'var(--faes-panel)',
            border: '1px solid var(--faes-border)',
            whiteSpace: 'nowrap',
            flexShrink: 0
          }}
        >
          {autoMode ? 'Auto ON' : 'Auto OFF'}
        </span>
      </div>

      {/* Global Command Palette trigger */}
      <div style={{ flex: '1 1 180px', display: 'flex', justifyContent: 'center', minWidth: 110 }}>
        <button
          type="button"
          className="cth-titlebar-nodrag"
          onClick={onOpenCommandPalette}
          aria-label="Open command palette (Ctrl+K)"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            width: '100%',
            maxWidth: 360,
            height: 30,
            padding: '0 10px',
            borderRadius: 'var(--faes-radius-sm)',
            border: '1px solid var(--faes-border)',
            background: 'var(--faes-bg)',
            color: 'var(--faes-text-muted)',
            fontSize: 12,
            cursor: 'pointer'
          }}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            <NavIcon name="search" size={14} />
            <span>Search commands, agents, skills…</span>
          </span>
          <kbd
            style={{
              fontFamily: 'var(--cth-font-mono)',
              fontSize: 10,
              padding: '1px 5px',
              borderRadius: 4,
              background: 'var(--faes-elevated)',
              border: '1px solid var(--faes-border)',
              color: 'var(--faes-text-muted)',
              flexShrink: 0
            }}
          >
            Ctrl+K
          </kbd>
        </button>
      </div>

      <div className="cth-titlebar-nodrag" style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
        <LimitsChip />

        <button
          type="button"
          onClick={() => onNavigate('swarm-office')}
          title="Open Swarm Office"
          aria-label="Open Swarm Office"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            height: 30,
            padding: '0 10px',
            borderRadius: 'var(--faes-radius-sm)',
            border: activeRoute === 'swarm-office'
              ? '1px solid rgba(155, 92, 255, 0.55)'
              : '1px solid var(--faes-border)',
            background: activeRoute === 'swarm-office' ? 'var(--faes-purple-soft)' : 'var(--faes-panel)',
            color: activeRoute === 'swarm-office' ? 'var(--faes-text)' : 'var(--faes-text-muted)',
            fontSize: 12,
            fontWeight: 600,
            cursor: 'pointer',
            whiteSpace: 'nowrap'
          }}
        >
          <NavIcon name="swarm" size={14} color={activeRoute === 'swarm-office' ? 'var(--faes-purple)' : 'currentColor'} />
          <span className="faes-hide-narrow">Swarm Office</span>
        </button>

        <button
          type="button"
          onClick={onToggleNotifications}
          title="Notifications"
          aria-label={`Notifications (${unreadNotifications} unread)`}
          style={ICON_BTN}
        >
          <NavIcon name="bell" size={15} />
          {unreadNotifications > 0 && (
            <span
              style={{
                position: 'absolute',
                top: -3,
                right: -3,
                minWidth: 15,
                height: 15,
                padding: '0 4px',
                borderRadius: 999,
                background: 'var(--faes-error)',
                color: '#FFFFFF',
                fontFamily: 'var(--cth-font-figures)',
                fontSize: 9,
                fontWeight: 700,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}
            >
              {unreadNotifications > 99 ? '99+' : unreadNotifications}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={onToggleTheme}
          title={appTheme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
          aria-label="Toggle theme"
          style={ICON_BTN}
        >
          <NavIcon name={appTheme === 'dark' ? 'sun' : 'moon'} size={15} />
        </button>

        <button
          type="button"
          onClick={onReplayTutorial}
          title="Tutorial & Help"
          aria-label="Replay onboarding tutorial"
          style={ICON_BTN}
        >
          <NavIcon name="help" size={15} />
        </button>

        <button
          type="button"
          onClick={onToggleFocusMode}
          title={fullscreenActive ? 'Exit focus mode (Esc)' : 'Focus mode'}
          aria-label="Toggle focus mode"
          style={ICON_BTN}
        >
          <NavIcon name={fullscreenActive ? 'minimize' : 'maximize'} size={15} />
        </button>
      </div>
    </header>
  );
}
