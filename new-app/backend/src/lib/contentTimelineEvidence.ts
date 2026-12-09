export const CONTENT_TIMELINE_EVIDENCE_FIELDS = {
  planning: "planning_image",
  produksi: "produksi_image",
  upload: "upload_image",
} as const;

export type ContentTimelineStage = keyof typeof CONTENT_TIMELINE_EVIDENCE_FIELDS;
export type ContentTimelineEvidenceField = (typeof CONTENT_TIMELINE_EVIDENCE_FIELDS)[ContentTimelineStage];

export function contentTimelineEvidenceField(stage: unknown): ContentTimelineEvidenceField | null {
  if (typeof stage !== "string") return null;
  return CONTENT_TIMELINE_EVIDENCE_FIELDS[stage as ContentTimelineStage] ?? null;
}
