/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useState, useCallback } from 'react';
import {
  type Config,
  MessageBusType,
  type PlanPresentationRequest,
} from '@google/gemini-cli-core';

export interface PlanPresentationState {
  /** Whether the plan presentation dialog is currently active */
  isActive: boolean;
  /** Title of the plan */
  title: string;
  /** The plan content */
  planContent: string;
  /** Path where the plan is saved */
  planPath: string;
  /** Callback to submit the user's decision */
  onComplete: (approved: boolean, feedback?: string) => void;
}

/**
 * Hook that subscribes to plan presentation requests from the message bus
 * and manages the UI state for showing the dialog.
 */
export function usePlanPresentation(config: Config): PlanPresentationState {
  const [isActive, setIsActive] = useState(false);
  const [title, setTitle] = useState('');
  const [planContent, setPlanContent] = useState('');
  const [planPath, setPlanPath] = useState('');
  const [correlationId, setCorrelationId] = useState<string | null>(null);

  const onComplete = useCallback(
    (approved: boolean, feedback?: string) => {
      if (!correlationId) {
        return;
      }

      const messageBus = config.getMessageBus();
      // eslint-disable-next-line @typescript-eslint/no-floating-promises
      messageBus.publish({
        type: MessageBusType.PLAN_PRESENTATION_RESPONSE,
        correlationId,
        approved,
        feedback,
      });

      // Reset state
      setIsActive(false);
      setTitle('');
      setPlanContent('');
      setPlanPath('');
      setCorrelationId(null);
    },
    [config, correlationId],
  );

  useEffect(() => {
    const messageBus = config.getMessageBus();

    const handleRequest = (request: PlanPresentationRequest) => {
      setTitle(request.title);
      setPlanContent(request.planContent);
      setPlanPath(request.planPath);
      setCorrelationId(request.correlationId);
      setIsActive(true);
    };

    messageBus.subscribe(
      MessageBusType.PLAN_PRESENTATION_REQUEST,
      handleRequest,
    );

    return () => {
      messageBus.unsubscribe(
        MessageBusType.PLAN_PRESENTATION_REQUEST,
        handleRequest,
      );
    };
  }, [config]);

  return {
    isActive,
    title,
    planContent,
    planPath,
    onComplete,
  };
}
