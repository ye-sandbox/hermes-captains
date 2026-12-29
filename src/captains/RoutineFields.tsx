import type { ScheduledTaskSchedule } from "@t3tools/contracts/scheduledTask";
import { useMessages } from "gt-react";

import { useClientSettings } from "../../hooks/useSettings";
import { scheduleLabel, weekdayShortLabel } from "../settings/scheduledTasksSettings.logic";
import { Input } from "../ui/input";
import { Select, SelectItem, SelectPopup, SelectTrigger, SelectValue } from "../ui/select";
import { Textarea } from "../ui/textarea";
import type { Cadence, RoutineDraft } from "./routines";

const CADENCES: ReadonlyArray<{ readonly value: Cadence; readonly label: string }> = [
  { value: "weekdays", label: "Every weekday" },
  { value: "daily", label: "Every day" },
  { value: "weekly", label: "Every week" },
  { value: "hourly", label: "Every few hours" },
  { value: "webhook", label: "On webhook" },
];

/** "Weekdays at 9:00 AM", or "Every 4 hours" where the stock label counts minutes. */
export function useScheduleLabel() {
  const timestampFormat = useClientSettings((settings) => settings.timestampFormat);
  const m = useMessages();
  return (schedule: ScheduledTaskSchedule, timeZone?: string, runAt?: string | null): string => {
    const hours = schedule.type === "interval" ? schedule.everyMs / 3_600_000 : 0;
    if (hours >= 1 && Number.isInteger(hours)) return hours === 1 ? "Hourly" : `Every ${hours} h`;
    return scheduleLabel(schedule, timestampFormat, timeZone, runAt, m);
  };
}

/** `none` adds a "No routine" choice, which `value: null` stands for. */
export function RoutineFields(props: {
  readonly id: string;
  readonly value: RoutineDraft | null;
  readonly fallback: RoutineDraft;
  readonly none: boolean;
  readonly onChange: (next: RoutineDraft | null) => void;
}) {
  const { id, value, onChange } = props;
  const patch = (change: Partial<RoutineDraft>) =>
    onChange({ ...(value ?? props.fallback), ...change });
  return (
    <div className="grid gap-2">
      <div className="flex gap-2">
        <Select
          value={value?.cadence ?? "none"}
          onValueChange={(next) =>
            next === "none" ? onChange(null) : patch({ cadence: next as Cadence })
          }
        >
          <SelectTrigger id={id} className="flex-1">
            <SelectValue>
              {CADENCES.find((cadence) => cadence.value === value?.cadence)?.label ?? "No routine"}
            </SelectValue>
          </SelectTrigger>
          <SelectPopup>
            {props.none ? <SelectItem value="none">No routine</SelectItem> : null}
            {CADENCES.map((cadence) => (
              <SelectItem key={cadence.value} value={cadence.value}>
                {cadence.label}
              </SelectItem>
            ))}
          </SelectPopup>
        </Select>
        {value?.cadence === "weekly" ? (
          <Select
            value={String(value.weekday)}
            onValueChange={(next) => patch({ weekday: Number(next) })}
          >
            <SelectTrigger aria-label="Day" className="w-24">
              <SelectValue>{weekdayShortLabel(value.weekday)}</SelectValue>
            </SelectTrigger>
            <SelectPopup>
              {[1, 2, 3, 4, 5, 6, 0].map((day) => (
                <SelectItem key={day} value={String(day)}>
                  {weekdayShortLabel(day)}
                </SelectItem>
              ))}
            </SelectPopup>
          </Select>
        ) : null}
        {value === null || value.cadence === "webhook" ? null : value.cadence === "hourly" ? (
          <Input
            type="number"
            aria-label="Hours between runs"
            min={1}
            max={168}
            className="w-24"
            value={String(value.everyHours)}
            onChange={(event) => patch({ everyHours: Number(event.target.value) })}
          />
        ) : (
          <Input
            type="time"
            aria-label="Time"
            className="w-32"
            value={value.timeOfDay}
            onChange={(event) => patch({ timeOfDay: event.target.value })}
          />
        )}
      </div>
      {value === null ? null : (
        <>
          <Textarea
            aria-label="What to do on each run"
            dir="auto"
            rows={2}
            value={value.prompt}
            onChange={(event) => patch({ prompt: event.target.value })}
          />
          {value.cadence === "webhook" ? (
            <p className="text-muted-foreground text-xs">
              Runs on each HTTP POST to this routine&apos;s webhook URL. Prompt can use{" "}
              <code>{"{{body.path}}"}</code>, <code>{"{{headers.name}}"}</code>, or{" "}
              <code>{"{{body}}"}</code>. Copy the URL and configure HMAC signing in Settings &rarr;
              Scheduled Tasks.
            </p>
          ) : (
            <div className="grid gap-1">
              <Input
                id={`${id}-gate`}
                type="text"
                dir="ltr"
                className="font-mono text-xs"
                aria-label="Optional gate script (exit 0 to wake)"
                placeholder='test -n "$(git status --porcelain)"'
                value={value.gateScript}
                onChange={(event) => patch({ gateScript: event.target.value })}
              />
              <p className="text-muted-foreground text-xs">
                Optional zero-token gate: shell command run before each timed run; the captain wakes
                only if it exits 0.
              </p>
            </div>
          )}
        </>
      )}
    </div>
  );
}

export const isRoutineValid = (draft: RoutineDraft) =>
  draft.prompt.trim().length > 0 &&
  (draft.cadence === "webhook" ||
    (draft.cadence === "hourly" ? draft.everyHours >= 1 : /^\d{2}:\d{2}$/u.test(draft.timeOfDay)));
