const test = require("node:test");
const assert = require("node:assert/strict");
const {
  CONTENT_TIMELINE_EVIDENCE_FIELDS,
  contentTimelineEvidenceField,
} = require("../dist/lib/contentTimelineEvidence");

test("each content timeline stage owns a different evidence column", () => {
  assert.deepEqual(CONTENT_TIMELINE_EVIDENCE_FIELDS, {
    planning: "planning_image",
    produksi: "produksi_image",
    upload: "upload_image",
  });
  assert.equal(new Set(Object.values(CONTENT_TIMELINE_EVIDENCE_FIELDS)).size, 3);
});

test("content evidence rejects missing and unknown stages", () => {
  assert.equal(contentTimelineEvidenceField(undefined), null);
  assert.equal(contentTimelineEvidenceField("task_image"), null);
  assert.equal(contentTimelineEvidenceField("production"), null);
});
