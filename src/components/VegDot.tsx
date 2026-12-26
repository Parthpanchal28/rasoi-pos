export function VegDot({ isVeg, size = 'sm' }: { isVeg: boolean; size?: 'sm' | 'md' }) {
  const box = size === 'md' ? 'w-4 h-4' : 'w-3.5 h-3.5';
  const dot = size === 'md' ? 'w-2 h-2' : 'w-1.5 h-1.5';
  return (
    <span
      className={`inline-flex items-center justify-center shrink-0 rounded-[3px] border ${box} ${
        isVeg ? 'border-emerald-600' : 'border-red-600'
      }`}
      title={isVeg ? 'Vegetarian' : 'Non-Vegetarian'}
      aria-label={isVeg ? 'Vegetarian' : 'Non-Vegetarian'}
    >
      <span className={`rounded-full ${dot} ${isVeg ? 'bg-emerald-600' : 'bg-red-600'}`} />
    </span>
  );
}
