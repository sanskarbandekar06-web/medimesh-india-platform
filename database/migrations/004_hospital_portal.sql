-- =============================================================================
-- Reference Migration: 004_hospital_portal
-- Mirror of: prisma/migrations/20260920000000_hospital_portal/migration.sql
-- Canonical Schema: prisma/schema.prisma
-- Target: PostgreSQL
-- =============================================================================

-- 1. Create Enums
CREATE TYPE "RepresentationStatus" AS ENUM ('REQUESTED', 'UNDER_REVIEW', 'APPROVED', 'REJECTED', 'REVOKED');
CREATE TYPE "RepresentativeRole" AS ENUM ('REPRESENTATIVE', 'ADMINISTRATOR');

-- 2. Create Table: facility_representatives
CREATE TABLE "facility_representatives" (
  "id" TEXT NOT NULL,
  "facility_id" TEXT NOT NULL,
  "user_id" TEXT NOT NULL,
  "role" "RepresentativeRole" NOT NULL DEFAULT 'REPRESENTATIVE',
  "status" "RepresentationStatus" NOT NULL DEFAULT 'REQUESTED',
  "official_email" TEXT NOT NULL,
  "official_designation" TEXT NOT NULL,
  "department" TEXT,
  "work_phone" TEXT,
  "authorization_document_url" TEXT,
  "rejection_reason" TEXT,
  "requested_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "reviewed_at" TIMESTAMP(3),
  "reviewed_by" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "facility_representatives_pkey" PRIMARY KEY ("id")
);

-- 3. Create Table: facility_proposed_changes
CREATE TABLE "facility_proposed_changes" (
  "id" TEXT NOT NULL,
  "facility_id" TEXT NOT NULL,
  "representative_id" TEXT NOT NULL,
  "user_id" TEXT NOT NULL,
  "target_entity_type" TEXT NOT NULL,
  "target_entity_id" TEXT NOT NULL,
  "target_field" TEXT NOT NULL,
  "current_value_at_submission" TEXT,
  "target_revision_id_at_submission" TEXT,
  "proposed_value" TEXT NOT NULL,
  "change_reason" TEXT NOT NULL,
  "official_source_citation" TEXT NOT NULL,
  "status" "CorrectionStatus" NOT NULL DEFAULT 'SUBMITTED',
  "submitted_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "reviewed_by" TEXT,
  "reviewer_notes" TEXT,
  "resulting_revision_id" TEXT,
  "resolved_at" TIMESTAMP(3),

  CONSTRAINT "facility_proposed_changes_pkey" PRIMARY KEY ("id")
);

-- 4. Create Table: facility_proposed_change_evidences
CREATE TABLE "facility_proposed_change_evidences" (
  "id" TEXT NOT NULL,
  "proposed_change_id" TEXT NOT NULL,
  "evidence_text" TEXT NOT NULL,
  "source_url" TEXT,
  "submitted_by" TEXT NOT NULL,
  "submitted_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "facility_proposed_change_evidences_pkey" PRIMARY KEY ("id")
);

-- 5. Indexes and Unique Constraints for facility_representatives
CREATE UNIQUE INDEX "facility_representatives_facility_id_user_id_key" ON "facility_representatives"("facility_id", "user_id");
CREATE INDEX "facility_representatives_facility_id_idx" ON "facility_representatives"("facility_id");
CREATE INDEX "facility_representatives_user_id_idx" ON "facility_representatives"("user_id");
CREATE INDEX "facility_representatives_status_idx" ON "facility_representatives"("status");

-- 6. Indexes for facility_proposed_changes
CREATE INDEX "facility_proposed_changes_facility_id_idx" ON "facility_proposed_changes"("facility_id");
CREATE INDEX "facility_proposed_changes_representative_id_idx" ON "facility_proposed_changes"("representative_id");
CREATE INDEX "facility_proposed_changes_user_id_idx" ON "facility_proposed_changes"("user_id");
CREATE INDEX "facility_proposed_changes_status_idx" ON "facility_proposed_changes"("status");

-- 7. Indexes for facility_proposed_change_evidences
CREATE INDEX "facility_proposed_change_evidences_proposed_change_id_idx" ON "facility_proposed_change_evidences"("proposed_change_id");

-- 8. Foreign Keys
ALTER TABLE "facility_representatives" ADD CONSTRAINT "facility_representatives_facility_id_fkey" FOREIGN KEY ("facility_id") REFERENCES "facilities"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "facility_representatives" ADD CONSTRAINT "facility_representatives_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "facility_proposed_changes" ADD CONSTRAINT "facility_proposed_changes_facility_id_fkey" FOREIGN KEY ("facility_id") REFERENCES "facilities"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "facility_proposed_changes" ADD CONSTRAINT "facility_proposed_changes_representative_id_fkey" FOREIGN KEY ("representative_id") REFERENCES "facility_representatives"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "facility_proposed_changes" ADD CONSTRAINT "facility_proposed_changes_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "facility_proposed_change_evidences" ADD CONSTRAINT "facility_proposed_change_evidences_proposed_change_id_fkey" FOREIGN KEY ("proposed_change_id") REFERENCES "facility_proposed_changes"("id") ON DELETE CASCADE ON UPDATE CASCADE;
