/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import type { ToolInvocation, ToolResult } from './tools.js';
import { BaseDeclarativeTool, BaseToolInvocation, Kind } from './tools.js';
import type { MessageBus } from '../confirmation-bus/message-bus.js';
import { PRESENT_PLAN_TOOL_NAME } from './tool-names.js';
import {
  MessageBusType,
  type PlanPresentationRequest,
  type PlanPresentationResponse,
} from '../confirmation-bus/types.js';
import type { Config } from '../config/config.js';

/**
 * Parameters for the present_plan tool.
 */
export interface PresentPlanParams {
  /** Title/summary of the plan */
  title: string;
  /** The full plan content in markdown */
  planContent: string;
}

/**
 * Result from the present_plan tool.
 */
export interface PresentPlanResult extends ToolResult {
  /** Whether the plan was approved */
  approved: boolean;
  /** Feedback from the user if not approved */
  feedback?: string;
}

export const PRESENT_PLAN_DESCRIPTION = `Presents your implementation plan to the user for review and approval.

Use this tool AFTER you have written your plan file to show it to the user and get their decision.

## When to Use
- After writing your implementation plan to the plan file
- Before attempting any implementation work

## What Happens
- The plan is displayed to the user in a readable format
- The user can either:
  - **Approve**: Planning mode will be exited and you can proceed with implementation
  - **Request Changes**: You'll receive feedback to update your plan

## Example
{
  "title": "Implement /context command",
  "planContent": "# Plan for /context command\\n\\n## Objective\\nCreate a new slash command...\\n\\n## Implementation Steps\\n1. Create contextCommand.ts\\n2. Register in BuiltinCommandLoader.ts\\n..."
}`;

/**
 * Tool for presenting a plan to the user for approval.
 */
export class PresentPlanTool extends BaseDeclarativeTool<
  PresentPlanParams,
  PresentPlanResult
> {
  static readonly Name = PRESENT_PLAN_TOOL_NAME;
  private config: Config | null = null;

  constructor(config: Config, messageBus: MessageBus) {
    super(
      PresentPlanTool.Name,
      'PresentPlan',
      PRESENT_PLAN_DESCRIPTION,
      Kind.Other,
      {
        type: 'object',
        properties: {
          title: {
            type: 'string',
            description: 'A short title or summary of the plan',
          },
          planContent: {
            type: 'string',
            description: 'The full plan content in markdown format',
          },
        },
        required: ['title', 'planContent'],
      },
      messageBus,
      true, // isOutputMarkdown
      false, // canUpdateOutput
    );
    this.config = config;
  }

  protected createInvocation(
    params: PresentPlanParams,
    messageBus: MessageBus,
  ): ToolInvocation<PresentPlanParams, PresentPlanResult> {
    return new PresentPlanInvocation(params, messageBus, this.config);
  }
}

class PresentPlanInvocation extends BaseToolInvocation<
  PresentPlanParams,
  PresentPlanResult
> {
  private config: Config | null;

  constructor(
    params: PresentPlanParams,
    messageBus: MessageBus,
    config: Config | null,
  ) {
    super(params, messageBus, PRESENT_PLAN_TOOL_NAME);
    this.config = config;
  }

  getDescription(): string {
    return `Presenting plan: ${this.params.title}`;
  }

  async execute(): Promise<PresentPlanResult> {
    const planPath = this.config?.getCurrentPlanPath() || 'plan.md';

    // Use the message bus request/response pattern to block until user decides
    const response = await this.messageBus.request<
      PlanPresentationRequest,
      PlanPresentationResponse
    >(
      {
        type: MessageBusType.PLAN_PRESENTATION_REQUEST,
        title: this.params.title,
        planContent: this.params.planContent,
        planPath,
      },
      MessageBusType.PLAN_PRESENTATION_RESPONSE,
      600000, // 10 minute timeout for user to review
    );

    if (response.approved) {
      // Exit planning mode when approved
      if (this.config) {
        this.config.setPlanningModeActive(false);
        const policyEngine = this.config.getPolicyEngine();
        policyEngine.removeRulesByNamePrefix('planning-mode-');
        this.config.setCurrentPlanPath(null);
      }

      return {
        llmContent:
          'Plan approved! You may now proceed with implementation. ' +
          'The user has exited Planning Mode.',
        returnDisplay: 'Plan approved by user',
        approved: true,
      };
    } else {
      const feedback = response.feedback || 'No specific feedback provided.';
      return {
        llmContent:
          `The user has requested changes to your plan.\n\n` +
          `**Feedback:**\n${feedback}\n\n` +
          `Please update your plan based on this feedback and present it again.`,
        returnDisplay: `Changes requested: ${feedback}`,
        approved: false,
        feedback,
      };
    }
  }
}
