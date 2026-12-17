import type { ReactNode } from 'react'

export function Section({
  id,
  index,
  title,
  hint,
  children,
}: {
  id?: string
  index: string
  title: string
  hint?: string
  children: ReactNode
}) {
  return (
    <section id={id} className="scroll-mt-6">
      <header className="mb-3 flex items-baseline gap-3 border-b border-line pb-2">
        <span className="font-display text-sm text-primary">{index}</span>
        <div>
          <h2 className="font-display text-xl tracking-tight">{title}</h2>
          {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
        </div>
      </header>
      {children}
    </section>
  )
}
