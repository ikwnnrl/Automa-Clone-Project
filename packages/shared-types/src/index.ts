/**
 * @automation/shared-types
 *
 * Shared TypeScript types and Zod schemas used across:
 * - Main process (apps/main)
 * - Renderer process (apps/renderer)
 * - Preload bridge (apps/preload)
 *
 * Keep this package free of side effects, native deps, and Electron imports.
 * It must be safe to import from any context (Node, browser, web worker).
 */

export * from './ipc-contract.js';
