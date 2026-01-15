/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import * as fsPromises from 'node:fs/promises';
import type { Stats } from 'node:fs';
import { planCommand } from './planCommand.js';
import type { CommandContext } from './types.js';
import { CommandKind } from './types.js';

vi.mock('node:fs/promises');

describe('planCommand', () => {
  const mockFsPromises = vi.mocked(fsPromises);

  const createMockContext = (
    overrides: Partial<CommandContext> = {},
  ): CommandContext => ({
    services: {
      config: {
        storage: {
          getProjectTempDir: vi.fn().mockReturnValue('/tmp/gemini-test'),
        },
        getGeminiClient: vi.fn().mockReturnValue({
          getChat: vi.fn().mockReturnValue({
            getHistory: vi.fn().mockReturnValue([]),
          }),
        }),
      } as unknown as CommandContext['services']['config'],
      settings: {} as CommandContext['services']['settings'],
      git: undefined,
      logger: {
        initialize: vi.fn(),
      } as unknown as CommandContext['services']['logger'],
    },
    ui: {
      addItem: vi.fn(),
      clear: vi.fn(),
      setDebugMessage: vi.fn(),
      pendingItem: null,
      setPendingItem: vi.fn(),
      loadHistory: vi.fn(),
      toggleCorgiMode: vi.fn(),
      toggleDebugProfiler: vi.fn(),
      toggleVimEnabled: vi.fn(),
      reloadCommands: vi.fn(),
      extensionsUpdateState: new Map(),
      dispatchExtensionStateUpdate: vi.fn(),
      addConfirmUpdateExtensionRequest: vi.fn(),
      removeComponent: vi.fn(),
    },
    session: {
      stats: {} as CommandContext['session']['stats'],
      sessionShellAllowlist: new Set(),
    },
    ...overrides,
  });

  beforeEach(() => {
    vi.resetAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('main command', () => {
    it('should have correct metadata', () => {
      expect(planCommand.name).toBe('plan');
      expect(planCommand.kind).toBe(CommandKind.BUILT_IN);
      expect(planCommand.subCommands).toHaveLength(5);
    });

    it('should have new, list, open, save, delete subcommands', () => {
      const subCommandNames = planCommand.subCommands?.map((c) => c.name);
      expect(subCommandNames).toContain('new');
      expect(subCommandNames).toContain('list');
      expect(subCommandNames).toContain('open');
      expect(subCommandNames).toContain('save');
      expect(subCommandNames).toContain('delete');
    });
  });

  describe('/plan new', () => {
    it('should create a new plan file with default name', async () => {
      const context = createMockContext();
      mockFsPromises.access.mockRejectedValue(new Error('ENOENT'));
      mockFsPromises.writeFile.mockResolvedValue();

      const newCmd = planCommand.subCommands?.find((c) => c.name === 'new');
      const result = await newCmd?.action?.(context, '');

      expect(result).toEqual({
        type: 'message',
        messageType: 'info',
        content: expect.stringContaining('Created new plan:'),
      });
      expect(mockFsPromises.writeFile).toHaveBeenCalled();
    });

    it('should create a plan with custom name', async () => {
      const context = createMockContext();
      mockFsPromises.access.mockRejectedValue(new Error('ENOENT'));
      mockFsPromises.writeFile.mockResolvedValue();

      const newCmd = planCommand.subCommands?.find((c) => c.name === 'new');
      const result = await newCmd?.action?.(context, 'my-feature');

      expect(result).toEqual({
        type: 'message',
        messageType: 'info',
        content: expect.stringContaining('my-feature.plan.md'),
      });
    });

    it('should error if plan already exists', async () => {
      const context = createMockContext();
      mockFsPromises.access.mockResolvedValue();

      const newCmd = planCommand.subCommands?.find((c) => c.name === 'new');
      const result = await newCmd?.action?.(context, 'existing');

      expect(result).toEqual({
        type: 'message',
        messageType: 'error',
        content: expect.stringContaining('already exists'),
      });
    });
  });

  describe('/plan list', () => {
    it('should list plan files', async () => {
      const context = createMockContext();

      mockFsPromises.readdir.mockResolvedValue([
        'feature-a.plan.md',
        'feature-b.plan.md',
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
      ] as any);
      mockFsPromises.stat.mockResolvedValue({
        mtime: new Date('2025-01-01'),
      } as Stats);

      const listCmd = planCommand.subCommands?.find((c) => c.name === 'list');
      const result = await listCmd?.action?.(context, '');

      expect(result).toEqual({
        type: 'message',
        messageType: 'info',
        content: expect.stringContaining('feature-a'),
      });
    });

    it('should show message when no plans exist', async () => {
      const context = createMockContext();
      mockFsPromises.readdir.mockResolvedValue([]);

      const listCmd = planCommand.subCommands?.find((c) => c.name === 'list');
      const result = await listCmd?.action?.(context, '');

      expect(result).toEqual({
        type: 'message',
        messageType: 'info',
        content: expect.stringContaining('No plan files found'),
      });
    });
  });

  describe('/plan open', () => {
    it('should display plan content', async () => {
      const context = createMockContext();
      mockFsPromises.readFile.mockResolvedValue('# My Plan\n\nContent here');

      const openCmd = planCommand.subCommands?.find((c) => c.name === 'open');
      const result = await openCmd?.action?.(context, 'my-plan');

      expect(result).toEqual({
        type: 'message',
        messageType: 'info',
        content: expect.stringContaining('My Plan'),
      });
    });

    it('should error if plan not found', async () => {
      const context = createMockContext();
      mockFsPromises.readFile.mockRejectedValue(new Error('ENOENT'));

      const openCmd = planCommand.subCommands?.find((c) => c.name === 'open');
      const result = await openCmd?.action?.(context, 'nonexistent');

      expect(result).toEqual({
        type: 'message',
        messageType: 'error',
        content: expect.stringContaining('not found'),
      });
    });
  });

  describe('/plan delete', () => {
    it('should delete a plan file', async () => {
      const context = createMockContext();
      mockFsPromises.unlink.mockResolvedValue();

      const deleteCmd = planCommand.subCommands?.find(
        (c) => c.name === 'delete',
      );
      const result = await deleteCmd?.action?.(context, 'old-plan');

      expect(result).toEqual({
        type: 'message',
        messageType: 'info',
        content: expect.stringContaining('deleted'),
      });
      expect(mockFsPromises.unlink).toHaveBeenCalledWith(
        '/tmp/gemini-test/old-plan.plan.md',
      );
    });

    it('should error if no name provided', async () => {
      const context = createMockContext();

      const deleteCmd = planCommand.subCommands?.find(
        (c) => c.name === 'delete',
      );
      const result = await deleteCmd?.action?.(context, '');

      expect(result).toEqual({
        type: 'message',
        messageType: 'error',
        content: expect.stringContaining('Missing plan name'),
      });
    });

    it('should error if plan not found', async () => {
      const context = createMockContext();
      mockFsPromises.unlink.mockRejectedValue(new Error('ENOENT'));

      const deleteCmd = planCommand.subCommands?.find(
        (c) => c.name === 'delete',
      );
      const result = await deleteCmd?.action?.(context, 'nonexistent');

      expect(result).toEqual({
        type: 'message',
        messageType: 'error',
        content: expect.stringContaining('not found'),
      });
    });
  });
});
