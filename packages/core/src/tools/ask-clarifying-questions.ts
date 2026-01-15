/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import type { ToolInvocation, ToolResult } from './tools.js';
import { BaseDeclarativeTool, BaseToolInvocation, Kind } from './tools.js';
import type { MessageBus } from '../confirmation-bus/message-bus.js';
import { ASK_CLARIFYING_QUESTIONS_TOOL_NAME } from './tool-names.js';
import {
  MessageBusType,
  type ClarifyingQuestionsRequest,
  type ClarifyingQuestionsResponse,
} from '../confirmation-bus/types.js';
import type { Config } from '../config/config.js';
import { createPlanningModeRules } from '../policy/planning-mode-rules.js';

/**
 * Represents a single option for a clarifying question.
 */
export interface QuestionOption {
  /** Short identifier for the option (e.g., "A", "B", "1", "yes") */
  id: string;
  /** Human-readable label for the option */
  label: string;
  /** Detailed description of what this option means */
  description?: string;
}

/**
 * Represents a single clarifying question.
 */
export interface ClarifyingQuestion {
  /** Short header/label for the question */
  header: string;
  /** Full question text */
  text: string;
  /** Available options to choose from */
  options: QuestionOption[];
  /** Whether multiple options can be selected */
  multiSelect?: boolean;
}

/**
 * Parameters for the ask_clarifying_questions tool.
 */
export interface AskClarifyingQuestionsParams {
  /** Array of clarifying questions to present to the user */
  questions: ClarifyingQuestion[];
}

/**
 * Result from the ask_clarifying_questions tool.
 */
export interface AskClarifyingQuestionsResult extends ToolResult {
  /** Map of question header to selected option id(s) */
  answers: Record<string, string | string[]>;
}

export const ASK_CLARIFYING_QUESTIONS_DESCRIPTION = `Presents structured clarifying questions to the user during planning mode.

Use this tool in planning mode to gather requirements, clarify ambiguities, and surface considerations the developer may have overlooked before diving into implementation planning.

## When to Use
- At the START of planning, before deep codebase exploration
- When there are multiple valid approaches to a problem
- When the user's request has implicit decisions that should be explicit
- To surface architectural or design tradeoffs

## Question Guidelines
- Keep questions focused and actionable
- Provide 2-4 options per question
- Each option should be meaningfully different
- Include descriptions to help users understand implications
- Use multiSelect for non-mutually-exclusive choices

## Example
{
  "questions": [
    {
      "header": "Persistence Strategy",
      "text": "How should the application persist user preferences?",
      "options": [
        {"id": "local", "label": "Local Storage", "description": "Browser-only, no server sync"},
        {"id": "server", "label": "Server Database", "description": "Syncs across devices, requires auth"},
        {"id": "both", "label": "Hybrid", "description": "Local-first with optional server backup"}
      ]
    }
  ]
}`;

/**
 * Tool for asking structured clarifying questions during planning mode.
 */
export class AskClarifyingQuestionsTool extends BaseDeclarativeTool<
  AskClarifyingQuestionsParams,
  AskClarifyingQuestionsResult
> {
  static readonly Name = ASK_CLARIFYING_QUESTIONS_TOOL_NAME;
  private config: Config | null = null;

  constructor(config: Config, messageBus: MessageBus) {
    super(
      AskClarifyingQuestionsTool.Name,
      'AskClarifyingQuestions',
      ASK_CLARIFYING_QUESTIONS_DESCRIPTION,
      Kind.Other,
      {
        type: 'object',
        properties: {
          questions: {
            type: 'array',
            description: 'Array of clarifying questions to present to the user',
            items: {
              type: 'object',
              properties: {
                header: {
                  type: 'string',
                  description: 'Short header/label for the question',
                },
                text: {
                  type: 'string',
                  description: 'Full question text',
                },
                options: {
                  type: 'array',
                  description: 'Available options to choose from',
                  items: {
                    type: 'object',
                    properties: {
                      id: {
                        type: 'string',
                        description: 'Short identifier for the option',
                      },
                      label: {
                        type: 'string',
                        description: 'Human-readable label for the option',
                      },
                      description: {
                        type: 'string',
                        description:
                          'Detailed description of what this option means',
                      },
                    },
                    required: ['id', 'label'],
                  },
                  minItems: 2,
                  maxItems: 6,
                },
                multiSelect: {
                  type: 'boolean',
                  description: 'Whether multiple options can be selected',
                },
              },
              required: ['header', 'text', 'options'],
            },
            minItems: 1,
            maxItems: 5,
          },
        },
        required: ['questions'],
      },
      messageBus,
      true, // isOutputMarkdown
      false, // canUpdateOutput
    );
    this.config = config;
  }

  protected createInvocation(
    params: AskClarifyingQuestionsParams,
    messageBus: MessageBus,
  ): ToolInvocation<
    AskClarifyingQuestionsParams,
    AskClarifyingQuestionsResult
  > {
    return new AskClarifyingQuestionsInvocation(
      params,
      messageBus,
      this.config,
    );
  }
}

class AskClarifyingQuestionsInvocation extends BaseToolInvocation<
  AskClarifyingQuestionsParams,
  AskClarifyingQuestionsResult
> {
  private config: Config | null;

  constructor(
    params: AskClarifyingQuestionsParams,
    messageBus: MessageBus,
    config: Config | null,
  ) {
    super(params, messageBus, ASK_CLARIFYING_QUESTIONS_TOOL_NAME);
    this.config = config;
  }

  getDescription(): string {
    const count = this.params.questions.length;
    const plural = count === 1 ? 'question' : 'questions';
    return `Asking ${count} clarifying ${plural}`;
  }

  async execute(): Promise<AskClarifyingQuestionsResult> {
    // Use the message bus request/response pattern to block until user answers
    const response = await this.messageBus.request<
      ClarifyingQuestionsRequest,
      ClarifyingQuestionsResponse
    >(
      {
        type: MessageBusType.CLARIFYING_QUESTIONS_REQUEST,
        questions: this.params.questions.map((q) => ({
          header: q.header,
          text: q.text,
          options: q.options.map((opt) => ({
            id: opt.id,
            label: opt.label,
            description: opt.description,
          })),
          multiSelect: q.multiSelect,
        })),
      },
      MessageBusType.CLARIFYING_QUESTIONS_RESPONSE,
      300000, // 5 minute timeout for user to answer
    );

    // Mark questions as asked and transition policy rules in planning mode
    if (this.config && this.config.getPlanningModeActive()) {
      this.config.setClarifyingQuestionsAsked(true);

      // Remove pre-questions rules that block all writes
      const policyEngine = this.config.getPolicyEngine();
      policyEngine.removeRulesByNamePrefix('planning-mode-require-questions');

      // Add standard planning mode rules (allow plan file, deny other writes)
      const planPath = this.config.getCurrentPlanPath();
      const standardRules = createPlanningModeRules(planPath);
      for (const rule of standardRules) {
        policyEngine.addRule(rule);
      }
    }

    // Format answers for the LLM
    const answerLines = Object.entries(response.answers)
      .map(([header, answer]) => {
        const answerStr = Array.isArray(answer) ? answer.join(', ') : answer;
        return `- ${header}: ${answerStr}`;
      })
      .join('\n');

    const content = `User's answers to clarifying questions:\n${answerLines}`;

    return {
      llmContent: content,
      returnDisplay: content,
      answers: response.answers,
    };
  }
}
