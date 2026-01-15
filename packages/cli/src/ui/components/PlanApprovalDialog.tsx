/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import type React from 'react';
import { useState, useCallback } from 'react';
import { Box, Text, useInput } from 'ink';
import { theme } from '../semantic-colors.js';

/**
 * Props for the PlanApprovalDialog component.
 */
export interface PlanApprovalDialogProps {
  /** Title/summary of the plan */
  title: string;
  /** The full plan content in markdown */
  planContent: string;
  /** Path where the plan file is saved */
  planPath: string;
  /** Called when the user makes a decision */
  onComplete: (approved: boolean, feedback?: string) => void;
  /** Whether the dialog is focused */
  isFocused?: boolean;
}

/**
 * Dialog component for presenting a plan to the user for approval.
 */
export const PlanApprovalDialog: React.FC<PlanApprovalDialogProps> = ({
  title,
  planContent,
  planPath,
  onComplete,
  isFocused = true,
}) => {
  const [selectedOption, setSelectedOption] = useState(0);

  const options = [
    {
      key: 'approve',
      label: 'Approve & Start Implementation',
      description: 'Exit planning mode and begin coding',
    },
    {
      key: 'changes',
      label: 'Request Changes',
      description: 'Type feedback in the prompt to update the plan',
    },
  ];

  const handleApprove = useCallback(() => {
    onComplete(true);
  }, [onComplete]);

  const handleRequestChanges = useCallback(() => {
    // When requesting changes, pass a message asking the user to type in the prompt
    onComplete(
      false,
      'User requested changes. Ask them what modifications they would like to the plan.',
    );
  }, [onComplete]);

  const handleSelect = useCallback(() => {
    if (selectedOption === 0) {
      handleApprove();
    } else {
      handleRequestChanges();
    }
  }, [selectedOption, handleApprove, handleRequestChanges]);

  // Handle input
  useInput(
    (input, key) => {
      if (key.upArrow) {
        setSelectedOption((prev) => Math.max(0, prev - 1));
      } else if (key.downArrow) {
        setSelectedOption((prev) => Math.min(options.length - 1, prev + 1));
      } else if (key.return) {
        handleSelect();
      } else if (input === '1') {
        setSelectedOption(0);
        handleApprove();
      } else if (input === '2') {
        setSelectedOption(1);
        handleRequestChanges();
      }
    },
    { isActive: isFocused },
  );

  // Render the plan content with simple formatting
  const renderPlanContent = () => {
    const lines = planContent.split('\n');
    const maxLines = 25;
    return lines.slice(0, maxLines).map((line, index) => {
      // Simple markdown rendering
      if (line.startsWith('# ')) {
        return (
          <Text key={index} bold color={theme.text.primary}>
            {line.substring(2)}
          </Text>
        );
      } else if (line.startsWith('## ')) {
        return (
          <Text key={index} bold color={theme.status.info}>
            {line.substring(3)}
          </Text>
        );
      } else if (line.startsWith('### ')) {
        return (
          <Text key={index} bold color={theme.text.secondary}>
            {line.substring(4)}
          </Text>
        );
      } else if (line.startsWith('- ') || line.startsWith('* ')) {
        return (
          <Text key={index} color={theme.text.primary}>
            {'  '}
            {line}
          </Text>
        );
      } else if (line.match(/^\d+\./)) {
        return (
          <Text key={index} color={theme.text.primary}>
            {'  '}
            {line}
          </Text>
        );
      } else if (line.startsWith('**') && line.endsWith('**')) {
        return (
          <Text key={index} bold color={theme.text.primary}>
            {line.replace(/\*\*/g, '')}
          </Text>
        );
      } else {
        return (
          <Text key={index} color={theme.text.secondary}>
            {line}
          </Text>
        );
      }
    });
  };

  const planLines = planContent.split('\n');
  const maxLines = 25;

  return (
    <Box
      flexDirection="column"
      borderStyle="round"
      borderColor={theme.status.info}
      padding={1}
      marginLeft={1}
      marginRight={1}
    >
      {/* Header */}
      <Box marginBottom={1}>
        <Text bold color={theme.status.info}>
          Plan Ready for Review
        </Text>
      </Box>

      {/* Title */}
      <Box marginBottom={1}>
        <Text bold color={theme.text.primary}>
          {title}
        </Text>
      </Box>

      {/* Plan path */}
      <Box marginBottom={1}>
        <Text color={theme.text.secondary} italic>
          Saved to: {planPath}
        </Text>
      </Box>

      {/* Plan content */}
      <Box
        flexDirection="column"
        marginBottom={1}
        paddingLeft={1}
        borderStyle="single"
        borderColor={theme.text.secondary}
      >
        {renderPlanContent()}
        {planLines.length > maxLines && (
          <Text color={theme.text.secondary} italic>
            ... ({planLines.length - maxLines} more lines - see full plan in
            file)
          </Text>
        )}
      </Box>

      {/* Options */}
      <Box flexDirection="column" marginTop={1}>
        <Box marginBottom={1}>
          <Text color={theme.text.secondary}>What would you like to do?</Text>
        </Box>

        {options.map((option, index) => (
          <Box
            key={option.key}
            marginBottom={index < options.length - 1 ? 1 : 0}
          >
            <Text
              color={
                selectedOption === index
                  ? theme.status.info
                  : theme.text.secondary
              }
            >
              {selectedOption === index ? '> ' : '  '}
              {index + 1}. {option.label}
            </Text>
            {selectedOption === index && (
              <Text color={theme.text.secondary}> - {option.description}</Text>
            )}
          </Box>
        ))}
      </Box>

      {/* Instructions */}
      <Box marginTop={1}>
        <Text color={theme.text.secondary} italic>
          Use arrow keys or press 1/2 to select, Enter to confirm
        </Text>
      </Box>
    </Box>
  );
};
