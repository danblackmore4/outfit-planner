"use client";

import { type BodyShape, CHROME, SECTIONS, SKIN_TONES } from "@/lib/body/shape";

type BodyPanelProps = {
  body: BodyShape;
  onChange: (changes: Partial<BodyShape>) => void;
  onReset: () => void;
};

/** Shows each section's current size. The shaping itself happens by dragging on the mannequin. */
function sectionValue(body: BodyShape, key: (typeof SECTIONS)[number]["key"]): string {
  return key === "height" ? `${Math.round(body.height * 100)} cm` : `${Math.round(body[key] * 100)}%`;
}

const SWATCH =
  "size-7 rounded-full border border-stone-300 ring-offset-2 aria-pressed:ring-2 aria-pressed:ring-accent";

export function BodyPanel({ body, onChange, onReset }: BodyPanelProps) {
  return (
    <section aria-labelledby="body-heading" className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 id="body-heading" className="font-semibold">Body</h2>
        <button type="button" onClick={onReset} className="text-sm text-muted hover:text-foreground">
          Reset
        </button>
      </div>
      <p className="text-xs text-muted">
        Hover over the mannequin to see its sections. Drag a section sideways to reshape it, or drag the head
        up or down to change height.
      </p>

      <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
        {SECTIONS.map(({ key, label }) => (
          <div key={key} className="contents">
            <dt>{label}</dt>
            <dd className="text-right tabular-nums text-muted">{sectionValue(body, key)}</dd>
          </div>
        ))}
      </dl>

      <fieldset>
        <legend className="mb-2 text-sm">Finish</legend>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            aria-label="Chrome finish"
            title="Chrome"
            aria-pressed={body.skinTone === CHROME}
            onClick={() => onChange({ skinTone: CHROME })}
            className={SWATCH}
            style={{ background: "linear-gradient(135deg, #f5f5f4 0%, #a8a29e 45%, #fafaf9 60%, #78716c 100%)" }}
          />
          {SKIN_TONES.map((tone) => (
            <button
              key={tone}
              type="button"
              aria-label={`Skin tone ${tone}`}
              aria-pressed={body.skinTone === tone}
              onClick={() => onChange({ skinTone: tone })}
              className={SWATCH}
              style={{ backgroundColor: tone }}
            />
          ))}
        </div>
      </fieldset>
    </section>
  );
}

type SliderProps = {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  display: string;
  onChange: (value: number) => void;
};

export function Slider({ label, value, min, max, step, display, onChange }: SliderProps) {
  return (
    <label className="block text-sm">
      <span className="flex justify-between">
        <span>{label}</span>
        <span className="tabular-nums text-muted">{display}</span>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="mt-1 w-full accent-accent"
      />
    </label>
  );
}
