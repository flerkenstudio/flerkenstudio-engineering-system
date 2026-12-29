import { useEffect, useMemo, useRef, useState } from 'react';
import { useStore } from '@/store/store';
import type { LocalSkill } from '../../../../preload';
import { NAV_ITEMS, type NavRoute } from './navConfig';
import { NavIcon, type NavIconName } from './NavIcons';

export interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  onNavigate: (route: NavRoute) => void;
  skills: LocalSkill[];
}

interface PaletteItem {
  id: string;
  title: string;
  subtitle: string;
  category: 'Navigation' | 'Agents' | 'Projects' | 'Skills' | 'Actions';
  icon: NavIconName;
  run: () => void;
}

const LS_RECENT = 'faes.recentCommands';

function loadRecent(): string[] {
  try {
    const raw = window.localStorage.getItem(LS_RECENT);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function saveRecent(ids: string[]): void {
  try {
    window.localStorage.setItem(LS_RECENT, JSON.stringify(ids.slice(0, 6)));
  } catch { /* noop */ }
}

export function CommandPalette({ open, onClose, onNavigate, skills }: CommandPaletteProps) {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const [recentIds, setRecentIds] = useState<string[]>(loadRecent);
  const inputRef = useRef<HTMLInputElement>(null);

  const agents = useStore((s) => s.agents);
  const selectAgent = useStore((s) => s.select);
  const setAddAgentOpen = useStore((s) => s.setAddAgentOpen);
  const setIdeOpen = useStore((s) => s.setIdeOpen);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIndex(0);
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  const allItems = useMemo<PaletteItem[]>(() => {
    const items: PaletteItem[] = [];

    for (const nav of NAV_ITEMS) {
      items.push({
        id: `nav:${nav.id}`,
        title: nav.label,
        subtitle: nav.description,
        category: 'Navigation',
        icon: nav.icon,
        run: () => onNavigate(nav.id)
      });
    }

    items.push(
      {
        id: 'action:add-agent',
        title: 'Start New Agent',
        subtitle: 'Spawn or configure a new AI agent',
        category: 'Actions',
        icon: 'plus',
        run: () => setAddAgentOpen(true)
      },
      {
        id: 'action:open-ide',
        title: 'Open Code IDE',
        subtitle: 'Launch the integrated Monaco workspace',
        category: 'Actions',
        icon: 'projects',
        run: () => setIdeOpen(true)
      }
    );

    for (const agent of agents) {
      items.push({
        id: `agent:${agent.id}`,
        title: agent.name,
        subtitle: `${agent.status} • ${agent.description || agent.cwd}`,
        category: 'Agents',
        icon: 'agents',
        run: () => {
          selectAgent(agent.id);
          onNavigate('swarm-office');
        }
      });
    }

    const uniqueCwds = Array.from(new Set(agents.map((a) => a.cwd).filter(Boolean)));
    for (const cwd of uniqueCwds) {
      const name = cwd.split(/[\\/]/).filter(Boolean).pop() ?? cwd;
      items.push({
        id: `project:${cwd}`,
        title: name,
        subtitle: cwd,
        category: 'Projects',
        icon: 'folder',
        run: () => onNavigate('projects')
      });
    }

    for (const skill of skills.slice(0, 80)) {
      items.push({
        id: `skill:${skill.id}`,
        title: skill.name,
        subtitle: `${skill.provenance ?? skill.scope} • ${skill.description}`,
        category: 'Skills',
        icon: 'skills',
        run: () => onNavigate('skills')
      });
    }

    return items;
  }, [agents, skills, onNavigate, selectAgent, setAddAgentOpen, setIdeOpen]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) {
      const recent = recentIds
        .map((id) => allItems.find((i) => i.id === id))
        .filter((x): x is PaletteItem => Boolean(x));
      const rest = allItems.filter((i) => !recentIds.includes(i.id)).slice(0, 14);
      return [...recent, ...rest];
    }
    return allItems
      .filter(
        (i) =>
          i.title.toLowerCase().includes(q) ||
          i.subtitle.toLowerCase().includes(q) ||
          i.category.toLowerCase().includes(q)
      )
      .slice(0, 20);
  }, [allItems, query, recentIds]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  if (!open) return null;

  const execute = (item: PaletteItem) => {
    const nextRecent = [item.id, ...recentIds.filter((id) => id !== item.id)].slice(0, 6);
    setRecentIds(nextRecent);
    saveRecent(nextRecent);
    onClose();
    item.run();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Global Command Palette"
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1200,
        background: 'rgba(6, 8, 16, 0.72)',
        backdropFilter: 'blur(6px)',
        display: 'flex',
        alignItems: 'flex-start',
        justifyContent: 'center',
        paddingTop: '11vh'
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            e.preventDefault();
            onClose();
          } else if (e.key === 'ArrowDown') {
            e.preventDefault();
            setActiveIndex((i) => (filtered.length > 0 ? (i + 1) % filtered.length : 0));
          } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            setActiveIndex((i) => (filtered.length > 0 ? (i - 1 + filtered.length) % filtered.length : 0));
          } else if (e.key === 'Enter') {
            e.preventDefault();
            const item = filtered[activeIndex];
            if (item) execute(item);
          }
        }}
        style={{
          width: 'min(620px, calc(100vw - 32px))',
          background: 'var(--faes-panel)',
          border: '1px solid var(--faes-border-strong)',
          borderRadius: 'var(--faes-radius-lg)',
          boxShadow: '0 24px 60px rgba(0, 0, 0, 0.6)',
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column'
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            padding: '12px 16px',
            borderBottom: '1px solid var(--faes-border)'
          }}
        >
          <NavIcon name="search" size={16} color="var(--faes-purple)" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Type a command, module, agent, project, or skill…"
            aria-label="Search commands"
            style={{
              flex: 1,
              background: 'transparent',
              border: 'none',
              outline: 'none',
              color: 'var(--faes-text)',
              fontSize: 14
            }}
          />
          <kbd
            style={{
              fontFamily: 'var(--cth-font-mono)',
              fontSize: 11,
              padding: '2px 6px',
              borderRadius: 4,
              background: 'var(--faes-elevated)',
              border: '1px solid var(--faes-border)',
              color: 'var(--faes-text-muted)'
            }}
          >
            ESC
          </kbd>
        </div>

        <div style={{ maxHeight: 380, overflowY: 'auto', padding: 8 }}>
          {filtered.length === 0 ? (
            <div style={{ padding: '28px 16px', textAlign: 'center', color: 'var(--faes-text-muted)', fontSize: 13 }}>
              No matching commands, agents, projects, or skills for “{query}”.
            </div>
          ) : (
            filtered.map((item, idx) => {
              const selected = idx === activeIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => execute(item)}
                  style={{
                    width: '100%',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 12,
                    padding: '9px 12px',
                    borderRadius: 'var(--faes-radius-sm)',
                    border: 'none',
                    background: selected ? 'var(--faes-purple-soft)' : 'transparent',
                    color: 'var(--faes-text)',
                    textAlign: 'left',
                    cursor: 'pointer'
                  }}
                >
                  <NavIcon
                    name={item.icon}
                    size={16}
                    color={selected ? 'var(--faes-purple)' : 'var(--faes-text-muted)'}
                  />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 13, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {item.title}
                    </div>
                    <div style={{ fontSize: 11, color: 'var(--faes-text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {item.subtitle}
                    </div>
                  </div>
                  <span
                    style={{
                      fontSize: 10,
                      fontWeight: 600,
                      padding: '2px 7px',
                      borderRadius: 999,
                      background: 'var(--faes-elevated)',
                      color: 'var(--faes-text-muted)',
                      flexShrink: 0
                    }}
                  >
                    {item.category}
                  </span>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
