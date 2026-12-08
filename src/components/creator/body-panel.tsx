"use client";

import {
  type BodyShape,
  type WidthKey,
  HEIGHT_LIMITS,
  SKIN_TONES,
  WIDTH_KEYS,
  WIDTH_LIMITS,
} from "@/lib/body/shape";

const WIDTH_LABELS: Record<WidthKey, string> = {
  shoulders: "Shoulders",
  bust: "Bust",
  waist: "Waist",
  hips: "Hips",
  legs: "Legs",
};

type BodyPanelProps = {
  body: BodyShape;
  onChange: (changes: Partial<BodyShape>) => void;
  onReset: () => void;
};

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
        Drag sideways on the body to reshape it, or drag the head up or down to change height.
      </p>

      <Slider
        label="Height"
        value={body.height}
        min={HEIGHT_LIMITS.min}
        max={HEIGHT_LIMITS.max}
        step={0.01}
        display={`${Math.round(body.height * 100)} cm`}
        onChange={(height) => onChange({ height })}
      />
      {WIDTH_KEYS.map((key) => (
        <Slider
          key={key}
          label={WIDTH_LABELS[key]}
          value={body[key]}
          min={WIDTH_LIMITS.min}
          max={WIDTH_LIMITS.max}
          step={0.01}
          display={`${Math.round(body[key] * 100)}%`}
          onChange={(value) => onChange({ [key]: value })}
        />
      ))}

      <fieldset>
        <legend className="mb-2 text-sm">Skin tone</legend>
        <div className="flex flex-wrap gap-2">
          {SKIN_TONES.map((tone) => (
            <button
              key={tone}
              type="button"
              aria-label={`Skin tone ${tone}`}
              aria-pressed={body.skinTone === tone}
              onClick={() => onChange({ skinTone: tone })}
              className="size-7 rounded-full border-2 border-transparent ring-offset-2 aria-pressed:ring-2 aria-pressed:ring-accent"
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
