import type { IpcMain, IpcMainInvokeEvent } from 'electron';
import type { SkillScanMode, SkillScanReport } from '../../../shared/skillScan';
import type { createSkillScanService } from './skillScanService';

export interface SkillScanIpcDeps {
  ipcMain: Pick<IpcMain, 'handle'>;
  checkTrustedIpcSender: (evt: IpcMainInvokeEvent) => { ok: true } | { ok: false; error: string };
  service: ReturnType<typeof createSkillScanService>;
  isLlmOptedIn: () => boolean;
  getOsvDbPath?: () => string | undefined;
}

const VALID_MODES = new Set<SkillScanMode>(['static', 'enhanced', 'offline']);

export function registerSkillScanIpc(deps: SkillScanIpcDeps): void {
  const assertTrusted = (evt: IpcMainInvokeEvent): void => {
    const res = deps.checkTrustedIpcSender(evt);
    if (!res.ok) throw new Error(res.error);
  };

  deps.ipcMain.handle('faes:skillScanStatus', async (evt) => {
    assertTrusted(evt);
    return deps.service.getStatus();
  });

  deps.ipcMain.handle(
    'faes:skillScanRun',
    async (evt, targetPath: unknown, modeRaw: unknown, inspectDepsRaw: unknown) => {
      assertTrusted(evt);
      if (typeof targetPath !== 'string' || !targetPath.trim()) {
        throw new Error('Invalid skill scan target path.');
      }
      const mode: SkillScanMode =
        typeof modeRaw === 'string' && VALID_MODES.has(modeRaw as SkillScanMode)
          ? (modeRaw as SkillScanMode)
          : 'static';

      // Enhanced LLM mode requires explicit opt-in persisted in settings.
      const llmOptIn = mode === 'enhanced' && deps.isLlmOptedIn();
      if (mode === 'enhanced' && !llmOptIn) {
        throw new Error('Enhanced LLM scanning requires explicit user opt-in in Settings.');
      }

      return deps.service.scanLocalSkill({
        targetPath,
        mode,
        llmOptIn,
        osvDbPath: deps.getOsvDbPath?.(),
        inspectDependencies: inspectDepsRaw === true
      });
    }
  );

  deps.ipcMain.handle('faes:skillScanCancel', async (evt, scanId: unknown) => {
    assertTrusted(evt);
    if (typeof scanId !== 'string' || !scanId.trim()) return false;
    return deps.service.cancelScan(scanId);
  });

  deps.ipcMain.handle('faes:skillScanBaselineList', async (evt) => {
    assertTrusted(evt);
    return deps.service.listBaseline();
  });

  deps.ipcMain.handle('faes:skillScanBaselineAdd', async (evt, entry: unknown) => {
    assertTrusted(evt);
    if (!entry || typeof entry !== 'object') throw new Error('Invalid baseline entry.');
    const obj = entry as Record<string, unknown>;
    if (typeof obj.skillName !== 'string' || typeof obj.ruleId !== 'string') {
      throw new Error('Baseline entry requires skillName and ruleId.');
    }
    return deps.service.addBaseline({
      skillName: obj.skillName,
      ruleId: obj.ruleId,
      file: typeof obj.file === 'string' ? obj.file : '',
      reason: typeof obj.reason === 'string' ? obj.reason : 'User-approved baseline exception'
    });
  });

  deps.ipcMain.handle('faes:skillScanBaselineRemove', async (evt, id: unknown) => {
    assertTrusted(evt);
    if (typeof id !== 'string' || !id.trim()) throw new Error('Invalid baseline id.');
    return deps.service.removeBaseline(id);
  });

  deps.ipcMain.handle('faes:skillScanExport', async (evt, report: unknown, format: unknown) => {
    assertTrusted(evt);
    if (!report || typeof report !== 'object') throw new Error('Invalid scan report.');
    const fmt =
      format === 'markdown' || format === 'sarif' || format === 'json' ? format : 'json';
    return deps.service.exportReport(report as SkillScanReport, fmt);
  });
}
