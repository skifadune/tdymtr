export const MAX_DAILY_STEPS = 250_000;

export function validStepCount(value) {
  return Number.isSafeInteger(value) && value >= 0 && value <= MAX_DAILY_STEPS;
}

export function logDailySteps(logs, date, count) {
  if (!validStepCount(count)) throw Error('Enter a whole step count between 0 and 250,000.');
  return [...logs.filter(log => log.date !== date), { date, count }];
}
