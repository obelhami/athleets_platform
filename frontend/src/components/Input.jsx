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
  disabled = false,
  autoComplete,
  min,
  max,
  className = '',
  ...rest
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
            className="block text-xs font-semibold text-[#213448]"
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
          disabled={disabled}
          autoComplete={autoComplete}
          min={min}
          max={max}
          className={`w-full min-w-0 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-[#213448] placeholder:text-slate-400 transition-colors hover:border-slate-300 focus:border-[#547792] focus:outline-none focus:ring-3 focus:ring-[#94B4C1]/30 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-500 ${
            isPassword ? 'pr-16' : ''
          } ${className}`}
          {...rest}
        />

        {isPassword && (
          <button
            type="button"
            onClick={() => setShowPassword((prev) => !prev)}
            className="absolute inset-y-0 right-0 flex cursor-pointer items-center px-3 text-xs font-medium text-[#547792] transition-colors hover:text-[#213448]"
          >
            {showPassword ? 'Hide' : 'Show'}
          </button>
        )}
      </div>
    </div>
  );
}
