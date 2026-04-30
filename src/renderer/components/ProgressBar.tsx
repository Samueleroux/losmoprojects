interface Props {
  value: number // 0-100
  className?: string
}

export function ProgressBar({ value, className = '' }: Props) {
  return (
    <div className={`h-1.5 bg-gray-200 rounded-full overflow-hidden ${className}`}>
      <div
        className="h-full bg-black rounded-full transition-all duration-300"
        style={{ width: `${Math.min(100, Math.max(0, value))}%` }}
      />
    </div>
  )
}
