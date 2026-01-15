/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import { render } from '../../test-utils/render.js';
import {
  ClarifyingQuestionsDialog,
  type ClarifyingQuestion,
} from './ClarifyingQuestionsDialog.js';
import { KeypressProvider } from '../contexts/KeypressContext.js';
import { describe, it, expect, vi } from 'vitest';

const renderWithProvider = (ui: React.ReactNode) =>
  render(<KeypressProvider>{ui}</KeypressProvider>);

describe('ClarifyingQuestionsDialog', () => {
  const singleQuestion: ClarifyingQuestion[] = [
    {
      header: 'Database',
      text: 'Which database should we use?',
      options: [
        {
          id: 'postgres',
          label: 'PostgreSQL',
          description: 'Robust and scalable',
        },
        {
          id: 'mysql',
          label: 'MySQL',
          description: 'Popular and well-supported',
        },
        {
          id: 'sqlite',
          label: 'SQLite',
          description: 'Lightweight and simple',
        },
      ],
    },
  ];

  const multipleQuestions: ClarifyingQuestion[] = [
    {
      header: 'Database',
      text: 'Which database should we use?',
      options: [
        { id: 'postgres', label: 'PostgreSQL' },
        { id: 'mysql', label: 'MySQL' },
      ],
    },
    {
      header: 'Auth',
      text: 'What authentication method?',
      options: [
        { id: 'jwt', label: 'JWT Tokens' },
        { id: 'session', label: 'Session Cookies' },
      ],
      multiSelect: true,
    },
  ];

  it('renders question header and text', () => {
    const onComplete = vi.fn();
    const { lastFrame } = renderWithProvider(
      <ClarifyingQuestionsDialog
        questions={singleQuestion}
        onComplete={onComplete}
      />,
    );
    const output = lastFrame();
    expect(output).toContain('Database');
    expect(output).toContain('Which database should we use?');
  });

  it('renders all options for a question', () => {
    const onComplete = vi.fn();
    const { lastFrame } = renderWithProvider(
      <ClarifyingQuestionsDialog
        questions={singleQuestion}
        onComplete={onComplete}
      />,
    );
    const output = lastFrame();
    expect(output).toContain('PostgreSQL');
    expect(output).toContain('MySQL');
    expect(output).toContain('SQLite');
  });

  it('renders option descriptions when provided', () => {
    const onComplete = vi.fn();
    const { lastFrame } = renderWithProvider(
      <ClarifyingQuestionsDialog
        questions={singleQuestion}
        onComplete={onComplete}
      />,
    );
    const output = lastFrame();
    expect(output).toContain('Robust and scalable');
    expect(output).toContain('Popular and well-supported');
  });

  it('shows question progress indicator for multiple questions', () => {
    const onComplete = vi.fn();
    const { lastFrame } = renderWithProvider(
      <ClarifyingQuestionsDialog
        questions={multipleQuestions}
        onComplete={onComplete}
      />,
    );
    const output = lastFrame();
    expect(output).toContain('Question 1 of 2');
  });

  it('shows multi-select hint when multiSelect is true', () => {
    const onComplete = vi.fn();
    // Advance to second question by mocking the state
    const { lastFrame } = renderWithProvider(
      <ClarifyingQuestionsDialog
        questions={[multipleQuestions[1]]}
        onComplete={onComplete}
      />,
    );
    const output = lastFrame();
    expect(output).toContain('select multiple');
  });

  it('renders nothing when questions array is empty', () => {
    const onComplete = vi.fn();
    const { lastFrame } = render(
      <ClarifyingQuestionsDialog questions={[]} onComplete={onComplete} />,
    );
    expect(lastFrame()).toBe('');
  });
});
