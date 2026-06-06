/** Core domain shapes shared across modules. */

export interface TranscriptSegment {
  timestamp: string; // e.g. "00:10"
  speaker: string;
  text: string;
}

export interface Citation {
  timestamp: string; // must reference an existing transcript segment
}

/** A single grounded insight: a piece of generated text + the segments it came from. */
export interface Insight {
  text: string;
  citations: Citation[];
}

export interface GeneratedActionItem {
  task: string;
  assignee: string | null;
  citations: Citation[];
}

export interface AnalysisResult {
  summary: Insight[];
  actionItems: GeneratedActionItem[];
  decisions: Insight[];
  followUps: Insight[];
}

export type ActionItemStatus = 'PENDING' | 'IN_PROGRESS' | 'COMPLETED';
export const ACTION_ITEM_STATUSES: ActionItemStatus[] = ['PENDING', 'IN_PROGRESS', 'COMPLETED'];
