export type DomainError = Error & { status: number; code: string }

export const domainError = (status: number, code: string, message: string): DomainError =>
  Object.assign(new Error(message), { status, code })

export const isDomainError = (error: unknown): error is DomainError =>
  error instanceof Error && typeof (error as Partial<DomainError>).status === 'number' && 'code' in error
