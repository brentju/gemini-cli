/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import { PolicyDecision, type PolicyRule, ApprovalMode } from './types.js';
import {
  EDIT_TOOL_NAME,
  SHELL_TOOL_NAME,
  WRITE_FILE_TOOL_NAME,
  PRESENT_PLAN_TOOL_NAME,
} from '../tools/tool-names.js';

/**
 * Creates policy rules for planning mode that restrict write operations.
 * In planning mode, only read operations and writing to the plan file are allowed.
 *
 * @param planFilePath - The path to the current plan file that is allowed to be written
 * @returns An array of PolicyRule objects for planning mode
 */
export function createPlanningModeRules(
  planFilePath: string | null,
): PolicyRule[] {
  const rules: PolicyRule[] = [];

  // Always allow the present_plan tool - it shows its own UI for approval
  rules.push({
    name: 'planning-mode-allow-present-plan',
    toolName: PRESENT_PLAN_TOOL_NAME,
    decision: PolicyDecision.ALLOW,
    priority: 2000,
    modes: [ApprovalMode.PLANNING],
  });

  // Allow writing to the plan file if one is set
  if (planFilePath) {
    const escapedPath = planFilePath.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    rules.push({
      name: 'planning-mode-allow-plan-file',
      toolName: WRITE_FILE_TOOL_NAME,
      argsPattern: new RegExp(escapedPath),
      decision: PolicyDecision.ALLOW,
      priority: 2000,
      modes: [ApprovalMode.PLANNING],
    });
  }

  // Deny all other writes in planning mode
  const planFileMessage = planFilePath
    ? `In Planning Mode, you can only write to the plan file: ${planFilePath}. ` +
      'Write your implementation plan there first, then wait for user approval before writing code.'
    : 'In Planning Mode, you must write a plan file first and wait for user approval before writing code.';

  rules.push(
    {
      name: 'planning-mode-deny-write',
      toolName: WRITE_FILE_TOOL_NAME,
      decision: PolicyDecision.DENY,
      priority: 1000,
      modes: [ApprovalMode.PLANNING],
      denialReason: planFileMessage,
    },
    {
      name: 'planning-mode-deny-edit',
      toolName: EDIT_TOOL_NAME,
      decision: PolicyDecision.DENY,
      priority: 1000,
      modes: [ApprovalMode.PLANNING],
      denialReason: planFileMessage,
    },
    {
      name: 'planning-mode-deny-shell',
      toolName: SHELL_TOOL_NAME,
      decision: PolicyDecision.DENY,
      priority: 1000,
      modes: [ApprovalMode.PLANNING],
      denialReason:
        'Shell commands are not allowed in Planning Mode. Write your plan first and wait for user approval.',
    },
  );

  return rules;
}

/**
 * Filter out planning mode rules from an array of rules.
 * Used when exiting planning mode to remove the restrictions.
 *
 * @param rules - The current array of policy rules
 * @returns A new array with planning mode rules removed
 */
export function removePlanningModeRules(rules: PolicyRule[]): PolicyRule[] {
  return rules.filter(
    (rule) => !rule.name || !rule.name.startsWith('planning-mode-'),
  );
}

const PRE_QUESTIONS_DENIAL_REASON =
  'In Planning Mode, you must call ask_clarifying_questions before any write operations. ' +
  'This helps ensure you understand the requirements before creating a plan.';

/**
 * Creates policy rules for planning mode BEFORE clarifying questions are asked.
 * Denies ALL write operations until questions are answered.
 * These rules have higher priority than standard planning mode rules.
 *
 * @returns An array of PolicyRule objects that block writes until questions are asked
 */
export function createPreQuestionsRules(): PolicyRule[] {
  return [
    {
      name: 'planning-mode-require-questions-write',
      toolName: WRITE_FILE_TOOL_NAME,
      decision: PolicyDecision.DENY,
      priority: 3000,
      modes: [ApprovalMode.PLANNING],
      denialReason: PRE_QUESTIONS_DENIAL_REASON,
    },
    {
      name: 'planning-mode-require-questions-edit',
      toolName: EDIT_TOOL_NAME,
      decision: PolicyDecision.DENY,
      priority: 3000,
      modes: [ApprovalMode.PLANNING],
      denialReason: PRE_QUESTIONS_DENIAL_REASON,
    },
    {
      name: 'planning-mode-require-questions-shell',
      toolName: SHELL_TOOL_NAME,
      decision: PolicyDecision.DENY,
      priority: 3000,
      modes: [ApprovalMode.PLANNING],
      denialReason: PRE_QUESTIONS_DENIAL_REASON,
    },
  ];
}

/**
 * Filter out pre-questions rules from an array of rules.
 * Used after clarifying questions have been answered to allow plan file writes.
 *
 * @param rules - The current array of policy rules
 * @returns A new array with pre-questions rules removed
 */
export function removePreQuestionsRules(rules: PolicyRule[]): PolicyRule[] {
  return rules.filter(
    (rule) =>
      !rule.name || !rule.name.startsWith('planning-mode-require-questions'),
  );
}
