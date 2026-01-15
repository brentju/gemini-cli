/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import type React from 'react';
import { Box, Text } from 'ink';
import { theme } from '../semantic-colors.js';

interface PlanningModeIndicatorProps {
  isActive: boolean;
  planPath: string | null;
}

export const PlanningModeIndicator: React.FC<PlanningModeIndicatorProps> = ({
  isActive,
  planPath,
}) => {
  if (!isActive) {
    return null;
  }

  return (
    <Box
      flexDirection="column"
      borderStyle="round"
      borderColor={theme.status.success}
      paddingX={1}
    >
      <Box>
        <Text color={theme.status.success} bold>
          [PLANNING MODE]
        </Text>
        <Text color={theme.text.secondary}> (shift + tab to toggle)</Text>
      </Box>
      {planPath && (
        <Box>
          <Text color={theme.text.secondary}>Plan: {planPath}</Text>
        </Box>
      )}
    </Box>
  );
};
