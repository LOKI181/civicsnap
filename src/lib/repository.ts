import { isDemoMode } from './env';
import { createDemoRepository } from './repositories/demo';
import { createSupabaseRepository } from './repositories/supabase';
import { supabase } from './supabase';
import type { Repository } from './types';

/**
 * Single repository entry point. The rest of the app never branches on
 * demo vs Supabase — it talks to this interface only.
 */
export const repository: Repository =
  isDemoMode || !supabase
    ? createDemoRepository()
    : createSupabaseRepository(supabase);

export const repositoryMode = repository.mode;
