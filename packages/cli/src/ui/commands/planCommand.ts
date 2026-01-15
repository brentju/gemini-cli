/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import * as fsPromises from 'node:fs/promises';
import * as path from 'node:path';
import type {
  CommandContext,
  SlashCommand,
  SlashCommandActionReturn,
} from './types.js';
import { CommandKind } from './types.js';
import type { MessageActionReturn } from '@google/gemini-cli-core';

const PLAN_FILE_EXTENSION = '.plan.md';

/**
 * Gets the default plan file path for the current project.
 */
const getDefaultPlanPath = (context: CommandContext): string | null => {
  const projectDir = context.services.config?.storage?.getProjectTempDir();
  if (!projectDir) {
    return null;
  }
  return path.join(projectDir, `current${PLAN_FILE_EXTENSION}`);
};

/**
 * Lists all plan files in the project temp directory.
 */
const listPlanFiles = async (
  context: CommandContext,
): Promise<Array<{ name: string; path: string; mtime: Date }>> => {
  const projectDir = context.services.config?.storage?.getProjectTempDir();
  if (!projectDir) {
    return [];
  }

  try {
    const files = await fsPromises.readdir(projectDir);
    const planFiles: Array<{ name: string; path: string; mtime: Date }> = [];

    for (const file of files) {
      if (file.endsWith(PLAN_FILE_EXTENSION)) {
        const filePath = path.join(projectDir, file);
        const stats = await fsPromises.stat(filePath);
        const name = file.slice(0, -PLAN_FILE_EXTENSION.length);
        planFiles.push({
          name,
          path: filePath,
          mtime: stats.mtime,
        });
      }
    }

    // Sort by modification time, newest first
    planFiles.sort((a, b) => b.mtime.getTime() - a.mtime.getTime());
    return planFiles;
  } catch {
    return [];
  }
};

/**
 * /plan new [name] - Create a new plan file
 */
const newCommand: SlashCommand = {
  name: 'new',
  description: 'Create a new plan file. Usage: /plan new [name]',
  kind: CommandKind.BUILT_IN,
  autoExecute: false,
  action: async (context, args): Promise<MessageActionReturn> => {
    const projectDir = context.services.config?.storage?.getProjectTempDir();
    if (!projectDir) {
      return {
        type: 'message',
        messageType: 'error',
        content: 'No project directory available.',
      };
    }

    const name = args.trim() || `plan-${Date.now()}`;
    const fileName = `${name}${PLAN_FILE_EXTENSION}`;
    const filePath = path.join(projectDir, fileName);

    // Check if file already exists
    try {
      await fsPromises.access(filePath);
      return {
        type: 'message',
        messageType: 'error',
        content: `Plan "${name}" already exists. Use /plan open ${name} to view it.`,
      };
    } catch {
      // File doesn't exist, which is what we want
    }

    // Create the plan file with a template
    const template = `# Plan: ${name}

## Objective
<!-- Describe the goal of this plan -->

## Requirements
<!-- List the requirements and constraints -->

## Approach
<!-- Outline the approach to achieve the objective -->

## Tasks
- [ ] Task 1
- [ ] Task 2
- [ ] Task 3

## Notes
<!-- Additional notes and considerations -->
`;

    try {
      await fsPromises.writeFile(filePath, template, 'utf-8');
      return {
        type: 'message',
        messageType: 'info',
        content: `Created new plan: ${filePath}`,
      };
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : String(err);
      return {
        type: 'message',
        messageType: 'error',
        content: `Failed to create plan: ${errorMessage}`,
      };
    }
  },
};

/**
 * /plan list - List all plan files
 */
const listCommand: SlashCommand = {
  name: 'list',
  description: 'List all plan files in the project',
  kind: CommandKind.BUILT_IN,
  autoExecute: true,
  action: async (context): Promise<MessageActionReturn> => {
    const planFiles = await listPlanFiles(context);

    if (planFiles.length === 0) {
      return {
        type: 'message',
        messageType: 'info',
        content: 'No plan files found. Use /plan new to create one.',
      };
    }

    const list = planFiles
      .map((f) => `  • ${f.name} (${f.mtime.toLocaleString()})`)
      .join('\n');

    return {
      type: 'message',
      messageType: 'info',
      content: `Plan files:\n${list}`,
    };
  },
};

/**
 * /plan open [name] - Open/view a plan file
 */
const openCommand: SlashCommand = {
  name: 'open',
  altNames: ['view', 'show'],
  description: 'View a plan file. Usage: /plan open [name]',
  kind: CommandKind.BUILT_IN,
  autoExecute: true,
  action: async (context, args): Promise<MessageActionReturn> => {
    let filePath: string | null;

    if (args.trim()) {
      const projectDir = context.services.config?.storage?.getProjectTempDir();
      if (!projectDir) {
        return {
          type: 'message',
          messageType: 'error',
          content: 'No project directory available.',
        };
      }
      filePath = path.join(projectDir, `${args.trim()}${PLAN_FILE_EXTENSION}`);
    } else {
      filePath = getDefaultPlanPath(context);
    }

    if (!filePath) {
      return {
        type: 'message',
        messageType: 'error',
        content: 'No project directory available.',
      };
    }

    try {
      const content = await fsPromises.readFile(filePath, 'utf-8');
      return {
        type: 'message',
        messageType: 'info',
        content: `**${path.basename(filePath)}**\n\n${content}`,
      };
    } catch {
      return {
        type: 'message',
        messageType: 'error',
        content: `Plan file not found: ${filePath}`,
      };
    }
  },
  completion: async (context, partialArg) => {
    const planFiles = await listPlanFiles(context);
    return planFiles
      .map((f) => f.name)
      .filter((name) => name.startsWith(partialArg));
  },
};

/**
 * /plan save [name] - Save current plan context
 */
const saveCommand: SlashCommand = {
  name: 'save',
  description:
    'Save the current planning context to a file. Usage: /plan save [name]',
  kind: CommandKind.BUILT_IN,
  autoExecute: false,
  action: async (context, args): Promise<SlashCommandActionReturn> => {
    const projectDir = context.services.config?.storage?.getProjectTempDir();
    if (!projectDir) {
      return {
        type: 'message',
        messageType: 'error',
        content: 'No project directory available.',
      };
    }

    const name = args.trim() || 'current';
    const fileName = `${name}${PLAN_FILE_EXTENSION}`;
    const filePath = path.join(projectDir, fileName);

    // Get the current chat history to extract planning context
    const chat = context.services.config?.getGeminiClient()?.getChat();
    if (!chat) {
      return {
        type: 'message',
        messageType: 'error',
        content: 'No active chat session to save.',
      };
    }

    const history = chat.getHistory();
    if (history.length <= 1) {
      return {
        type: 'message',
        messageType: 'info',
        content: 'No conversation history to save as a plan.',
      };
    }

    // Extract text content from history
    const planContent = history
      .slice(1) // Skip system message
      .map((msg) => {
        const role = msg.role === 'user' ? '## User' : '## Assistant';
        const text =
          msg.parts
            ?.filter((p) => p.text)
            .map((p) => p.text)
            .join('\n') || '';
        return `${role}\n\n${text}`;
      })
      .join('\n\n---\n\n');

    const fullContent = `# Plan: ${name}\n\nSaved: ${new Date().toISOString()}\n\n---\n\n${planContent}`;

    try {
      await fsPromises.writeFile(filePath, fullContent, 'utf-8');
      return {
        type: 'message',
        messageType: 'info',
        content: `Plan saved to: ${filePath}`,
      };
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : String(err);
      return {
        type: 'message',
        messageType: 'error',
        content: `Failed to save plan: ${errorMessage}`,
      };
    }
  },
};

/**
 * /plan delete <name> - Delete a plan file
 */
const deleteCommand: SlashCommand = {
  name: 'delete',
  altNames: ['rm', 'remove'],
  description: 'Delete a plan file. Usage: /plan delete <name>',
  kind: CommandKind.BUILT_IN,
  autoExecute: true,
  action: async (context, args): Promise<MessageActionReturn> => {
    const name = args.trim();
    if (!name) {
      return {
        type: 'message',
        messageType: 'error',
        content: 'Missing plan name. Usage: /plan delete <name>',
      };
    }

    const projectDir = context.services.config?.storage?.getProjectTempDir();
    if (!projectDir) {
      return {
        type: 'message',
        messageType: 'error',
        content: 'No project directory available.',
      };
    }

    const filePath = path.join(projectDir, `${name}${PLAN_FILE_EXTENSION}`);

    try {
      await fsPromises.unlink(filePath);
      return {
        type: 'message',
        messageType: 'info',
        content: `Plan "${name}" deleted.`,
      };
    } catch {
      return {
        type: 'message',
        messageType: 'error',
        content: `Plan "${name}" not found.`,
      };
    }
  },
  completion: async (context, partialArg) => {
    const planFiles = await listPlanFiles(context);
    return planFiles
      .map((f) => f.name)
      .filter((name) => name.startsWith(partialArg));
  },
};

/**
 * Main /plan command with subcommands
 */
export const planCommand: SlashCommand = {
  name: 'plan',
  description: 'Manage planning mode and plan files',
  kind: CommandKind.BUILT_IN,
  autoExecute: false,
  subCommands: [
    newCommand,
    listCommand,
    openCommand,
    saveCommand,
    deleteCommand,
  ],
};
