/**
 * @automation/block-schemas
 *
 * Zod schemas for all block types (web, win, desktop, control, data,
 * trigger, notification, integration, interactive).
 *
 * Schemas are imported by:
 * - BlockRegistry (engine validation)
 * - Property panel form generator (renderer)
 * - Workflow JSON validator (import/export)
 *
 * Block schemas will be populated incrementally during Phase 2-7.
 */

export const SCHEMAS_VERSION = 1 as const;
