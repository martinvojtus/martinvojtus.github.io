import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';

export const SUPABASE_URL = 'https://xxagcfvaunnntqfrfmvs.supabase.co';
// Publishable browser key. Row access is enforced in the database. Never put a service role key here.
export const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_niTspUnJyROJo2ZPMqd59Q_sZXfbsyj';

export const PROJECT_COLUMNS = 'id,name,description,status,stage_label,progress,current_step,eta_label,eta_at,preview_url,is_public,created_at,updated_at';
export const RESEARCH_COLUMNS = 'id,created_at,title,summary,category,market_gap,potential_score,estimated_effort,decision,decided_at,notes,proposed_slug';
export const SCENARIO_COLUMNS = 'id,created_at,name,budget_eur,horizon_months,risk_level,external_factor,notes,projected_outcome,research_item_id,project_id';

export const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
});
