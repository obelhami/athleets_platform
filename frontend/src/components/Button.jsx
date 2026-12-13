export function Button({
  type = 'button',
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  onClick,
  className = '',
  children,
  ...rest
}) {
  const variants = {
    primary:
      'bg-[#213448] text-white shadow-2xs hover:bg-[#2c445e] focus-visible:ring-[#94B4C1]/60',
    secondary:
      'bg-[#547792] text-white shadow-2xs hover:bg-[#46647b] focus-visible:ring-[#94B4C1]/60',
    cream:
      'bg-[#EAE0CF] text-[#213448] hover:bg-[#e1d4bd] focus-visible:ring-[#94B4C1]/60',
    outline:
      'border border-slate-200/90 bg-white text-[#213448] shadow-2xs hover:border-[#94B4C1] hover:bg-slate-50/80 focus-visible:ring-[#94B4C1]/50',
    ghost:
      'bg-transparent text-[#547792] hover:bg-slate-100/80 hover:text-[#213448] focus-visible:ring-[#94B4C1]/50',
  };

  const sizes = {
    sm: 'px-3 py-1.5 text-xs',
    md: 'px-4 py-2.5 text-sm',
    lg: 'px-5 py-2.5 text-sm',
  };

  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled || loading}
      className={`inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl font-semibold tracking-tight transition-all duration-150 active:scale-[0.99] focus-visible:outline-none focus-visible:ring-3 disabled:cursor-not-allowed disabled:opacity-55 ${variants[variant] || variants.primary} ${sizes[size] || sizes.md} ${className}`}
      {...rest}
    >
      {loading && (
        <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" />
      )}
      {children}
    </button>
  );
}
