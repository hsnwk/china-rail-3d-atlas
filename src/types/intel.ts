import type { LineStatus, ServiceType, SpeedTier, SubStage } from './hsr';

export type NewsCategory =
  | 'opened'
  | 'joint_testing'
  | 'construction'
  | 'approved'
  | 'freight'
  | 'general';

export interface RailNewsItem {
  id: string;
  title: string;
  summary: string;
  source: string;
  url: string;
  published_at: string;
  category: NewsCategory;
  confidence: number;
  extracted_date?: string | null;
  matched_line_ids: string[];
  matched_line_names: string[];
  ai_summary?: string | null;
}

export interface EngineeringMilestone {
  id: string;
  date_label: string;
  sort_key: string;
  title: string;
  line_id: string | null;
  line_name: string;
  stage_tag: '已开通' | '即将开通' | '联调联试' | '在建节点' | '前期批复' | '远期规划' | '新线快讯';
  service_type: ServiceType;
  design_speed: SpeedTier;
  summary: string;
  source_url?: string;
}

export interface MapUpdateProposal {
  id: string;
  created_at: string;
  status: 'pending' | 'applied' | 'dismissed';
  proposal_type: 'stage_upgrade' | 'new_line_alert';
  line_id: string | null;
  line_name: string;
  current_status?: LineStatus;
  current_sub_stage?: SubStage;
  proposed_status: LineStatus;
  proposed_sub_stage: SubStage;
  proposed_open_year?: number | null;
  proposed_note: string;
  confidence: number;
  reason: string;
  evidence_title: string;
  evidence_source: string;
  evidence_url: string;
  evidence_date: string;
}

export interface IntelSettings {
  autoAcceptHighConfidence: boolean;
  syncIntervalMinutes: number;
  llmBaseUrl: string;
  llmApiKey: string;
  llmModel: string;
}

export interface IntelPayload {
  last_synced_at: string | null;
  syncing: boolean;
  total_fetched: number;
  news: RailNewsItem[];
  milestones: EngineeringMilestone[];
  proposals: MapUpdateProposal[];
  settings: IntelSettings;
}
