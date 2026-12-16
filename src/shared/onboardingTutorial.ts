/**
 * Shared contract, step definitions, contextual tips, and defensive state
 * normalization for the FlerkenStudio Interactive First-Time User Onboarding
 * Tutorial.
 *
 * Pure module (no Electron, React, or Node FS dependencies) so both main-process
 * config validation and renderer UI/unit tests share one source of truth.
 */

export type TutorialStatus = 'pending' | 'completed' | 'skipped';

export type TutorialStepId =
  | 'welcome'
  | 'provider'
  | 'create-agent'
  | 'instruct-tasks'
  | 'monitor'
  | 'skills-settings-security';

export type ContextualTipId =
  | 'add-agent'
  | 'cli-provider'
  | 'message-agent'
  | 'task-queue'
  | 'terminal'
  | 'git'
  | 'skills'
  | 'settings';

export interface TutorialStepSpec {
  id: TutorialStepId;
  index: number;
  titleKey: string;
  defaultTitle: string;
  summaryKey: string;
  defaultSummary: string;
  bullets: ReadonlyArray<{ key: string; defaultText: string }>;
  /** Optional `data-tutorial-target` attribute value to spotlight in the DOM. */
  targetSelector?: string;
  targetLabel?: string;
}

export interface ContextualTipSpec {
  id: ContextualTipId;
  titleKey: string;
  defaultTitle: string;
  bodyKey: string;
  defaultBody: string;
}

export interface OnboardingTutorialState {
  status: TutorialStatus;
  dontShowAgain: boolean;
  lastStep: number;
  dismissedTips: ContextualTipId[];
  updatedAt?: number;
}

export const TUTORIAL_STEPS: readonly TutorialStepSpec[] = [
  {
    id: 'welcome',
    index: 0,
    titleKey: 'tutorial.steps.welcome.title',
    defaultTitle: 'Welcome to FlerkenStudio & Swarm Office',
    summaryKey: 'tutorial.steps.welcome.summary',
    defaultSummary:
      'Your local-first workspace for coordinating a team of AI coding agents.',
    bullets: [
      {
        key: 'tutorial.steps.welcome.b1',
        defaultText:
          'The Swarm Office floor visualizes your orchestrator and active agents in real time.'
      },
      {
        key: 'tutorial.steps.welcome.b2',
        defaultText:
          'The bottom Agent Strip lets you switch between agents, check status, or spawn new teammates.'
      }
    ],
    targetSelector: '[data-tutorial-target="swarm-office"]',
    targetLabel: 'Swarm Office'
  },
  {
    id: 'provider',
    index: 1,
    titleKey: 'tutorial.steps.provider.title',
    defaultTitle: 'Select a Supported Coding CLI Provider',
    summaryKey: 'tutorial.steps.provider.summary',
    defaultSummary:
      'FlerkenStudio runs real coding CLIs you already have installed on your machine.',
    bullets: [
      {
        key: 'tutorial.steps.provider.b1',
        defaultText:
          'Choose from Claude Code, Codex, Gemini, Antigravity, OpenCode, Cursor, Copilot, or Qwen.'
      },
      {
        key: 'tutorial.steps.provider.b2',
        defaultText:
          'Each agent can use its own provider and model, with automatic CLI readiness checks.'
      }
    ],
    targetSelector: '[data-tutorial-target="add-agent-btn"]',
    targetLabel: 'Add Agent & Provider Selection'
  },
  {
    id: 'create-agent',
    index: 2,
    titleKey: 'tutorial.steps.createAgent.title',
    defaultTitle: 'Create & Configure Your First AI Agent',
    summaryKey: 'tutorial.steps.createAgent.summary',
    defaultSummary:
      'Click "+ add agent" in the bottom strip to hire a specialized teammate.',
    bullets: [
      {
        key: 'tutorial.steps.createAgent.b1',
        defaultText:
          'Pick a quick role template (Repo Janitor, Bug Triager, Docs Writer) or write a custom goal.'
      },
      {
        key: 'tutorial.steps.createAgent.b2',
        defaultText:
          'Optionally isolate the agent in its own Git worktree so parallel edits never collide.'
      }
    ],
    targetSelector: '[data-tutorial-target="add-agent-btn"]',
    targetLabel: '+ add agent'
  },
  {
    id: 'instruct-tasks',
    index: 3,
    titleKey: 'tutorial.steps.instructTasks.title',
    defaultTitle: 'Send Instructions & Assign Tasks',
    summaryKey: 'tutorial.steps.instructTasks.summary',
    defaultSummary:
      'Direct agents one-on-one or coordinate work across the whole floor.',
    bullets: [
      {
        key: 'tutorial.steps.instructTasks.b1',
        defaultText:
          'Use the Message Queue Composer below any terminal to queue follow-ups without interrupting.'
      },
      {
        key: 'tutorial.steps.instructTasks.b2',
        defaultText:
          'Track multi-step work in the Command Center Tasks board (Todo, Doing, Blocked, Done).'
      }
    ],
    targetSelector: '[data-tutorial-target="sidebar-panel"]',
    targetLabel: 'Agent Panel & Composer'
  },
  {
    id: 'monitor',
    index: 4,
    titleKey: 'tutorial.steps.monitor.title',
    defaultTitle: 'Monitor Agents in Real Time',
    summaryKey: 'tutorial.steps.monitor.summary',
    defaultSummary:
      'Inspect every agent’s work from five dedicated tabs in the right sidebar.',
    bullets: [
      {
        key: 'tutorial.steps.monitor.b1',
        defaultText:
          'Terminal streams live PTY output; History shows the structured conversation record.'
      },
      {
        key: 'tutorial.steps.monitor.b2',
        defaultText:
          'Git tracks branch diffs, Messages shows team threads, and Traces visualizes tool calls.'
      }
    ],
    targetSelector: '[data-tutorial-target="sidebar-tabs"]',
    targetLabel: 'Terminal · History · Git · Messages · Traces'
  },
  {
    id: 'skills-settings-security',
    index: 5,
    titleKey: 'tutorial.steps.security.title',
    defaultTitle: 'Skills, Settings & Security Features',
    summaryKey: 'tutorial.steps.security.summary',
    defaultSummary:
      'Extend agent capabilities and keep repositories safe with built-in guardrails.',
    bullets: [
      {
        key: 'tutorial.steps.security.b1',
        defaultText:
          'Skills (in Command Center) lists 46 bundled FAES & Munder Difflin skills plus browsable packs.'
      },
      {
        key: 'tutorial.steps.security.b2',
        defaultText:
          'Settings lets you configure engines, MCP servers, Secret Guard (staged commit scan), and Verification Ledger.'
      }
    ],
    targetSelector: '[data-tutorial-target="settings-btn"]',
    targetLabel: 'Settings'
  }
] as const;

export const TUTORIAL_STEP_COUNT = TUTORIAL_STEPS.length;

export const CONTEXTUAL_TIPS: Record<ContextualTipId, ContextualTipSpec> = {
  'add-agent': {
    id: 'add-agent',
    titleKey: 'tutorial.tips.addAgent.title',
    defaultTitle: 'Hiring an Agent',
    bodyKey: 'tutorial.tips.addAgent.body',
    defaultBody:
      'Pick a role template or enter a standing goal, then choose a workspace folder or isolated worktree.'
  },
  'cli-provider': {
    id: 'cli-provider',
    titleKey: 'tutorial.tips.cliProvider.title',
    defaultTitle: 'CLI Provider Selection',
    bodyKey: 'tutorial.tips.cliProvider.body',
    defaultBody:
      'Green badges indicate CLIs detected on PATH. Each agent keeps its own provider and model.'
  },
  'message-agent': {
    id: 'message-agent',
    titleKey: 'tutorial.tips.messageAgent.title',
    defaultTitle: 'Message Queue',
    bodyKey: 'tutorial.tips.messageAgent.body',
    defaultBody:
      'Type here even while the agent is busy—queued messages send automatically once it goes idle.'
  },
  'task-queue': {
    id: 'task-queue',
    titleKey: 'tutorial.tips.taskQueue.title',
    defaultTitle: 'Task Queue',
    bodyKey: 'tutorial.tips.taskQueue.body',
    defaultBody:
      'Track Todo, Doing, Blocked, and Done cards across your swarm, or click a card to assign it.'
  },
  terminal: {
    id: 'terminal',
    titleKey: 'tutorial.tips.terminal.title',
    defaultTitle: 'Live Terminal',
    bodyKey: 'tutorial.tips.terminal.body',
    defaultBody:
      'This is the agent’s interactive PTY. You can type directly or expand it into Focus Mode.'
  },
  git: {
    id: 'git',
    titleKey: 'tutorial.tips.git.title',
    defaultTitle: 'Git Inspector',
    bodyKey: 'tutorial.tips.git.body',
    defaultBody:
      'Review branch status, commit history, and run FAES Verification Ledger checks when enabled.'
  },
  skills: {
    id: 'skills',
    titleKey: 'tutorial.tips.skills.title',
    defaultTitle: 'Agent Skills',
    bodyKey: 'tutorial.tips.skills.body',
    defaultBody:
      'Inspect installed FAES and project skills or browse community skill packs.'
  },
  settings: {
    id: 'settings',
    titleKey: 'tutorial.tips.settings.title',
    defaultTitle: 'Settings & Guardrails',
    bodyKey: 'tutorial.tips.settings.body',
    defaultBody:
      'Configure CLI engines, MCP servers, FAES Secret Guard, Verification Ledger, or replay the tutorial.'
  }
};

const VALID_STATUSES = new Set<TutorialStatus>(['pending', 'completed', 'skipped']);
const VALID_TIP_IDS = new Set<ContextualTipId>(Object.keys(CONTEXTUAL_TIPS) as ContextualTipId[]);

export const DEFAULT_ONBOARDING_TUTORIAL_STATE: OnboardingTutorialState = {
  status: 'pending',
  dontShowAgain: false,
  lastStep: 0,
  dismissedTips: []
};

export function clampTutorialStep(step: unknown): number {
  if (typeof step !== 'number' || !Number.isFinite(step)) return 0;
  const floored = Math.floor(step);
  if (floored < 0) return 0;
  if (floored >= TUTORIAL_STEP_COUNT) return TUTORIAL_STEP_COUNT - 1;
  return floored;
}

/**
 * Safely normalizes unknown/corrupt/missing persisted tutorial state into a
 * valid `OnboardingTutorialState`. Never throws.
 */
export function normalizeOnboardingTutorialState(raw: unknown): OnboardingTutorialState {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ...DEFAULT_ONBOARDING_TUTORIAL_STATE, dismissedTips: [] };
  }
  const obj = raw as Record<string, unknown>;
  const status: TutorialStatus =
    typeof obj.status === 'string' && VALID_STATUSES.has(obj.status as TutorialStatus)
      ? (obj.status as TutorialStatus)
      : 'pending';
  const dontShowAgain = obj.dontShowAgain === true;
  const lastStep = clampTutorialStep(obj.lastStep);
  const dismissedTips: ContextualTipId[] = [];
  if (Array.isArray(obj.dismissedTips)) {
    const seen = new Set<ContextualTipId>();
    for (const item of obj.dismissedTips) {
      if (
        typeof item === 'string' &&
        VALID_TIP_IDS.has(item as ContextualTipId) &&
        !seen.has(item as ContextualTipId)
      ) {
        seen.add(item as ContextualTipId);
        dismissedTips.push(item as ContextualTipId);
      }
    }
  }
  const updatedAt =
    typeof obj.updatedAt === 'number' && Number.isFinite(obj.updatedAt) && obj.updatedAt > 0
      ? obj.updatedAt
      : undefined;

  return {
    status,
    dontShowAgain,
    lastStep,
    dismissedTips,
    ...(updatedAt !== undefined ? { updatedAt } : {})
  };
}

/**
 * Auto-show on first launch only when status is still `pending` and the user
 * has not checked "Don't show again".
 */
export function shouldAutoShowTutorial(raw: unknown): boolean {
  const s = normalizeOnboardingTutorialState(raw);
  return s.status === 'pending' && !s.dontShowAgain;
}

export function isContextualTipDismissed(raw: unknown, tipId: ContextualTipId): boolean {
  const s = normalizeOnboardingTutorialState(raw);
  return s.dismissedTips.includes(tipId);
}

export type TutorialAction =
  | { type: 'next' }
  | { type: 'back' }
  | { type: 'goTo'; step: number }
  | { type: 'skip'; dontShowAgain?: boolean }
  | { type: 'finish'; dontShowAgain?: boolean }
  | { type: 'close'; dontShowAgain?: boolean }
  | { type: 'replay' }
  | { type: 'setDontShowAgain'; value: boolean }
  | { type: 'dismissTip'; tipId: ContextualTipId }
  | { type: 'resetTips' };

export function applyTutorialAction(
  currentRaw: unknown,
  action: TutorialAction,
  now: number = Date.now()
): OnboardingTutorialState {
  const current = normalizeOnboardingTutorialState(currentRaw);

  switch (action.type) {
    case 'next':
      return {
        ...current,
        lastStep: clampTutorialStep(current.lastStep + 1),
        updatedAt: now
      };
    case 'back':
      return {
        ...current,
        lastStep: clampTutorialStep(current.lastStep - 1),
        updatedAt: now
      };
    case 'goTo':
      return {
        ...current,
        lastStep: clampTutorialStep(action.step),
        updatedAt: now
      };
    case 'skip':
      return {
        ...current,
        status: 'skipped',
        dontShowAgain: action.dontShowAgain ?? true,
        updatedAt: now
      };
    case 'finish':
      return {
        ...current,
        status: 'completed',
        dontShowAgain: action.dontShowAgain ?? true,
        lastStep: TUTORIAL_STEP_COUNT - 1,
        updatedAt: now
      };
    case 'close':
      return {
        ...current,
        status: current.status === 'completed' ? 'completed' : 'skipped',
        dontShowAgain: action.dontShowAgain ?? current.dontShowAgain,
        updatedAt: now
      };
    case 'replay':
      return {
        ...current,
        lastStep: 0,
        updatedAt: now
      };
    case 'setDontShowAgain':
      return {
        ...current,
        dontShowAgain: action.value,
        updatedAt: now
      };
    case 'dismissTip': {
      if (!VALID_TIP_IDS.has(action.tipId)) return current;
      if (current.dismissedTips.includes(action.tipId)) return current;
      return {
        ...current,
        dismissedTips: [...current.dismissedTips, action.tipId],
        updatedAt: now
      };
    }
    case 'resetTips':
      return {
        ...current,
        dismissedTips: [],
        updatedAt: now
      };
  }
}
