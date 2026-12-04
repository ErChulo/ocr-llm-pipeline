import type { SourceDocument } from './pipeline.ts';
import type { ExtractionAudit } from './chunkExtraction.ts';
import type { EvidenceCheck } from './evidence.ts';
import { exportReviewedEvidence } from './evidence.ts';
import type { PrivacySummary } from './privacy.ts';

export type ExportBundleInput = {
  document: SourceDocument | null;
  audit: ExtractionAudit;
  extraction: unknown;
  conflictChoices: Record<string, number>;
  evidenceChecks: EvidenceCheck[];
  evidenceChoices: Record<string, number>;
  evidenceConfirmed: Record<string, boolean>;
  privacy: PrivacySummary;
  privacyReviewed: boolean;
  sourceIssuesReviewed: Record<string, boolean>;
};

/**
 * Build the reviewed JSON export. Pure: same input, same bundle.
 * Throws (via exportReviewedEvidence) when evidence review is incomplete.
 * Call only after evaluateExportGate(...).allowed is true.
 */
export function buildExportBundle(input: ExportBundleInput) {
  const { document: active, audit } = input;
  return {
    status: 'schema_validated_facts_unverified',
    document: { id: audit.documentId, name: audit.documentName, sourceSha256: active?.sourceSha256 ?? null,
      processedTextSha256: active?.processedTextSha256 ?? null,
      ocrCorrections: active?.correctionCount ?? 0 },
    coverage: { sourceCharacters: audit.length, sections: audit.chunks, complete: true },
    candidateSources: audit.candidates,
    conflictDecisions: input.conflictChoices,
    fieldEvidence: exportReviewedEvidence(input.evidenceChecks, input.evidenceChoices, input.evidenceConfirmed),
    privacyScreen: { categories: input.privacy.categories,
      reviewed: !input.privacy.requiresReview || input.privacyReviewed },
    sourceCompletenessReview: {
      acknowledgedIssues: (active?.reviewIssues ?? []).filter(issue => input.sourceIssuesReviewed[issue.id] === true)
        .map(issue => ({ id: issue.id, category: issue.category, page: issue.page ?? null })),
      statement: 'reviewed_original_documents_completeness_not_guaranteed'
    },
    evidenceStatus: 'literal_match_human_reviewed_facts_not_independently_verified',
    extraction: input.extraction,
    validationErrors: [] as string[]
  };
}
