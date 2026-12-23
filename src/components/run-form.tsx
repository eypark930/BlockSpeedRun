import type { FormState } from "@/app/actions";
import type { SeedType } from "@/db/schema";
import { goalEnd } from "@/lib/advancements";
import { ActionForm } from "./action-form";

type RunDefaults = {
  id?: string;
  timeMs?: number;
  videoUrl?: string;
  minecraftVersion?: string | null;
  seedType?: SeedType;
  seed?: string | null;
  notes?: string | null;
};

function splitMs(ms: number | undefined) {
  if (ms === undefined) return { h: "", m: "", s: "", ms: "" };
  return {
    h: Math.floor(ms / 3_600_000) || "",
    m: Math.floor((ms % 3_600_000) / 60_000) || "",
    s: Math.floor((ms % 60_000) / 1000),
    ms: String(ms % 1000).padStart(3, "0"),
  };
}

/** The fields of a run, used to submit a new run and to edit one. */
export function RunForm({
  action,
  blockId,
  goal,
  run,
  seedType = "random",
  submitLabel,
}: {
  action: (state: FormState, formData: FormData) => Promise<FormState>;
  blockId?: string;
  /** What the run is for, which decides what stops the clock. */
  goal: { advancementId: string | null };
  run?: RunDefaults;
  seedType?: SeedType;
  submitLabel: string;
}) {
  const t = splitMs(run?.timeMs);
  return (
    <ActionForm action={action} submitLabel={submitLabel}>
      {blockId && <input type="hidden" name="blockId" value={blockId} />}
      {run?.id && <input type="hidden" name="runId" value={run.id} />}
      <fieldset>
        <legend>Your time</legend>
        <div className="time-inputs">
          <label>Hours<input type="number" name="hours" min={0} inputMode="numeric" placeholder="0" defaultValue={t.h} /></label>
          <label>Minutes<input type="number" name="minutes" min={0} max={59} inputMode="numeric" placeholder="0" defaultValue={t.m} /></label>
          <label>Seconds<input type="number" name="seconds" min={0} max={59} inputMode="numeric" placeholder="0" defaultValue={t.s} /></label>
          <label>Milliseconds<input type="number" name="milliseconds" min={0} max={999} inputMode="numeric" placeholder="000" defaultValue={t.ms} /></label>
        </div>
        <small className="faint">Random Seed: time from when the world loads. Set Seed: time from your first input or movement. Both end when {goalEnd(goal)}.</small>
      </fieldset>
      <div className="form-grid">
        <label>
          Video link
          <input type="url" name="videoUrl" required maxLength={500} placeholder="https://youtube.com/watch?v=…" defaultValue={run?.videoUrl} />
          <small className="faint">YouTube, Twitch, Bilibili or another video site. The F3 screen must be visible.</small>
        </label>
        <label>
          Minecraft version
          <input name="minecraftVersion" required maxLength={20} placeholder="1.16.1" defaultValue={run?.minecraftVersion ?? ""} />
          <small className="faint">An official release, 1.0 or later. No snapshots, pre-releases, Beta or Alpha.</small>
        </label>
        <label>
          Seed type
          <select name="seedType" defaultValue={run?.seedType ?? seedType}>
            <option value="random">Random Seed</option>
            <option value="set">Set Seed</option>
          </select>
          <small className="faint">Random: a new world each attempt. Set: a seed you chose in advance.</small>
        </label>
        <label>
          World seed
          <input name="seed" maxLength={64} placeholder="Needed for set seed runs" defaultValue={run?.seed ?? ""} />
        </label>
      </div>
      <label>Notes<textarea name="notes" rows={3} maxLength={1000} placeholder="Anything about your route, or for reviewers" defaultValue={run?.notes ?? ""} /></label>
    </ActionForm>
  );
}
