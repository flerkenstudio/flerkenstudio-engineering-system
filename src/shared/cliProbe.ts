import type { AgentProvider } from './agentProvider';

export type ProviderSignInStatus = 'signed-in' | 'signed-out' | 'unknown';

export interface ProviderCliProbe {
  provider: AgentProvider | string;
  supported: boolean;
  label: string;
  bin: string;
  installed: boolean;
  executable: boolean;
  path: string | null;
  version: string | null;
  signIn: ProviderSignInStatus;
  hasSignInCheck: boolean;
  installCommand: string | null;
  nativeInstallCommand: string | null;
  docsUrl?: string;
  error?: string;
}
