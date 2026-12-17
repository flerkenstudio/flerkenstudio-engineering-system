import { NAV_ITEMS, type NavRoute } from './navConfig';
import { NavIcon } from './NavIcons';

export interface SidebarProps {
  activeRoute: NavRoute;
  onNavigate: (route: NavRoute) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  badges?: Partial<Record<NavRoute, number | string>>;
}

const SECTION_LABELS: Record<'core' | 'engineering' | 'system', string> = {
  core: 'COMMAND',
  engineering: 'ENGINEERING',
  system: 'SYSTEM'
};

export function Sidebar({
  activeRoute,
  onNavigate,
  collapsed,
  onToggleCollapse,
  badges
}: SidebarProps) {
  const sections: Array<'core' | 'engineering' | 'system'> = ['core', 'engineering', 'system'];

  return (
    <aside
      aria-label="Primary Navigation"
      style={{
        width: collapsed ? 64 : 228,
        minWidth: collapsed ? 64 : 228,
        background: 'var(--faes-sidebar)',
        borderRight: '1px solid var(--faes-border)',
        display: 'flex',
        flexDirection: 'column',
        transition: 'width 160ms ease, min-width 160ms ease',
        userSelect: 'none',
        zIndex: 20
      }}
    >
      <div
        className="cth-scroll-hidden"
        style={{
          flex: 1,
          overflowY: 'auto',
          padding: collapsed ? '12px 8px' : '12px 10px',
          display: 'flex',
          flexDirection: 'column',
          gap: 14
        }}
      >
        {sections.map((section) => {
          const items = NAV_ITEMS.filter((i) => i.section === section);
          return (
            <div key={section} style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
              {!collapsed && (
                <div
                  style={{
                    fontSize: 10,
                    fontWeight: 700,
                    letterSpacing: '0.08em',
                    color: 'var(--faes-text-muted)',
                    padding: '0 10px 4px',
                    opacity: 0.75
                  }}
                >
                  {SECTION_LABELS[section]}
                </div>
              )}
              {items.map((item) => {
                const active = activeRoute === item.id;
                const badge = badges?.[item.id];
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onNavigate(item.id)}
                    title={collapsed ? `${item.label} — ${item.description}` : item.description}
                    aria-current={active ? 'page' : undefined}
                    aria-label={item.label}
                    className="faes-nav-item"
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: collapsed ? 'center' : 'flex-start',
                      gap: 10,
                      height: 36,
                      minHeight: 36,
                      padding: collapsed ? '0 8px' : '0 10px',
                      borderRadius: 'var(--faes-radius-sm)',
                      border: active
                        ? '1px solid rgba(155, 92, 255, 0.45)'
                        : '1px solid transparent',
                      background: active ? 'var(--faes-purple-soft)' : 'transparent',
                      color: active ? 'var(--faes-text)' : 'var(--faes-text-muted)',
                      fontSize: 13,
                      fontWeight: active ? 600 : 500,
                      cursor: 'pointer',
                      width: '100%',
                      position: 'relative'
                    }}
                  >
                    <NavIcon
                      name={item.icon}
                      size={16}
                      color={active ? 'var(--faes-purple)' : 'currentColor'}
                    />
                    {!collapsed && (
                      <span
                        style={{
                          flex: 1,
                          textAlign: 'left',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap'
                        }}
                      >
                        {item.label}
                      </span>
                    )}
                    {!collapsed && badge !== undefined && badge !== 0 && (
                      <span
                        style={{
                          fontFamily: 'var(--cth-font-figures)',
                          fontSize: 11,
                          fontWeight: 600,
                          padding: '1px 6px',
                          borderRadius: 999,
                          background: active ? 'var(--faes-purple)' : 'var(--faes-elevated)',
                          color: active ? '#FFFFFF' : 'var(--faes-text-muted)'
                        }}
                      >
                        {badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          );
        })}
      </div>

      <div
        style={{
          padding: collapsed ? '10px 8px' : '10px 12px',
          borderTop: '1px solid var(--faes-border)',
          display: 'flex',
          justifyContent: collapsed ? 'center' : 'flex-end'
        }}
      >
        <button
          type="button"
          onClick={onToggleCollapse}
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className="faes-nav-item"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 6,
            height: 30,
            padding: collapsed ? '0 8px' : '0 10px',
            borderRadius: 'var(--faes-radius-sm)',
            border: '1px solid var(--faes-border)',
            background: 'var(--faes-panel)',
            color: 'var(--faes-text-muted)',
            fontSize: 12,
            cursor: 'pointer',
            width: collapsed ? '100%' : 'auto'
          }}
        >
          <NavIcon name={collapsed ? 'chevron-right' : 'chevron-left'} size={14} />
          {!collapsed && <span>Collapse</span>}
        </button>
      </div>
    </aside>
  );
}
