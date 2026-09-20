-- =============================================================================
-- Migration: 20260921000000_init_admin_research_operations
-- Description: Operational Roles, Research Staging, and Evidence Collections
-- Canonical Schema: prisma/schema.prisma
-- Target: PostgreSQL
-- =============================================================================

-- 1. Create Enums
CREATE TYPE "OperationalRole" AS ENUM ('ADMIN', 'REVIEWER', 'RESEARCHER');
CREATE TYPE "OperationalTargetEntityType" AS ENUM ('FACILITY', 'HOSPITAL_PROFILE', 'DOCTOR', 'SPECIALTY', 'SERVICE', 'SCHEME', 'TARIFF', 'AVAILABILITY');

-- 2. Create Table: operational_user_roles
CREATE TABLE "operational_user_roles" (
  "id" TEXT NOT NULL,
  "user_id" TEXT NOT NULL,
  "role" "OperationalRole" NOT NULL,
  "assigned_by_id" TEXT NOT NULL,
  "assigned_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "operational_user_roles_pkey" PRIMARY KEY ("id")
);

-- 3. Create Table: research_submissions
CREATE TABLE "research_submissions" (
  "id" TEXT NOT NULL,
  "researcher_id" TEXT NOT NULL,
  "target_entity_type" "OperationalTargetEntityType" NOT NULL,
  "target_entity_id" TEXT,
  "target_revision_id_at_submission" TEXT,
  "current_value_at_submission" JSONB,
  "schema_version" TEXT NOT NULL DEFAULT '1.0',
  "staged_data" JSONB NOT NULL,
  "source_citation" TEXT NOT NULL,
  "source_type" "SourceType" NOT NULL,
  "source_url" TEXT,
  "status" "WorkflowStatus" NOT NULL DEFAULT 'DRAFT',
  "reviewer_id" TEXT,
  "reviewer_notes" TEXT,
  "resulting_revision_id" TEXT,
  "submitted_at" TIMESTAMP(3),
  "resolved_at" TIMESTAMP(3),
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "research_submissions_pkey" PRIMARY KEY ("id")
);

-- 4. Create Table: research_evidence_items
CREATE TABLE "research_evidence_items" (
  "id" TEXT NOT NULL,
  "research_submission_id" TEXT NOT NULL,
  "evidence_text" TEXT NOT NULL,
  "source_url" TEXT,
  "submitted_by" TEXT NOT NULL,
  "submitted_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "research_evidence_items_pkey" PRIMARY KEY ("id")
);

-- 5. Create Indices and Unique Constraints
CREATE UNIQUE INDEX "operational_user_roles_user_id_role_key" ON "operational_user_roles"("user_id", "role");
CREATE INDEX "operational_user_roles_user_id_idx" ON "operational_user_roles"("user_id");
CREATE INDEX "operational_user_roles_role_idx" ON "operational_user_roles"("role");

CREATE INDEX "research_submissions_researcher_id_idx" ON "research_submissions"("researcher_id");
CREATE INDEX "research_submissions_reviewer_id_idx" ON "research_submissions"("reviewer_id");
CREATE INDEX "research_submissions_status_idx" ON "research_submissions"("status");
CREATE INDEX "research_submissions_target_entity_type_idx" ON "research_submissions"("target_entity_type");

CREATE INDEX "research_evidence_items_research_submission_id_idx" ON "research_evidence_items"("research_submission_id");

-- 6. Add Foreign Key Constraints
ALTER TABLE "operational_user_roles" ADD CONSTRAINT "operational_user_roles_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "operational_user_roles" ADD CONSTRAINT "operational_user_roles_assigned_by_id_fkey" FOREIGN KEY ("assigned_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "research_submissions" ADD CONSTRAINT "research_submissions_researcher_id_fkey" FOREIGN KEY ("researcher_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "research_submissions" ADD CONSTRAINT "research_submissions_reviewer_id_fkey" FOREIGN KEY ("reviewer_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "research_submissions" ADD CONSTRAINT "research_submissions_resulting_revision_id_fkey" FOREIGN KEY ("resulting_revision_id") REFERENCES "record_revisions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "research_evidence_items" ADD CONSTRAINT "research_evidence_items_research_submission_id_fkey" FOREIGN KEY ("research_submission_id") REFERENCES "research_submissions"("id") ON DELETE CASCADE ON UPDATE CASCADE;
