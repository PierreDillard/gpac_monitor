import { TabPIDData } from '@/types/ui';

/**
 * Get status badge info for individual PID
 */
export const getPIDStatusBadge = (pid: TabPIDData) => {
  if (pid.stats?.disconnected)
    return { text: 'Disconnected', variant: 'destructive' as const };
  if (pid.would_block)
    return { text: 'Blocked', variant: 'destructive' as const };
  if (pid.eos) return { text: 'EOS', variant: 'secondary' as const };
  if (pid.playing) return { text: 'Playing', variant: 'default' as const };
  // EOS is shown at card level, not on individual PIDs
  if (pid.eos) return null;
  return { text: 'Idle', variant: 'outline' as const };
};

/**
 * Calculate global status for multiple inputs/outputs
 */
export const getGlobalStatus = (pids: TabPIDData[], itemCount: number) => {
  const totalErrors = pids.filter((pid) => pid.stats?.disconnected).length;
  const totalBlocked = pids.filter((pid) => pid.would_block).length;
  const totalActive = pids.filter((pid) => pid.playing).length;
  const totalEos = pids.filter((pid) => pid.eos).length;

  return {
    totalItems: itemCount,
    totalPids: pids.length,
    errors: totalErrors,
    blocked: totalBlocked,
    active: totalActive,
    eos: totalEos,
  };
};
