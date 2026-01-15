/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import { render } from '../../test-utils/render.js';
import { PlanningModeIndicator } from './PlanningModeIndicator.js';
import { describe, it, expect } from 'vitest';

describe('PlanningModeIndicator', () => {
  it('renders nothing when not active', () => {
    const { lastFrame } = render(
      <PlanningModeIndicator isActive={false} planPath={null} />,
    );
    expect(lastFrame()).toBe('');
  });

  it('renders planning mode text when active', () => {
    const { lastFrame } = render(
      <PlanningModeIndicator isActive={true} planPath={null} />,
    );
    const output = lastFrame();
    expect(output).toContain('PLANNING MODE');
  });

  it('renders plan path when provided', () => {
    const planPath = '.gemini/plans/plan-2025-01-14.md';
    const { lastFrame } = render(
      <PlanningModeIndicator isActive={true} planPath={planPath} />,
    );
    const output = lastFrame();
    expect(output).toContain('PLANNING MODE');
    expect(output).toContain(planPath);
  });

  it('shows toggle hint when active', () => {
    const { lastFrame } = render(
      <PlanningModeIndicator isActive={true} planPath={null} />,
    );
    const output = lastFrame();
    expect(output).toContain('shift + tab');
  });
});
