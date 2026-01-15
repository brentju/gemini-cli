/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useState, useCallback } from 'react';
import {
  type Config,
  MessageBusType,
  type ClarifyingQuestionsRequest,
  type ClarifyingQuestion,
} from '@google/gemini-cli-core';

export interface ClarifyingQuestionsState {
  /** Whether the clarifying questions dialog is currently active */
  isActive: boolean;
  /** The questions to display */
  questions: ClarifyingQuestion[];
  /** Callback to submit answers */
  onComplete: (answers: Record<string, string | string[]>) => void;
}

/**
 * Hook that subscribes to clarifying questions requests from the message bus
 * and manages the UI state for showing the dialog.
 */
export function useClarifyingQuestions(
  config: Config,
): ClarifyingQuestionsState {
  const [isActive, setIsActive] = useState(false);
  const [questions, setQuestions] = useState<ClarifyingQuestion[]>([]);
  const [correlationId, setCorrelationId] = useState<string | null>(null);

  const onComplete = useCallback(
    (answers: Record<string, string | string[]>) => {
      if (!correlationId) {
        return;
      }

      const messageBus = config.getMessageBus();
      // eslint-disable-next-line @typescript-eslint/no-floating-promises
      messageBus.publish({
        type: MessageBusType.CLARIFYING_QUESTIONS_RESPONSE,
        correlationId,
        answers,
      });

      // Reset state
      setIsActive(false);
      setQuestions([]);
      setCorrelationId(null);
    },
    [config, correlationId],
  );

  useEffect(() => {
    const messageBus = config.getMessageBus();

    const handleRequest = (request: ClarifyingQuestionsRequest) => {
      setQuestions(request.questions);
      setCorrelationId(request.correlationId);
      setIsActive(true);
    };

    messageBus.subscribe(
      MessageBusType.CLARIFYING_QUESTIONS_REQUEST,
      handleRequest,
    );

    return () => {
      messageBus.unsubscribe(
        MessageBusType.CLARIFYING_QUESTIONS_REQUEST,
        handleRequest,
      );
    };
  }, [config]);

  return {
    isActive,
    questions,
    onComplete,
  };
}
