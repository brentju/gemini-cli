/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, it, expect } from 'vitest';
import {
  createPlanningModeRules,
  removePlanningModeRules,
  createPreQuestionsRules,
  removePreQuestionsRules,
} from './planning-mode-rules.js';
import { PolicyDecision, ApprovalMode, type PolicyRule } from './types.js';
import {
  EDIT_TOOL_NAME,
  SHELL_TOOL_NAME,
  WRITE_FILE_TOOL_NAME,
} from '../tools/tool-names.js';

describe('createPlanningModeRules', () => {
  it('should create deny rules for write operations when no plan file is set', () => {
    const rules = createPlanningModeRules(null);

    expect(rules).toHaveLength(3);

    // Check deny-write rule
    const writeRule = rules.find((r) => r.name === 'planning-mode-deny-write');
    expect(writeRule).toBeDefined();
    expect(writeRule?.toolName).toBe(WRITE_FILE_TOOL_NAME);
    expect(writeRule?.decision).toBe(PolicyDecision.DENY);
    expect(writeRule?.modes).toEqual([ApprovalMode.PLANNING]);

    // Check deny-edit rule
    const editRule = rules.find((r) => r.name === 'planning-mode-deny-edit');
    expect(editRule).toBeDefined();
    expect(editRule?.toolName).toBe(EDIT_TOOL_NAME);
    expect(editRule?.decision).toBe(PolicyDecision.DENY);

    // Check deny-shell rule
    const shellRule = rules.find((r) => r.name === 'planning-mode-deny-shell');
    expect(shellRule).toBeDefined();
    expect(shellRule?.toolName).toBe(SHELL_TOOL_NAME);
    expect(shellRule?.decision).toBe(PolicyDecision.DENY);
  });

  it('should create allow rule for plan file when path is provided', () => {
    const planPath = '/project/.gemini/plans/plan-2025-01-14.md';
    const rules = createPlanningModeRules(planPath);

    expect(rules).toHaveLength(4);

    // Check allow-plan-file rule
    const allowRule = rules.find(
      (r) => r.name === 'planning-mode-allow-plan-file',
    );
    expect(allowRule).toBeDefined();
    expect(allowRule?.toolName).toBe(WRITE_FILE_TOOL_NAME);
    expect(allowRule?.decision).toBe(PolicyDecision.ALLOW);
    expect(allowRule?.priority).toBe(2000);
    expect(allowRule?.modes).toEqual([ApprovalMode.PLANNING]);
    expect(allowRule?.argsPattern).toBeDefined();
    expect(allowRule?.argsPattern?.test(planPath)).toBe(true);
  });

  it('should escape special regex characters in plan file path', () => {
    const planPath = '/project/.gemini/plans/plan[1].md';
    const rules = createPlanningModeRules(planPath);

    const allowRule = rules.find(
      (r) => r.name === 'planning-mode-allow-plan-file',
    );
    expect(allowRule?.argsPattern?.test(planPath)).toBe(true);
    // Should not match without escaped brackets
    expect(
      allowRule?.argsPattern?.test('/project/.gemini/plans/plan1.md'),
    ).toBe(false);
  });

  it('should have higher priority for allow rule than deny rules', () => {
    const planPath = '/project/.gemini/plans/plan.md';
    const rules = createPlanningModeRules(planPath);

    const allowRule = rules.find(
      (r) => r.name === 'planning-mode-allow-plan-file',
    );
    const denyRule = rules.find((r) => r.name === 'planning-mode-deny-write');

    expect(allowRule?.priority).toBeGreaterThan(denyRule?.priority ?? 0);
  });
});

describe('removePlanningModeRules', () => {
  it('should remove all planning mode rules', () => {
    const planningRules = createPlanningModeRules('/path/to/plan.md');
    const otherRules: PolicyRule[] = [
      {
        name: 'custom-rule',
        toolName: 'custom_tool',
        decision: PolicyDecision.ALLOW,
      },
      {
        name: 'another-rule',
        toolName: 'another_tool',
        decision: PolicyDecision.ASK_USER,
      },
    ];

    const allRules = [...planningRules, ...otherRules];
    const filteredRules = removePlanningModeRules(allRules);

    expect(filteredRules).toHaveLength(2);
    expect(filteredRules).toEqual(otherRules);
  });

  it('should preserve rules without names', () => {
    const rules: PolicyRule[] = [
      {
        toolName: 'some_tool',
        decision: PolicyDecision.ALLOW,
      },
      {
        name: 'planning-mode-deny-write',
        toolName: WRITE_FILE_TOOL_NAME,
        decision: PolicyDecision.DENY,
      },
    ];

    const filteredRules = removePlanningModeRules(rules);

    expect(filteredRules).toHaveLength(1);
    expect(filteredRules[0]?.toolName).toBe('some_tool');
  });

  it('should return empty array when all rules are planning mode rules', () => {
    const rules = createPlanningModeRules('/path/to/plan.md');
    const filteredRules = removePlanningModeRules(rules);

    expect(filteredRules).toHaveLength(0);
  });
});

describe('createPreQuestionsRules', () => {
  it('should create deny rules for all write operations with high priority', () => {
    const rules = createPreQuestionsRules();

    expect(rules).toHaveLength(3);

    // Check all rules have priority 3000 (higher than standard planning mode rules)
    for (const rule of rules) {
      expect(rule.priority).toBe(3000);
      expect(rule.decision).toBe(PolicyDecision.DENY);
      expect(rule.modes).toEqual([ApprovalMode.PLANNING]);
      expect(rule.denialReason).toBeDefined();
    }
  });

  it('should create deny rule for write_file', () => {
    const rules = createPreQuestionsRules();
    const writeRule = rules.find(
      (r) => r.name === 'planning-mode-require-questions-write',
    );

    expect(writeRule).toBeDefined();
    expect(writeRule?.toolName).toBe(WRITE_FILE_TOOL_NAME);
    expect(writeRule?.decision).toBe(PolicyDecision.DENY);
  });

  it('should create deny rule for edit', () => {
    const rules = createPreQuestionsRules();
    const editRule = rules.find(
      (r) => r.name === 'planning-mode-require-questions-edit',
    );

    expect(editRule).toBeDefined();
    expect(editRule?.toolName).toBe(EDIT_TOOL_NAME);
    expect(editRule?.decision).toBe(PolicyDecision.DENY);
  });

  it('should create deny rule for shell', () => {
    const rules = createPreQuestionsRules();
    const shellRule = rules.find(
      (r) => r.name === 'planning-mode-require-questions-shell',
    );

    expect(shellRule).toBeDefined();
    expect(shellRule?.toolName).toBe(SHELL_TOOL_NAME);
    expect(shellRule?.decision).toBe(PolicyDecision.DENY);
  });

  it('should have higher priority than standard planning mode rules', () => {
    const preQuestionsRules = createPreQuestionsRules();
    const standardRules = createPlanningModeRules('/path/to/plan.md');

    const preQuestionsWriteRule = preQuestionsRules.find(
      (r) => r.name === 'planning-mode-require-questions-write',
    );
    const standardAllowRule = standardRules.find(
      (r) => r.name === 'planning-mode-allow-plan-file',
    );

    expect(preQuestionsWriteRule?.priority).toBeGreaterThan(
      standardAllowRule?.priority ?? 0,
    );
  });
});

describe('removePreQuestionsRules', () => {
  it('should remove all pre-questions rules', () => {
    const preQuestionsRules = createPreQuestionsRules();
    const otherRules: PolicyRule[] = [
      {
        name: 'custom-rule',
        toolName: 'custom_tool',
        decision: PolicyDecision.ALLOW,
      },
      {
        name: 'planning-mode-deny-write',
        toolName: WRITE_FILE_TOOL_NAME,
        decision: PolicyDecision.DENY,
      },
    ];

    const allRules = [...preQuestionsRules, ...otherRules];
    const filteredRules = removePreQuestionsRules(allRules);

    expect(filteredRules).toHaveLength(2);
    expect(filteredRules).toEqual(otherRules);
  });

  it('should preserve standard planning mode rules', () => {
    const preQuestionsRules = createPreQuestionsRules();
    const standardRules = createPlanningModeRules('/path/to/plan.md');

    const allRules = [...preQuestionsRules, ...standardRules];
    const filteredRules = removePreQuestionsRules(allRules);

    expect(filteredRules).toHaveLength(standardRules.length);
    expect(filteredRules).toEqual(standardRules);
  });

  it('should preserve rules without names', () => {
    const rules: PolicyRule[] = [
      {
        toolName: 'some_tool',
        decision: PolicyDecision.ALLOW,
      },
      {
        name: 'planning-mode-require-questions-write',
        toolName: WRITE_FILE_TOOL_NAME,
        decision: PolicyDecision.DENY,
      },
    ];

    const filteredRules = removePreQuestionsRules(rules);

    expect(filteredRules).toHaveLength(1);
    expect(filteredRules[0]?.toolName).toBe('some_tool');
  });
});
