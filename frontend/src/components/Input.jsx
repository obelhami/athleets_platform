import { useState } from 'react';

export function Input({
  id,
  label,
  hint,
  type = 'text',
  value,
  onChange,
  placeholder,
  required = false,
  autoComplete,
  min,
  max,
}) {
  const [showPassword, setShowPassword] = useState(false);
  const isPassword = type === 'password';
  const inputType = isPassword && showPassword ? 'text' : type;

  return (
    <div className="min-w-0 space-y-1.5">
      {label && (
        <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5">
          <label
            htmlFor={id}
            className="block text-xs font-semibold tracking-wide text-[#213448]"
          >
            {label}
          </label>
          {hint && <span className="text-[11px] text-[#547792]">{hint}</span>}
        </div>
      )}

      <div className="relative min-w-0">
        <input
          id={id}
          name={id}
          type={inputType}
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          required={required}
          autoComplete={autoComplete}
          min={min}
          max={max}
          className={`w-full min-w-0 rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#213448] placeholder:text-slate-400 transition-colors focus:border-[#213448] focus:outline-none focus:ring-3 focus:ring-[#94B4C1]/35 ${
            isPassword ? 'pr-16' : ''
          }`}
        />

        {isPassword && (
          <button
            type="button"
            onClick={() => setShowPassword((prev) => !prev)}
            className="absolute inset-y-0 right-0 flex items-center px-3 text-xs font-medium text-[#547792] transition-colors hover:text-[#213448]"
          >
            {showPassword ? 'Hide' : 'Show'}
          </button>
        )}
      </div>
    </div>
  );
}
