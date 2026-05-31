"use client";

export type SegmentedOption<T extends string> = {
  value: T;
  label: string;
};

type SegmentedProps<T extends string> = {
  options: readonly SegmentedOption<T>[];
  value: T;
  ariaLabel: string;
  onChange?: (value: T) => void;
  disabled?: boolean;
};

// Sober sliding-thumb radiogroup. The thumb width and translate are inline
// (direct values, not var()-in-calc) so the slide transition fires reliably; the
// active-segment contrast lives in the .jc-seg-opt.is-active rule.
export function Segmented<T extends string>({
  options,
  value,
  ariaLabel,
  onChange,
  disabled = false,
}: SegmentedProps<T>) {
  const count = options.length;
  const activeIndex = Math.max(
    0,
    options.findIndex((option) => option.value === value),
  );

  return (
    <div
      className={`jc-seg${disabled ? " is-disabled" : ""}`}
      role="radiogroup"
      aria-label={ariaLabel}
      aria-disabled={disabled || undefined}
    >
      <span
        className="jc-seg-thumb"
        aria-hidden="true"
        style={{
          width: `calc((100% - 8px) / ${count})`,
          transform: `translateX(calc(${activeIndex} * 100%))`,
        }}
      />
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={active}
            disabled={disabled}
            className={`jc-seg-opt${active ? " is-active" : ""}`}
            onClick={() => onChange?.(option.value)}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
