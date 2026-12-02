import { cn } from '@/lib/cn'

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={cn('size-8 drop-shadow-[0_0_10px_rgb(34_211_238_/_0.35)]', className)} aria-hidden>
      <defs>
        <linearGradient id="logo-g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#2f7cf6" />
          <stop offset="1" stopColor="#22d3ee" />
        </linearGradient>
      </defs>
      <rect width="32" height="32" rx="8" fill="#0b0d10" />
      <rect x="1" y="1" width="30" height="30" rx="7" fill="none" stroke="url(#logo-g)" strokeOpacity=".55" />
      <path d="M8 23 16 8l8 15M11.5 18h9" fill="none" stroke="url(#logo-g)" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export function Logo({ collapsed }: { collapsed?: boolean }) {
  return (
    <div className="group flex items-center gap-2.5">
      <LogoMark className="transition-transform duration-300 group-hover:rotate-[-6deg] group-hover:scale-105" />
      {!collapsed && <span className="animate-fade-in text-[15px] font-semibold tracking-tight text-fg">Autobots</span>}
    </div>
  )
}
