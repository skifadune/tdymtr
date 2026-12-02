export const HABIT_MILESTONES = [18, 66, 180];
const DAY_MS = 86400000;
const ALL_DAYS = [0, 1, 2, 3, 4, 5, 6];
const HABIT_LIMIT = 4;
export const MAX_HABIT_COUNT = 1_000_000;

function dayNumber(date) {
  return Date.parse(date + 'T00:00:00Z') / DAY_MS;
}

function dateFor(day) {
  return new Date(day * DAY_MS).toISOString().slice(0, 10);
}

export function nextHabitDay(date) {
  return dateFor(dayNumber(date) + 1);
}

function validDate(date) {
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const day = dayNumber(date);
  return Number.isInteger(day) && dateFor(day) === date;
}

function validPlan(plan) {
  if (plan?.kind === 'quota') return ['day', 'week', 'month'].includes(plan.period) &&
    ['max', 'min'].includes(plan.rule) && Number.isSafeInteger(plan.target) &&
    plan.target >= (plan.rule === 'max' ? 0 : 1) && plan.target <= MAX_HABIT_COUNT;
  if (!plan || !Number.isSafeInteger(plan.target) || plan.target < 1) return false;
  if (!Array.isArray(plan.days) || !plan.days.length || plan.days.length > 7) return false;
  if (!plan.days.every(day => Number.isInteger(day) && day >= 0 && day <= 6)) return false;
  return new Set(plan.days).size === plan.days.length && (plan.target === 1 || plan.days.length === 7);
}

export function habitPlan(days = ALL_DAYS, target = 1) {
  const plan = { days: [...days].sort((a, b) => a - b), target };
  if (!validPlan(plan)) throw Error('Choose at least one weekday or enter a valid daily target.');
  return plan;
}

function scheduledPlan(habit, date) {
  return habit.schedule.findLast(entry => entry.from <= date)?.plan ?? null;
}

// Keep original schedules and logs intact; the one-time weekday correction is
// applied when reading history, including days before it was saved.
function effectivePlan(habit, plan) {
  return plan && plan.kind !== 'quota' && habit.dayEdit ? { ...plan, days: habit.dayEdit.days } : plan;
}

export function habitDays(habit) {
  return habit.dayEdit?.days ?? habit.plan.days ?? ALL_DAYS;
}

export function editHabitDays(habits, id, days, today) {
  const next = structuredClone(habits);
  const habit = next.find(item => item.id === id);
  if (!habit || habit.plan.kind === 'quota') throw Error('Weekdays can only be edited for a daily or weekday habit.');
  if (habit.dayEdit) throw Error('This habit’s weekdays have already been edited once.');
  if (!validDate(today) || today < habit.schedule[0].from) throw Error('Choose a valid edit date.');
  const plan = habitPlan(days);
  if (JSON.stringify(plan.days) === JSON.stringify([...habitDays(habit)].sort((a, b) => a - b))) {
    throw Error('Change at least one weekday before saving.');
  }
  habit.dayEdit = { days: plan.days, date: today };
  validateHabits(next);
  return next;
}

export function quotaPlan(period, rule, target) {
  const plan = { kind: 'quota', period, rule, target };
  if (!validPlan(plan)) throw Error('Choose a period, rule and a valid whole-number target.');
  return plan;
}

function periodBounds(date, period) {
  const day = dayNumber(date);
  if (period === 'day') return { start: date, end: date };
  if (period === 'week') {
    const start = day - ((day + 3) % 7 + 7) % 7;
    return { start: dateFor(start), end: dateFor(start + 6) };
  }
  const nextMonth = new Date(date.slice(0, 7) + '-01T00:00:00Z');
  nextMonth.setUTCMonth(nextMonth.getUTCMonth() + 1);
  return { start: date.slice(0, 7) + '-01', end: dateFor(nextMonth.getTime() / DAY_MS - 1) };
}

function quotaPeriods(habit, today) {
  const periods = [];
  for (let i = 0; i < habit.schedule.length; i++) {
    const entry = habit.schedule[i];
    if (entry.from > today) break;
    if (entry.plan?.kind !== 'quota') continue;
    const next = habit.schedule[i + 1]?.from;
    let start = entry.from;
    while (start <= today && (!next || start < next)) {
      const { end } = periodBounds(start, entry.plan.period);
      const interrupted = !!next && next <= end;
      const observedEnd = interrupted ? dateFor(dayNumber(next) - 1) : end;
      let count = 0;
      for (let date = start; date <= observedEnd && date <= today; date = nextHabitDay(date)) {
        count += habit.logs[date] ?? 0;
      }
      const closed = end < today && !interrupted;
      const failed = entry.plan.rule === 'max' ? count > entry.plan.target : closed && count < entry.plan.target;
      const stopped = interrupted && observedEnd < today;
      const status = failed ? 'missed' : stopped ? 'off' : closed ? 'done' : 'pending';
      periods.push({ start, end, observedEnd, count, status, closed, interrupted, plan: entry.plan });
      start = nextHabitDay(observedEnd);
    }
  }
  return periods;
}

export function quotaState(habit, date, today) {
  return quotaPeriods(habit, today).find(period => period.start <= date && date <= period.observedEnd) ?? null;
}

function targetFor(plan, day) {
  if (plan?.kind === 'quota') return plan.target;
  return plan?.days.includes(((day + 4) % 7 + 7) % 7) ? plan.target : 0;
}

export function habitDay(habit, date, today) {
  const plan = effectivePlan(habit, scheduledPlan(habit, date));
  if (plan?.kind === 'quota') {
    const period = quotaState(habit, date, today);
    return { plan, target: plan.target, count: habit.logs[date] ?? 0,
      status: date > today ? 'upcoming' : period?.status ?? 'off', period };
  }
  const target = targetFor(plan, dayNumber(date));
  const count = habit.logs[date] ?? 0;
  let status = 'off';
  if (target && date > today) status = 'upcoming';
  else if (target && count >= target) status = 'done';
  else if (target && date < today) status = 'missed';
  else if (target) status = 'pending';
  return { plan, target, count, status };
}

export function habitProgress(habit, today) {
  const end = dayNumber(today);
  const schedule = habit.schedule.map(entry => ({ day: dayNumber(entry.from), plan: effectivePlan(habit, entry.plan) }));
  let completions = 0, streak = 0, misses = 0;
  const earned = new Set();
  const quota = quotaPeriods(habit, today);
  function complete() {
    completions++;
    streak++;
    if (HABIT_MILESTONES.includes(completions)) earned.add(completions);
  }
  function miss() {
    streak = 0;
    misses++;
    if (misses === 3) { completions = 0; misses = 0; }
  }
  for (let i = 0; i < schedule.length && schedule[i].day <= end; i++) {
    const { day, plan } = schedule[i];
    if (!plan) continue;
    if (plan.kind === 'quota') {
      for (const period of quota.filter(period => period.start >= dateFor(day) &&
        period.start < (habit.schedule[i + 1]?.from ?? '9999-12-31'))) {
        if (period.status === 'done') complete();
        else if (period.status === 'missed') miss();
      }
      continue;
    }
    const last = Math.min(end, (schedule[i + 1]?.day ?? end + 1) - 1);
    for (let date = day; date <= last; date++) {
      const target = targetFor(plan, date);
      if (!target) continue;
      if ((habit.logs[dateFor(date)] ?? 0) >= target) {
        complete();
      } else if (date < end) {
        miss();
      }
    }
  }
  return { completions, streak, misses, earned: [...earned] };
}

function limit(habits, today) {
  const active = habits.filter(habit => !habit.hidden);
  if (active.length > HABIT_LIMIT) throw Error('Hide an active habit to free a slot. You can have 4 active habits.');
  const isMulti = plan => plan && plan.kind !== 'quota' && plan.target > 1;
  if (active.filter(habit => isMulti(habit.plan)).length > 1 ||
      (today && active.filter(habit => isMulti(scheduledPlan(habit, today))).length > 1)) {
    throw Error('Only 1 active habit can have a target of several times per day.');
  }
  const hasQuota = habit => habit.plan.kind === 'quota' ||
    today && scheduledPlan(habit, today)?.kind === 'quota';
  if (active.filter(hasQuota).length > 2) throw Error('Only 2 active habits can use a period counter.');
}

function setSchedule(habit, from, plan) {
  habit.schedule = habit.schedule.filter(entry => entry.from < from);
  const previous = habit.schedule.at(-1);
  if (!previous || JSON.stringify(previous.plan) !== JSON.stringify(plan)) habit.schedule.push({ from, plan });
}

export function saveHabit(habits, { id, name, plan, details }, today) {
  name = name.trim();
  if (!name || name.length > 80) throw Error('Enter a habit name of up to 80 characters.');
  if (details !== undefined && (typeof details !== 'string' || details.length > 500)) {
    throw Error('Habit details can have up to 500 characters.');
  }
  if (!validPlan(plan)) throw Error('Choose a valid habit schedule.');
  const next = structuredClone(habits);
  const habit = next.find(item => item.id === id);
  if (!habit) {
    next.push({ id, name, plan, hidden: false, schedule: [{ from: today, plan }], logs: {} });
  } else {
    habit.name = name;
    if (JSON.stringify(habit.plan) !== JSON.stringify(plan)) {
      if (habit.plan.kind !== 'quota' && plan.kind !== 'quota' &&
          JSON.stringify([...habit.plan.days].sort()) !== JSON.stringify([...plan.days].sort())) {
        throw Error('Use Edit days to change weekdays once.');
      }
      if (habit.dayEdit && (habit.plan.kind === 'quota') !== (plan.kind === 'quota')) {
        throw Error('This habit’s weekdays are locked. Create a separate habit for a different type.');
      }
      habit.plan = plan;
      if (!habit.hidden) {
        const current = scheduledPlan(habit, today);
        const from = current?.kind === 'quota' ? nextHabitDay(periodBounds(today, current.period).end) : nextHabitDay(today);
        setSchedule(habit, from, plan);
      }
    }
  }
  if (details !== undefined) next.find(item => item.id === id).details = details.trim();
  limit(next, today);
  return next;
}

export function hideHabit(habits, id, hidden, today) {
  const next = structuredClone(habits);
  const habit = next.find(item => item.id === id);
  if (!habit || habit.hidden === hidden) return next;
  habit.hidden = hidden;
  if (hidden) {
    setSchedule(habit, nextHabitDay(today), null);
  } else if (scheduledPlan(habit, today)) {
    setSchedule(habit, nextHabitDay(today), habit.plan);
  } else {
    setSchedule(habit, today, habit.plan);
  }
  limit(next, today);
  return next;
}

export function logHabit(habits, id, date, today, delta) {
  if (date !== today) throw Error('You can only check off today’s habits.');
  if (delta !== 1 && delta !== -1) throw Error('Change the daily count one at a time.');
  const next = structuredClone(habits);
  const habit = next.find(item => item.id === id);
  if (!habit || habit.hidden) throw Error('Unhide the habit before logging it.');
  const { plan, target, count } = habitDay(habit, today, today);
  if (!plan || (!target && plan.kind !== 'quota')) throw Error('This habit is off today.');
  const cap = plan.kind === 'quota' ? MAX_HABIT_COUNT + 1 : target;
  const value = Math.max(0, Math.min(cap, count + delta));
  if (value) habit.logs[today] = value;
  else delete habit.logs[today];
  return next;
}

export function validateHabits(habits) {
  const invalid = () => { throw Error('Invalid habit data.'); };
  if (!Array.isArray(habits)) invalid();
  const ids = new Set();
  for (const habit of habits) {
    if (!habit || typeof habit.id !== 'string' || !/^[\w-]{1,80}$/.test(habit.id) || ids.has(habit.id) ||
        typeof habit.name !== 'string' || !habit.name.trim() || habit.name.length > 80 ||
        (habit.details !== undefined && (typeof habit.details !== 'string' || habit.details.length > 500)) ||
        typeof habit.hidden !== 'boolean' || !validPlan(habit.plan) ||
        !Array.isArray(habit.schedule) || !habit.schedule.length ||
        !habit.logs || typeof habit.logs !== 'object' || Array.isArray(habit.logs)) invalid();
    ids.add(habit.id);
    if (habit.dayEdit !== undefined && (!habit.dayEdit || !validDate(habit.dayEdit.date) ||
        habit.dayEdit.date < habit.schedule[0].from || !validPlan({ days: habit.dayEdit.days, target: 1 }) ||
        habit.plan.kind === 'quota')) invalid();
    let previous = '';
    for (const entry of habit.schedule) {
      if (!entry || !validDate(entry.from) || entry.from <= previous ||
          (entry.plan !== null && !validPlan(entry.plan))) invalid();
      previous = entry.from;
    }
    for (const [date, count] of Object.entries(habit.logs)) {
      const plan = scheduledPlan(habit, date);
      if (!validDate(date) || !Number.isSafeInteger(count) || count < 1 ||
          !plan || count > (plan.kind === 'quota' ? MAX_HABIT_COUNT + 1 : targetFor(plan, dayNumber(date)))) invalid();
    }
  }
  limit(habits);
}
