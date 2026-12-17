import React from 'react';

export default function SegmentedControl({
  label,
  options,
  value,
  onChange,
  disabled = false,
  columnsClass = 'grid-cols-2 sm:grid-cols-4',
}) {
  return (
    <div className="flex flex-col gap-2">
      <span className="text-[15px] font-semibold leading-[21px] text-[#1C2B24]">{label}</span>
      <div className={`grid gap-2 ${columnsClass}`} role="radiogroup" aria-label={label}>
        {options.map((opt) => {
          const isSelected = value === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              role="radio"
              aria-checked={isSelected}
              disabled={disabled}
              onClick={() => onChange(opt.value)}
              className={[
                'h-11 rounded-[14px] px-4 transition-colors duration-150',
                isSelected
                  ? 'border-[1.5px] border-[#2F5D4B] bg-[#E8F1EC] text-[15px] font-semibold leading-[21px] text-[#1C2B24]'
                  : 'border border-[#E6DFD3] bg-white text-[14px] font-medium leading-[20px] text-[#526058] hover:text-[#1C2B24]',
                disabled ? 'opacity-60' : '',
              ].join(' ')}
            >
              {opt.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
