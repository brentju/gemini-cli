/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  AskClarifyingQuestionsTool,
  type AskClarifyingQuestionsParams,
} from './ask-clarifying-questions.js';
import { ASK_CLARIFYING_QUESTIONS_TOOL_NAME } from './tool-names.js';
import type { MessageBus } from '../confirmation-bus/message-bus.js';
import type { Config } from '../config/config.js';

describe('AskClarifyingQuestionsTool', () => {
  let tool: AskClarifyingQuestionsTool;
  let mockMessageBus: MessageBus;
  let mockConfig: Config;

  beforeEach(() => {
    mockMessageBus = {
      sendMessage: vi.fn(),
      request: vi.fn().mockResolvedValue({
        answers: { Architecture: 'mvc', Database: 'pg', Auth: ['jwt'] },
      }),
    } as unknown as MessageBus;
    mockConfig = {
      getPlanningModeActive: vi.fn().mockReturnValue(false),
      setClarifyingQuestionsAsked: vi.fn(),
      getPolicyEngine: vi.fn().mockReturnValue({
        removeRulesByNamePrefix: vi.fn(),
        addRule: vi.fn(),
      }),
      getCurrentPlanPath: vi.fn().mockReturnValue(null),
    } as unknown as Config;
    tool = new AskClarifyingQuestionsTool(mockConfig, mockMessageBus);
  });

  describe('declaration', () => {
    it('should have the correct name', () => {
      expect(AskClarifyingQuestionsTool.Name).toBe(
        ASK_CLARIFYING_QUESTIONS_TOOL_NAME,
      );
    });

    it('should have a schema with required properties', () => {
      const schema = tool.schema;
      expect(schema.name).toBe(ASK_CLARIFYING_QUESTIONS_TOOL_NAME);
      expect(schema.parametersJsonSchema).toBeDefined();
    });
  });

  describe('build', () => {
    it('should create an invocation with valid params', () => {
      const params: AskClarifyingQuestionsParams = {
        questions: [
          {
            header: 'Database',
            text: 'Which database should we use?',
            options: [
              { id: 'postgres', label: 'PostgreSQL' },
              { id: 'mysql', label: 'MySQL' },
            ],
          },
        ],
      };

      const invocation = tool.build(params);
      expect(invocation).toBeDefined();
      expect(invocation.params).toEqual(params);
    });
  });

  describe('invocation execution', () => {
    it('should return a clarifying questions response', async () => {
      const params: AskClarifyingQuestionsParams = {
        questions: [
          {
            header: 'Architecture',
            text: 'What architecture pattern should we follow?',
            options: [
              {
                id: 'mvc',
                label: 'MVC',
                description: 'Model-View-Controller pattern',
              },
              {
                id: 'mvvm',
                label: 'MVVM',
                description: 'Model-View-ViewModel pattern',
              },
              { id: 'clean', label: 'Clean Architecture' },
            ],
          },
        ],
      };

      const invocation = tool.build(params);
      const result = await invocation.execute(new AbortController().signal);

      expect(result.llmContent).toBeDefined();
      expect(result.llmContent).toContain(
        "User's answers to clarifying questions",
      );
      expect(result.answers).toBeDefined();
    });

    it('should handle multiple questions', async () => {
      const params: AskClarifyingQuestionsParams = {
        questions: [
          {
            header: 'Database',
            text: 'Which database?',
            options: [
              { id: 'pg', label: 'PostgreSQL' },
              { id: 'mysql', label: 'MySQL' },
            ],
          },
          {
            header: 'Auth',
            text: 'Authentication method?',
            options: [
              { id: 'jwt', label: 'JWT' },
              { id: 'session', label: 'Session' },
            ],
            multiSelect: true,
          },
        ],
      };

      const invocation = tool.build(params);
      const result = await invocation.execute(new AbortController().signal);

      expect(result.llmContent).toContain(
        "User's answers to clarifying questions",
      );
      expect(result.answers).toBeDefined();
      expect(mockMessageBus.request).toHaveBeenCalled();
    });

    it('should return proper description', () => {
      const singleQuestion: AskClarifyingQuestionsParams = {
        questions: [
          {
            header: 'Test',
            text: 'Single question',
            options: [
              { id: 'a', label: 'A' },
              { id: 'b', label: 'B' },
            ],
          },
        ],
      };

      const invocation = tool.build(singleQuestion);
      expect(invocation.getDescription()).toBe('Asking 1 clarifying question');

      const multipleQuestions: AskClarifyingQuestionsParams = {
        questions: [
          {
            header: 'Q1',
            text: 'First',
            options: [
              { id: 'a', label: 'A' },
              { id: 'b', label: 'B' },
            ],
          },
          {
            header: 'Q2',
            text: 'Second',
            options: [
              { id: 'c', label: 'C' },
              { id: 'd', label: 'D' },
            ],
          },
        ],
      };

      const multiInvocation = tool.build(multipleQuestions);
      expect(multiInvocation.getDescription()).toBe(
        'Asking 2 clarifying questions',
      );
    });
  });
});
