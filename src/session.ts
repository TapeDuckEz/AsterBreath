import { normalizeSettings, PACES, type Settings } from "./settings.ts";
export const ROUND_REST_MS=5000;
export type BreathPhase = "inhale" | "exhale" | "retention" | "recoveryInhale" | "recoveryHold" | "recoveryExhale";
export type Phase = BreathPhase | "roundRest" | "paused" | "complete";
export type PhaseLog = {
  phase: Exclude<Phase, "complete">;
  round: number;
  attempt: number;
  breath: number | null;
  elapsedMs: number;
  plannedMs: number | null;
  outcome: "completed" | "endedEarly" | "interrupted" | "stopped" | "skipped";
  seriesSkipped?: true;
};
export type Session = {
  id: string;
  startedAt: string;
  config: Settings;
  phase: Phase;
  startedMs: number;
  phaseStartedMs: number;
  round: number;
  attempt: number;
  breath: number;
  completedRounds: number;
  skipAfterExhale?: true;
  logs: PhaseLog[];
  pauseFrom?: Exclude<Phase, "paused" | "complete">;
  pauseReason?: "user" | "background" | "delay";
  endedMs?: number;
  finishReason?: "completed" | "stopped";
};
export type SessionRecord = {
  id: string; startedAt: string; config: Settings; completedRounds: number;
  elapsedMs: number; activeMs: number; completedBreaths: number;
  reason: "completed" | "stopped"; logs: PhaseLog[];
};
export const PHASE_LABELS: Record<Phase, string> = {
  inhale: "Вдох", exhale: "Выдох", retention: "Задержка", recoveryInhale: "Восстановительный вдох",
  recoveryHold: "Восстановительная задержка", recoveryExhale: "Восстановительный выдох",
  roundRest: "Отдых", paused: "Пауза", complete: "Завершено"
};
const safeElapsed = (now: number, start: number) => Number.isFinite(now) && now >= start ? Math.round(now - start) : 0;
export function durationFor(s: Session): number | null {
  const p = PACES[s.config.pace];
  if (s.phase === "inhale") return p.inhaleMs;
  if (s.phase === "exhale") return p.exhaleMs;
  // Recovery stays relaxed at the original pace, even for a faster breathing series.
  if (s.phase === "recoveryInhale") return s.config.pace === "fast" ? 2000 : p.inhaleMs;
  if (s.phase === "recoveryExhale") return s.config.pace === "fast" ? 3000 : p.exhaleMs;
  if (s.phase === "retention") return s.config.holdMode === "timed" ? s.config.holdSeconds * 1000 : null;
  if (s.phase === "recoveryHold") return 15000;
  if (s.phase === "roundRest") return ROUND_REST_MS;
  return null;
}
export function phaseElapsed(s: Session, now: number): number {
  return safeElapsed(s.endedMs ?? now, s.phaseStartedMs);
}
// Respect the OS preference unless this practice has explicit user opt-in.
export function breathMotionReduced(systemReduced: boolean, explicitOptIn: boolean): boolean {
  return systemReduced && !explicitOptIn;
}
// The scene and countdown read one monotonic phase clock. No independent animation timer.
export function breathingScale(s: Session, now: number, reduced = false): number {
  if (reduced) return .82;
  const expanding = s.phase === "inhale" || s.phase === "recoveryInhale";
  const contracting = s.phase === "exhale" || s.phase === "recoveryExhale";
  if (expanding || contracting) {
    const progress = Math.min(1, phaseElapsed(s, now) / durationFor(s)!);
    const eased = (1 - Math.cos(Math.PI * progress)) / 2;
    return expanding ? .62 + .38 * eased : 1 - .38 * eased;
  }
  return s.phase === "recoveryHold" ? 1 : s.phase === "retention" ? .62 : .72;
}
export function startSession(settings: Settings, now: number, id: string, startedAt: string): Session {
  return { id, startedAt, config: normalizeSettings(settings), phase: "inhale", startedMs: now, phaseStartedMs: now, round: 1, attempt: 1, breath: 1, completedRounds: 0, logs: [] };
}
function logged(s: Session, now: number, outcome: PhaseLog["outcome"]): Session {
  if (s.phase === "complete") return s;
  return {...s, logs: [...s.logs, {phase: s.phase, round: s.round, attempt:s.attempt,
    breath: s.phase === "inhale" || s.phase === "exhale" ? s.breath : null,
    elapsedMs: phaseElapsed(s, now), plannedMs: durationFor(s), outcome,
    ...(s.skipAfterExhale&&(s.phase==="inhale"||s.phase==="exhale")?{seriesSkipped:true as const}:{})}]};
}
function move(s: Session, phase: Phase, now:number, extra: Partial<Session>={}): Session {
  return {...s, ...extra, phase, phaseStartedMs: now};
}
function finish(s: Session, now: number, reason: "completed"|"stopped"): Session {
  return move(s, "complete", now, {endedMs:now,finishReason:reason});
}
function finishPhase(s: Session, now:number, outcome: PhaseLog["outcome"]): Session {
  const t=logged(s,now,outcome);
  switch(s.phase) {
    case "inhale": return move(t,"exhale",now);
    case "exhale": return !s.skipAfterExhale&&s.breath < s.config.breaths ? move(t,"inhale",now,{breath:s.breath+1}) : move(t,"retention",now,{skipAfterExhale:undefined});
    case "retention": return move(t,"recoveryInhale",now);
    case "recoveryInhale": return move(t,"recoveryHold",now);
    case "recoveryHold": return move(t,"recoveryExhale",now);
    case "recoveryExhale": {
      const completedRounds=s.completedRounds+1;
      const result={...t,completedRounds};
      if(s.config.rounds !== null && completedRounds >= s.config.rounds)return finish(result,now,"completed");
      return move(result,"roundRest",now);
    }
    default:return s;
  }
}
// Tick advances only one visually presented phase. Never silently catch up
// through breaths/holds when the OS suspends or the JS thread stalls.
export function tick(s: Session, now:number): Session {
  const target=durationFor(s);
  if(target===null || !Number.isFinite(now) || now < s.phaseStartedMs)return s;
  const elapsed=phaseElapsed(s,now);
  if(elapsed<target)return s;
  // Open-ended practice never auto-starts another round.
  if(s.phase==="roundRest"&&s.config.rounds===null)return s;
  if(elapsed-target>1200)return pauseSession(s,now,"delay");
  if(s.phase==="roundRest")return nextRound(s,now);
  return finishPhase(s,now,"completed");
}
export function endHold(s: Session, now:number):Session {
  if(s.phase!=="retention"&&s.phase!=="recoveryHold")return s;
  const target=durationFor(s);
  if(target!==null&&phaseElapsed(s,now)>=target)return tick(s,now);
  return finishPhase(s,now,"endedEarly");
}
// Skip the remaining series, not the round. Always allow a relaxed final exhale
// before entering retention; do not jump directly from an inhale to a hold.
export function skipBreathingSeries(s:Session,now:number):Session {
  if((s.phase!=="inhale"&&s.phase!=="exhale")||s.skipAfterExhale)return s;
  if(!Number.isFinite(now)||now<s.phaseStartedMs)return s;
  const target=durationFor(s)!;
  if(phaseElapsed(s,now)-target>1200)return pauseSession(s,now,"delay");
  const t={...s,skipAfterExhale:true as const};
  if(s.phase==="exhale")return tick(t,now);
  const outcome=phaseElapsed(s,now)>=target?"completed":"skipped";
  return move(logged(t,now,outcome),"exhale",now);
}
export function skippedSeriesCount(record:Pick<SessionRecord,"logs">):number {
  return new Set(record.logs.filter(log=>log.seriesSkipped).map(log=>log.round)).size;
}
export function registerSeriesTap(previous:number|null,now:number):{lastTap:number|null;skip:boolean} {
  const within=previous!==null&&Number.isFinite(now)&&now>=previous&&now-previous<=320;
  return {lastTap:within?null:now,skip:within};
}
export function nextRound(s: Session,now:number): Session {
  if(s.phase!=="roundRest"||phaseElapsed(s,now)<ROUND_REST_MS)return s;
  return move(logged(s,now,"completed"),"inhale",now,{round:s.round+1,attempt:1,breath:1,skipAfterExhale:undefined});
}
export function pauseSession(s: Session,now:number,reason:Session["pauseReason"]="user"):Session {
  if(s.phase==="paused"||s.phase==="complete")return s;
  return move(logged(s,now,"interrupted"),"paused",now,{pauseFrom:s.phase,pauseReason:reason});
}
// After any interruption breathe normally; never resume halfway through retention.
// During active breathing, resume from the current cycle without losing completed breaths.
// An interrupted hold never resumes; its round restarts consciously.
export function resumeSession(s: Session,now:number):Session {
  if(s.phase!=="paused")return s;
  const t=logged(s,now,"completed");
  if(s.pauseFrom==="roundRest")return move(t,"roundRest",now,{pauseFrom:undefined,pauseReason:undefined});
  const breath=s.pauseFrom==="inhale"||s.pauseFrom==="exhale"?s.breath:1;
  return move(t,"inhale",now,{breath,attempt:s.attempt+1,skipAfterExhale:s.pauseFrom==="inhale"||s.pauseFrom==="exhale"?s.skipAfterExhale:undefined,pauseFrom:undefined,pauseReason:undefined});
}
export function stopSession(s:Session,now:number):Session{
  if(s.phase==="complete")return s;
  return finish(logged(s,now,"stopped"),now,"stopped");
}
// Count only cycles with both a completed inhale and exhale in the same attempt.
function completedBreathCount(logs:readonly PhaseLog[]):number {
  const key=(log:PhaseLog)=>[log.round,log.attempt,log.breath].join(":");
  const inhaled=new Set(logs.filter(log=>log.phase==="inhale"&&log.outcome==="completed").map(key));
  return new Set(logs.filter(log=>log.phase==="exhale"&&log.outcome==="completed"&&inhaled.has(key(log))).map(key)).size;
}
export function toRecord(s:Session):SessionRecord {
  if(s.phase!=="complete"||s.endedMs===undefined)throw new Error("Сессия ещё не завершена");
  const activeMs=s.logs.filter(x=>x.phase!=="paused"&&x.phase!=="roundRest").reduce((n,x)=>n+x.elapsedMs,0);
  return {id:s.id,startedAt:s.startedAt,config:s.config,completedRounds:s.completedRounds,
   elapsedMs:safeElapsed(s.endedMs,s.startedMs),activeMs,
   completedBreaths:completedBreathCount(s.logs),
   reason:s.finishReason??"stopped",logs:s.logs};
}
export function checkpointRecord(s:Session,now:number):SessionRecord {
  if(s.phase==="complete")return toRecord(s);
  return toRecord({...s,phase:"complete",endedMs:now,finishReason:"stopped"});
}
export function clockText(ms:number,roundUp=false):string {
  const sec=Math.max(0,roundUp?Math.ceil(ms/1000):Math.floor(ms/1000));
  const pad=(v:number)=>String(v).padStart(2,"0");
  if(sec>=3600)return Math.floor(sec/3600)+":"+pad(Math.floor(sec/60)%60)+":"+pad(sec%60);
  return pad(Math.floor(sec/60))+":"+pad(sec%60);
}
