/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import type React from 'react';
import { useState, useCallback } from 'react';
import { Box, Text, useInput } from 'ink';
import { theme } from '../semantic-colors.js';
import { DescriptiveRadioButtonSelect } from './shared/DescriptiveRadioButtonSelect.js';
import type { DescriptiveRadioSelectItem } from './shared/DescriptiveRadioButtonSelect.js';

/**
 * Represents a single option for a clarifying question.
 */
export interface QuestionOption {
  /** Short identifier for the option */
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
 * Props for the ClarifyingQuestionsDialog component.
 */
export interface ClarifyingQuestionsDialogProps {
  /** Array of clarifying questions to present */
  questions: ClarifyingQuestion[];
  /** Called when all questions have been answered */
  onComplete: (answers: Record<string, string | string[]>) => void;
  /** Whether the dialog is focused */
  isFocused?: boolean;
}

/**
 * Dialog component for presenting structured clarifying questions
 * to the user during planning mode.
 */
export const ClarifyingQuestionsDialog: React.FC<
  ClarifyingQuestionsDialogProps
> = ({ questions, onComplete, isFocused = true }) => {
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string | string[]>>({});
  const [multiSelectChoices, setMultiSelectChoices] = useState<Set<string>>(
    new Set(),
  );

  // Calculate derived state before hooks to avoid conditional hook calls
  const hasQuestions = questions.length > 0;
  const currentQuestion = hasQuestions ? questions[currentQuestionIndex] : null;
  const isLastQuestion =
    hasQuestions && currentQuestionIndex === questions.length - 1;
  const isMultiSelect = currentQuestion?.multiSelect ?? false;

  const handleSingleSelect = useCallback(
    (selectedId: string) => {
      if (!currentQuestion) return;
      const newAnswers = {
        ...answers,
        [currentQuestion.header]: selectedId,
      };

      if (isLastQuestion) {
        onComplete(newAnswers);
      } else {
        setAnswers(newAnswers);
        setCurrentQuestionIndex((prev) => prev + 1);
      }
    },
    [answers, currentQuestion, isLastQuestion, onComplete],
  );

  const handleMultiSelectToggle = useCallback((selectedId: string) => {
    setMultiSelectChoices((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(selectedId)) {
        newSet.delete(selectedId);
      } else {
        newSet.add(selectedId);
      }
      return newSet;
    });
  }, []);

  const handleMultiSelectConfirm = useCallback(() => {
    if (!currentQuestion) return;
    const selectedIds = Array.from(multiSelectChoices);
    if (selectedIds.length === 0) {
      return; // Require at least one selection
    }

    const newAnswers = {
      ...answers,
      [currentQuestion.header]: selectedIds,
    };

    if (isLastQuestion) {
      onComplete(newAnswers);
    } else {
      setAnswers(newAnswers);
      setMultiSelectChoices(new Set());
      setCurrentQuestionIndex((prev) => prev + 1);
    }
  }, [
    answers,
    currentQuestion,
    isLastQuestion,
    multiSelectChoices,
    onComplete,
  ]);

  // Handle Enter key for multi-select confirmation
  useInput(
    (_input, key) => {
      if (key.return && isMultiSelect && multiSelectChoices.size > 0) {
        handleMultiSelectConfirm();
      }
    },
    { isActive: isFocused && isMultiSelect && hasQuestions },
  );

  // Early return after all hooks
  if (!hasQuestions || !currentQuestion) {
    return null;
  }

  // Convert question options to DescriptiveRadioSelectItem format
  const selectItems: Array<DescriptiveRadioSelectItem<string>> =
    currentQuestion.options.map((opt) => ({
      key: opt.id,
      value: opt.id,
      title: opt.label,
      description: opt.description,
    }));

  return (
    <Box
      flexDirection="column"
      borderStyle="round"
      borderColor={theme.status.info}
      padding={1}
      marginLeft={1}
      marginRight={1}
    >
      {/* Question progress indicator */}
      {questions.length > 1 && (
        <Box marginBottom={1}>
          <Text color={theme.text.secondary}>
            Question {currentQuestionIndex + 1} of {questions.length}
          </Text>
        </Box>
      )}

      {/* Question header */}
      <Box marginBottom={1}>
        <Text bold color={theme.status.info}>
          {currentQuestion.header}
        </Text>
      </Box>

      {/* Question text */}
      <Box marginBottom={1}>
        <Text color={theme.text.primary}>{currentQuestion.text}</Text>
      </Box>

      {/* Multi-select hint */}
      {isMultiSelect && (
        <Box marginBottom={1}>
          <Text color={theme.text.secondary} italic>
            You can select multiple options. Press Enter to confirm your
            selections.
          </Text>
        </Box>
      )}

      {/* Options */}
      <DescriptiveRadioButtonSelect
        items={selectItems}
        onSelect={isMultiSelect ? handleMultiSelectToggle : handleSingleSelect}
        isFocused={isFocused}
        showNumbers={true}
        maxItemsToShow={6}
      />

      {/* Multi-select confirmation hint */}
      {isMultiSelect && multiSelectChoices.size > 0 && (
        <Box marginTop={1}>
          <Text color={theme.text.secondary}>
            Selected: {Array.from(multiSelectChoices).join(', ')}
          </Text>
          <Text color={theme.text.secondary}>
            {' '}
            (Press Enter to {isLastQuestion ? 'complete' : 'continue'})
          </Text>
        </Box>
      )}
    </Box>
  );
};
