export type RepositoryErrorCode =
  | 'AUTH_UNAVAILABLE'
  | 'DAILY_LIMIT'
  | 'DUPLICATE_VOTE'
  | 'NOT_AUTHORIZED'
  | 'NOT_FOUND'
  | 'NOT_SUPPORTED'
  | 'STORAGE_FULL'
  | 'STORAGE_UNAVAILABLE'
  | 'VALIDATION'
  | 'UNKNOWN';

export class RepositoryError extends Error {
  readonly code: RepositoryErrorCode;

  constructor(code: RepositoryErrorCode, message: string) {
    super(message);
    this.name = 'RepositoryError';
    this.code = code;
  }
}

const FALLBACK_MESSAGES: Record<RepositoryErrorCode, string> = {
  AUTH_UNAVAILABLE:
    'Could not start a session. Enable Anonymous Sign-ins in Supabase Auth settings.',
  DAILY_LIMIT: 'Daily report limit reached. Try again after 24 hours.',
  DUPLICATE_VOTE: 'You have already upvoted this issue.',
  NOT_AUTHORIZED: 'You need a reviewer or admin role for this action.',
  NOT_FOUND: 'That record could not be found.',
  NOT_SUPPORTED: 'This action is not available in the current mode.',
  STORAGE_FULL:
    'Browser demo storage is full. Reset demo data in the reviewer console or connect Supabase.',
  STORAGE_UNAVAILABLE:
    'Image storage is not ready. Create the civic_images bucket in Supabase Storage.',
  VALIDATION: 'Some details are missing or invalid. Please review the form.',
  UNKNOWN: 'Something went wrong. Please try again.',
};

export function repositoryError(code: RepositoryErrorCode, message?: string): RepositoryError {
  return new RepositoryError(code, message ?? FALLBACK_MESSAGES[code]);
}

export function toUserMessage(error: unknown): string {
  if (error instanceof RepositoryError) return error.message;
  if (error instanceof Error && error.message) return error.message;
  return FALLBACK_MESSAGES.UNKNOWN;
}

export function userFacingErrorCode(error: unknown): RepositoryErrorCode {
  return error instanceof RepositoryError ? error.code : 'UNKNOWN';
}
