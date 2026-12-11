import { describe, expect, it } from 'vitest';
import { MIN_PASSWORD_LENGTH, passwordProblem } from './passwordRules';

describe('passwordProblem', () => {
  it('rejects a short password', () => {
    expect(passwordProblem('a'.repeat(MIN_PASSWORD_LENGTH - 1))).toMatch(/at least 8/);
  });
  it('accepts one of the minimum length', () => {
    expect(passwordProblem('a'.repeat(MIN_PASSWORD_LENGTH))).toBeNull();
  });
  it('rejects a confirmation that differs, and accepts one that matches', () => {
    expect(passwordProblem('longenough1', 'longenough2')).toMatch(/do not match/);
    expect(passwordProblem('longenough1', 'longenough1')).toBeNull();
  });
});
