import { readTurnBudget } from '../src/server/turn-budget.ts';

try {
  const budget = await readTurnBudget(process.env);
  console.log(JSON.stringify(budget));
} catch (error) {
  // Known error codes only. Never log environment, headers or credential bodies.
  console.error(error instanceof Error && /^TURN_BUDGET_[A-Z_]+$/.test(error.message) ? error.message : 'TURN_BUDGET_CHECK_FAILED');
  process.exitCode = 1;
}
