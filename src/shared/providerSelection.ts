import { AGENT_PROVIDER_PRESETS, type AgentProvider } from './agentProvider';
import type { ProviderCliProbe } from './cliProbe';
import type { ToolStatus } from './toolCatalog';

/**
 * Pick the initial provider when opening Add Agent:
 * - If a hire manifest explicitly names a provider, honor it.
 * - Otherwise, if `preferred` is already installed on this machine, keep it.
 * - Otherwise, if another supported preset CLI is installed, prefer the first
 *   installed one so the user does not land on a missing-Claude screen by surprise.
 * - Fall back to `preferred` when nothing is installed yet.
 */
export function pickInitialProvider(
  preferred: AgentProvider,
  tools: readonly ToolStatus[],
  explicitProvider?: AgentProvider
): AgentProvider {
  if (explicitProvider) return explicitProvider;
  const engineTools = tools.filter((t) => t.kind === 'engine');
  const preferredTool = engineTools.find((t) => t.id === preferred);
  if (preferredTool?.found) return preferred;
  const firstInstalled = engineTools.find(
    (t) => t.found && AGENT_PROVIDER_PRESETS.some((p) => p.id === t.id)
  );
  return (firstInstalled?.id as AgentProvider | undefined) ?? preferred;
}

/**
 * Choose the best provider-specific install command to display to the user
 * (preferring npm installCommand when available, else nativeInstallCommand).
 */
export function providerInstallInstruction(
  probe: Pick<ProviderCliProbe, 'installCommand' | 'nativeInstallCommand'>
): string | null {
  return probe.installCommand || probe.nativeInstallCommand || null;
}
