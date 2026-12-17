import { AlertCircle, RotateCw } from 'lucide-react'
import { Alert, AlertAction, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import type { Dictionary } from '@/i18n'

export function ErrorAlert({
  message,
  onRetry,
  t,
}: {
  message: string | undefined
  onRetry?: () => void
  t: Dictionary
}) {
  return (
    <Alert variant="destructive">
      <AlertCircle />
      <AlertTitle>{message && message.length > 0 ? message : t.serverUnavailable}</AlertTitle>
      {onRetry ? (
        <AlertAction>
          <Button variant="outline" size="sm" onClick={onRetry}>
            <RotateCw />
            {t.retry}
          </Button>
        </AlertAction>
      ) : null}
    </Alert>
  )
}

const skeletonKeys = ['skeleton-1', 'skeleton-2', 'skeleton-3', 'skeleton-4', 'skeleton-5', 'skeleton-6']

export function TableSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className="grid gap-2">
      {skeletonKeys.slice(0, rows).map((key) => (
        <Skeleton key={key} className="h-9 w-full" />
      ))}
    </div>
  )
}
