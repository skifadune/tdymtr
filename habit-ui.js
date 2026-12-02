import { HABIT_MILESTONES, habitDay, habitDays, editHabitDays, habitPlan, habitProgress, hideHabit, logHabit, nextHabitDay, quotaPlan, saveHabit } from './habits.js';
import { journalHabit } from './reflection.js';

const weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const monthFormat = new Intl.DateTimeFormat('en', { month: 'long', year: 'numeric', timeZone: 'UTC' });
const dayFormat = new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', timeZone: 'UTC' });

function calendarMonth(month, offset) {
  const date = new Date(month + '-01T00:00:00Z');
  date.setUTCMonth(date.getUTCMonth() + offset);
  return date.toISOString().slice(0, 7);
}

function describePlan(plan) {
  if (plan.kind === 'quota') return (plan.rule === 'max' ? 'At most ' : 'At least ') + plan.target + '× per ' + plan.period;
  if (plan.target > 1) return plan.target + '× per day' + (plan.days.length < 7 ? ' · ' + plan.days.map(day => weekdays[day]).join(' · ') : '');
  if (plan.days.length === 7) return 'Every day';
  return plan.days.map(day => weekdays[day]).join(' · ');
}

export function createHabitUI({ getData, commit, waitForWrites, today, uid, esc, btn, icon, showModal, closeModal, toast }) {
  let pending = Promise.resolve(), renderedDate = '', selectedId = '', selectedMonth = '', view = 'journal';
  let swipeStart, ignoreClickUntil = 0;
  const habits = () => getData()?.habits ?? [];
  const button = (label, action, cls, extra = '') => btn(label, action, cls, 'type="button" ' + extra);

  function card(habit, date) {
    const builtin=habit.id==='builtin-journaling';
    const day = habitDay(habit, date, date);
    const progress = habitProgress(habit, date);
    const period = day.period;
    const quota = day.plan?.kind === 'quota';
    const units = quota ? (day.plan.period === 'day' ? 'days' : day.plan.period === 'week' ? 'weeks' : 'months') : 'days';
    const periodCount = period?.count ?? 0;
    const id = `data-id="${esc(habit.id)}"`;
    const log = `${id} data-date="${date}"`;
    const next = HABIT_MILESTONES.find(m => !progress.earned.includes(m));
    let check = '<span class="habit-status">Off today</span>';
    if (habit.hidden) {
      check = '<span class="habit-status">Hidden</span>';
    } else if (quota) {
      check = `<div class="habit-counter">
        ${button('−', 'habit-log', 'btn secondary small', `${log} data-delta="-1" aria-label="Remove one occurrence today" ${day.count === 0 ? 'disabled' : ''}`)}
        <strong aria-label="${periodCount} of ${day.target} this period">${periodCount}/${day.target}</strong>
        ${button('+', 'habit-log', 'btn secondary small', `${log} data-delta="1" aria-label="Add one occurrence today"`)}
      </div>`;
    } else if (day.target > 1) {
      check = `<div class="habit-counter">
        ${button('−', 'habit-log', 'btn secondary small', `${log} data-delta="-1" aria-label="Remove one completion" ${day.count === 0 ? 'disabled' : ''}`)}
        <strong aria-label="${day.count} of ${day.target} today">${day.count}/${day.target}</strong>
        ${button('+', 'habit-log', 'btn secondary small', `${log} data-delta="1" aria-label="Add one completion" ${day.count >= day.target ? 'disabled' : ''}`)}
      </div>`;
    } else if (day.target === 1) {
      const done = day.status === 'done';
      check = button(done ? icon('check') + ' Done today' : 'Mark done', 'habit-log', 'btn small ' + (done ? 'secondary' : ''), `${log} data-delta="${done ? -1 : 1}" aria-pressed="${done}"`);
    }
    if(builtin)check=button(day.status==='done'?'✓ Journal complete':'Start now',day.status==='done'?'reflect-open':'reflect-start','btn small',`data-date="${date}"`);
    return `<article class="card habit-card">
      <div class="habit-card-head"><div><h3>${esc(habit.name)}</h3><span class="tiny">${describePlan(day.plan ?? { ...habit.plan, ...(habit.plan.kind !== 'quota' ? { days: habitDays(habit) } : {}) })}${day.plan && day.plan.target !== habit.plan.target && !habit.hidden ? ' · Target change pending' : ''}</span></div>${check}</div>
      ${habit.details ? `<p class="habit-details">${esc(habit.details)}</p>` : ''}
      ${quota ? quotaSummary(day, date) : ''}
      <div class="habit-streak"><div class="habit-streak-value"><strong>${progress.streak}</strong><span>${quota ? (day.plan.period + ' streak') : 'day streak'}</span></div><span class="habit-misses">${progress.misses}/2 ${quota ? 'failed' : 'missed'}</span></div>
      <div class="habit-progress">
      <div class="habit-progress-label"><span>${next ? 'Next milestone' : 'Milestones complete'}</span><strong>${next ? progress.completions + ' / ' + next : '180 / 180'} ${units}</strong></div>
        <progress max="${next || 180}" value="${next ? Math.min(progress.completions, next) : 180}" aria-label="Milestone progress"></progress>
        <div class="habit-milestones">${HABIT_MILESTONES.map(m => `<div data-milestone="${m}" class="${progress.earned.includes(m) ? 'earned' : m === next ? 'up-next' : ''}"><strong>${m}</strong><span>${progress.earned.includes(m) ? icon('check') + ' Earned' : m === next ? 'Up next' : units}</span></div>`).join('')}</div>
      </div>
      ${builtin?'':`<div class="actions habit-card-actions">
        ${button('Edit', 'habit-edit', 'btn secondary small', id)}
        ${button(habit.hidden ? 'Unhide' : 'Hide', habit.hidden ? 'habit-unhide' : 'habit-hide', 'text-btn', id)}
      </div>`}
    </article>`;
  }

  function content(showHidden = false) {
    const date = today();
    renderedDate = date;
    const active = [journalHabit(getData(),date),...habits().filter(h => !h.hidden)];
    const hidden = habits().filter(h => h.hidden);
    const selected = habits().find(h => h.id === selectedId) ?? active[0] ?? hidden[0];
    selectedId = selected?.id ?? '';
    const month = selectedMonth && selectedMonth <= date.slice(0, 7) ? selectedMonth : date.slice(0, 7);
    return `<div class="habit-heading">
      <div><h2 id="habit-heading">Habit Tracker</h2><p class="tiny">Journaling + ${active.length-1}/4 habits · ${dayFormat.format(new Date(date + 'T00:00:00Z'))}</p></div>
      ${button(icon('plus') + ' Add habit', 'habit-add', 'btn small', active.length >= 5 ? 'disabled' : '')}
    </div>
    ${active.length ? `<div class="habit-picker" role="group" aria-label="Active habits">${active.map(h => pickHabit(h, selected)).join('')}</div>` : ''}
    ${selected ? card(selected, date) : '<div class="habit-empty card"><strong>Start with one habit</strong><p>Pick a habit and build toward your first 18 days.</p></div>'}
    ${history(selected, month)}
    ${hidden.length ? `<details id="hidden-habits" class="habit-hidden" ${showHidden ? 'open' : ''}><summary>Hidden habits · ${hidden.length}</summary><div class="habit-picker" role="group" aria-label="Hidden habits">${hidden.map(h => pickHabit(h, selected)).join('')}</div></details>` : ''}
    ${habits().length ? '<p class="tiny habit-rule">Milestones count completed scheduled days or successful counter periods. A failed day or period breaks the streak. The third failure restarts milestone progress.</p>' : ''}`;
  }

  function quotaSummary(day, date) {
    const { plan, period, count } = day;
    const passed = period?.status === 'done';
    const failed = period?.status === 'missed';
    let label = passed ? 'Passed' : failed ? 'Failed' : plan.rule === 'max' ? 'Within limit' : (period?.count ?? 0) >= plan.target ? 'Target met' : 'In progress';
    const start = period?.start ?? date, end = period?.end ?? date;
    const format = value => dayFormat.format(new Date(value + 'T00:00:00Z'));
    const range = start === end ? format(start) : format(start) + ' – ' + format(end);
    const note = plan.rule === 'max' ? 'Over the limit fails immediately. Passes when the period ends.'
      : 'Under the target fails when the period ends.';
    return `<div class="habit-quota-summary"><span class="habit-quota-status ${failed ? 'failed' : passed ? 'passed' : ''}">${label}</span>
      <span class="tiny">${range} · ${count} logged today</span><p class="tiny">${note}</p></div>`;
  }

  function pickHabit(habit, selected) {
    return button(esc(habit.name), 'habit-select', 'btn secondary small', `data-id="${esc(habit.id)}" aria-pressed="${habit.id === selected?.id}"`);
  }

  function section(journal,goals='') {
    const tab = (key, label) => button(label, 'habit-view', 'habit-tab', `id="habit-tab-${key}" data-view="${key}" role="tab" aria-controls="habit-panel-${key}" aria-selected="${view === key}" tabindex="${view === key ? 0 : -1}"`);
    return `<div class="habit-switch" role="tablist" aria-label="Journal, habits and goals">${tab('journal', 'Journal')}${tab('habits', 'Habits')}${tab('goals','Goals')}</div>
      <div id="habit-panel-journal" role="tabpanel" aria-labelledby="habit-tab-journal" ${view === 'journal' ? '' : 'hidden'}>${journal}</div>
      <div id="habit-panel-habits" role="tabpanel" aria-labelledby="habit-tab-habits" ${view === 'habits' ? '' : 'hidden'}><section id="habit-tracker" aria-labelledby="habit-heading">${content()}</section></div><div id="habit-panel-goals" role="tabpanel" aria-labelledby="habit-tab-goals" ${view==='goals'?'':'hidden'}>${goals}</div>`;
  }

  function switchView(next, focus = false) {
    if (next === view) return;
    view = next;
    for (const key of ['journal', 'habits','goals']) {
      const tab = document.querySelector('#habit-tab-' + key);
      const panel = document.querySelector('#habit-panel-' + key);
      if (!tab || !panel) continue;
      const active = next === key;
      tab.setAttribute('aria-selected', String(active));
      tab.tabIndex = active ? 0 : -1;
      panel.hidden = !active;
      if (active && focus) tab.focus({ preventScroll: true });
    }
  }

  function refresh(focusAction, id) {
    const root = document.querySelector('#habit-tracker');
    if (!root) return;
    const showHidden = root.querySelector('#hidden-habits')?.open;
    const active = document.activeElement;
    const focusWasInside = root.contains(active);
    const delta = active?.dataset.delta;
    root.innerHTML = content(showHidden);
    if (!focusWasInside || !focusAction) return;
    const controls = [...root.querySelectorAll('button:not(:disabled)')];
    const matching = controls.filter(el => (el.dataset.id ?? '') === (id ?? ''));
    const target = matching.find(el => el.dataset.action === focusAction && el.dataset.delta === delta)
      || matching.find(el => el.dataset.action === focusAction)
      || matching[0];
    target?.focus({ preventScroll: true });
  }

  function edit(habit) {
    const plan = habit?.plan ?? habitPlan();
    const mode = plan.kind === 'quota' ? 'quota' : plan.target > 1 ? 'multi' : plan.days.length < 7 ? 'weekly' : 'daily';
    const options = [['daily', 'Every day'], ['weekly', 'Selected weekdays'], ['multi', 'Several times per day'], ['quota', 'Period counter · maximum or minimum']];
    showModal(habit ? 'Edit habit' : 'Add habit', `<form id="habit-form" data-id="${esc(habit?.id || '')}">
      <label class="field"><span>Habit name</span><input name="name" maxlength="80" required value="${esc(habit?.name || '')}" placeholder="e.g. Read"></label>
      <label class="field"><span>Details · optional</span><textarea name="details" rows="3" maxlength="500" placeholder="e.g. 10 pages after breakfast">${esc(habit?.details ?? '')}</textarea></label>
      <label class="field"><span>${habit ? 'Tracking' : 'Schedule'}</span><select name="mode">${options.filter(([value]) => !habit || !(value === 'weekly' && mode !== 'weekly') && !(mode === 'weekly' && value !== 'weekly')).map(([value, label]) => `<option value="${value}" ${value === mode ? 'selected' : ''} ${habit?.dayEdit && value === 'quota' ? 'disabled' : ''}>${habit && ['daily','weekly'].includes(value) ? 'Once per scheduled day' : label}</option>`).join('')}</select></label>
      <fieldset class="habit-weekdays" data-habit-weekdays ${mode === 'weekly' ? '' : 'hidden'} ${habit ? 'disabled' : ''}>
        <legend>Choose your days</legend><div>${[1, 2, 3, 4, 5, 6, 0].map(day => `<label><input name="weekday" type="checkbox" value="${day}" ${mode === 'weekly' && plan.days.includes(day) ? 'checked' : ''}> ${weekdays[day]}</label>`).join('')}</div>
      </fieldset>
      ${habit && plan.kind !== 'quota' ? `<div class="habit-days-edit"><span>${habitDays(habit).map(day => weekdays[day]).join(' · ')}</span>${habit.dayEdit ? '<p class="tiny">Days locked · one-time edit used</p>' : button('Edit days · once', 'habit-edit-days', 'btn secondary small', `data-id="${esc(habit.id)}"`)}<p class="tiny">Excluded days are off, including past dates. Your check-ins stay saved.</p></div>` : ''}
      <label class="field habit-target" data-habit-target ${mode === 'multi' ? '' : 'hidden'}><span>Times per day</span><input name="target" type="number" inputmode="numeric" min="2" step="1" required value="${Math.max(2, plan.target)}" ${mode === 'multi' ? '' : 'disabled'}></label>
      <fieldset class="habit-quota-fields" data-habit-quota ${mode === 'quota' ? '' : 'hidden'} ${mode === 'quota' ? '' : 'disabled'}>
       <label class="field"><span>Rule</span><select name="quotaRule">
        <option value="max" ${plan.rule !== 'min' ? 'selected' : ''}>Maximum · over the limit fails</option>
        <option value="min" ${plan.rule === 'min' ? 'selected' : ''}>Minimum · under the target fails</option>
       </select></label>
       <label class="field"><span>How many times?</span><input name="quotaTarget" type="number" inputmode="numeric" min="0" max="1000000" step="1" required value="${mode === 'quota' ? plan.target : 5}"></label>
       <label class="field"><span>Per</span><select name="quotaPeriod">
        ${[['day','Day'],['week','Week · Monday to Sunday'],['month','Calendar month']].map(([value,label])=>`<option value="${value}" ${plan.period===value?'selected':''}>${label}</option>`).join('')}
       </select></label>
       <p class="tiny">Each period starts counting from the day this habit is created or unhidden. Paused partial periods do not earn a pass.</p>
      </fieldset>
      <p class="tiny">${habit ? (plan.kind === 'quota' ? 'Rule changes start after the current period ends.' : 'Target changes start tomorrow.') : 'Up to 4 active habits, including 2 period counters and 1 daily multi-count habit.'}</p>
      <div class="form-actions"><button class="btn" type="submit">Save habit</button></div>
    </form>`);
  }

  function editDays(habit) {
    if (habit.dayEdit || habit.plan.kind === 'quota') return;
    showModal('Edit days · once', `<form id="habit-days-form" data-id="${esc(habit.id)}">
      <p class="note">Choose the days for ${esc(habit.name)}. Past misses on excluded days will stop counting and your streak will be recalculated.</p>
      <fieldset class="habit-weekdays"><legend>Scheduled days</legend><div>${[1,2,3,4,5,6,0].map(day => `<label><input name="weekday" type="checkbox" value="${day}" ${habitDays(habit).includes(day) ? 'checked' : ''}> ${weekdays[day]}</label>`).join('')}</div></fieldset>
      <p class="tiny">You can save this change only once. After saving, these days are locked. Existing check-ins are kept.</p>
      <label class="habit-day-confirm"><input name="confirm" type="checkbox" required> I understand: save once, then lock days.</label>
      <div class="form-actions">${button('Cancel', 'habit-edit', 'btn secondary', `data-id="${esc(habit.id)}"`)}<button class="btn" type="submit">Save & lock days</button></div>
    </form>`);
  }

  function modeChanged(select) {
    const form = select.form;
    form.querySelector('[data-habit-weekdays]').hidden = select.value !== 'weekly';
    const target = form.querySelector('[data-habit-target]');
    target.hidden = select.value !== 'multi';
    target.querySelector('input').disabled = target.hidden;
    const quota = form.querySelector('[data-habit-quota]');
    quota.hidden = select.value !== 'quota';
    quota.disabled = quota.hidden;
  }

  function history(habit, month) {
    const date = today();
    const start = new Date(month + '-01T00:00:00Z');
    const dayCount = new Date(calendarMonth(month, 1) + '-01T00:00:00Z').getTime() - start.getTime();
    const cells = Array.from({ length: dayCount / 86400000 }, (_, i) => {
      const key = month + '-' + String(i + 1).padStart(2, '0');
      const entry = habit ? habitDay(habit, key, date) : { status: 'off', target: 0 };
      const statuses = { done: 'Done', missed: 'Missed', pending: 'In progress', upcoming: 'Scheduled', off: habit ? 'Off' : 'No habit' };
      const count = key <= date && entry.plan?.kind === 'quota' && entry.period
        ? ` · Period total ${entry.period.count}/${entry.target}, ${entry.period.start} to ${entry.period.end}`
        : entry.target > 1 && key <= date ? ` ${entry.count}/${entry.target}` : '';
      const label = `${key} · ${statuses[entry.status]}${count}`;
      const symbol = { done: '✓', missed: '×', pending: '•' }[entry.status] ?? '';
      return `<span class="habit-day ${entry.status}${key === date ? ' current' : ''}" title="${label}" role="img" aria-label="${label}"><span>${i + 1}</span><small>${symbol}</small></span>`;
    }).join('');
    return `<section class="card habit-calendar-card" aria-label="Habit calendar"><div class="habit-history-nav">
      <div><h3>Calendar</h3><span class="tiny" aria-live="polite">${monthFormat.format(start)}</span></div>
      <div class="habit-month-buttons">
      ${button(icon('back'), 'habit-history', 'btn secondary small', `data-month="${calendarMonth(month, -1)}" aria-label="Previous month" ${!habit || month <= habit.schedule[0].from.slice(0, 7) ? 'disabled' : ''}`)}
      ${button(icon('next'), 'habit-history', 'btn secondary small', `data-month="${calendarMonth(month, 1)}" aria-label="Next month" ${!habit || month >= date.slice(0, 7) ? 'disabled' : ''}`)}</div>
    </div>
    <div class="habit-calendar">
      ${[1, 2, 3, 4, 5, 6, 0].map(day => `<span class="tiny">${weekdays[day]}</span>`).join('')}
      ${'<span></span>'.repeat((start.getUTCDay() + 6) % 7)}${cells}
    </div><p class="tiny habit-legend"><span>✓ Done</span><span>× Missed</span><span>• In progress</span></p></section>`;
  }

  function change(update, action, id, onSaved) {
    const task = pending.then(async () => {
      await waitForWrites();
      const data = getData();
      const next = { ...data, habits: update(data.habits ?? []) };
      const saved = await commit(next, '', false);
      if (saved) {
        onSaved?.();
        refresh(action, id);
      }
      return saved;
    }).catch(error => {
      toast(error.message);
      return false;
    });
    pending = task;
    return task;
  }

  async function submit(form, values) {
    const submitButton = form.querySelector('[type=submit]');
    if (submitButton.disabled) return;
    submitButton.disabled = true;
    const id = form.dataset.id || uid();
    if (form.id === 'habit-days-form') {
      const saved = await change(items => {
        if (!values.get('confirm')) throw Error('Confirm the one-time change before saving.');
        return editHabitDays(items, id, values.getAll('weekday').map(Number), today());
      });
      if (form.isConnected) {
        if (saved) { closeModal(); toast('Days updated · streak recalculated'); }
        else submitButton.disabled = false;
      }
      return;
    }
    const saved = await change(items => {
      const mode = values.get('mode');
      const existing = items.find(item => item.id === id);
      const plan = mode === 'weekly' ? habitPlan(existing?.plan.days ?? values.getAll('weekday').map(Number))
        : mode === 'multi' ? habitPlan(undefined, Number(values.get('target')))
        : mode === 'quota' ? quotaPlan(values.get('quotaPeriod'), values.get('quotaRule'), Number(values.get('quotaTarget'))) : habitPlan();
      return saveHabit(items, { id, name: String(values.get('name') ?? ''), details: String(values.get('details') ?? ''), plan }, today());
    }, undefined, undefined, () => {
      selectedId = id;
      if (!form.dataset.id) selectedMonth = '';
    });
    if (form.isConnected) {
      if (saved) closeModal();
      else submitButton.disabled = false;
    }
  }

  async function action(name, el) {
    const id = el.dataset.id;
    const habit = id==='builtin-journaling'?journalHabit(getData(),today()):habits().find(item => item.id === id);
    if (name === 'habit-view') {
      if (performance.now() >= ignoreClickUntil) switchView(el.dataset.view, true);
      return;
    }
    if (name === 'habit-history') {
      selectedMonth = el.dataset.month;
      refresh(name);
      return;
    }
    if (name === 'habit-add') return edit();
    if (!habit) return;
    if (name === 'habit-select') {
      selectedId = id;
      selectedMonth = '';
      refresh(name, id);
      return;
    }
    if (name === 'habit-edit') return edit(habit);
    if (name === 'habit-edit-days') return editDays(habit);
    if (name === 'habit-log') {
      let completed = false, unlocked = [];
      const date = today();
      const saved = await change(items => {
        const before = items.find(item => item.id === id);
        const next = logHabit(items, id, el.dataset.date, date, Number(el.dataset.delta));
        const after = next.find(item => item.id === id);
        completed = habitDay(before, date, date).status !== 'done' && habitDay(after, date, date).status === 'done';
        if (completed) {
          const previous = habitProgress(before, date).earned;
          unlocked = habitProgress(after, date).earned.filter(milestone => !previous.includes(milestone));
        }
        return next;
      }, name, id);
      if (saved && completed && selectedId === id) {
        document.querySelector('#habit-tracker .habit-day.current.done')?.classList.add('habit-check-in');
        for (const milestone of unlocked) {
          document.querySelector('#habit-tracker [data-milestone="' + milestone + '"]')?.classList.add('habit-unlocked');
          toast(milestone + '-day milestone earned!');
        }
      }
      return;
    }
    if (name === 'habit-hide' || name === 'habit-unhide') {
      return change(items => hideHabit(items, id, name === 'habit-hide', today()), 'habit-select', id);
    }
  }

  function refreshDate() {
    if (renderedDate !== today()) refresh();
  }

  function gesture(event) {
    if (event.type === 'keydown') {
      if (!event.target.closest('.habit-switch') || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
      event.preventDefault();
      const keys=['journal','habits','goals'];switchView(keys[Math.max(0,Math.min(2,keys.indexOf(view)+(event.key==='ArrowLeft'?-1:1)))],true);
    } else if (event.type === 'pointerdown') {
      if (event.isPrimary && event.pointerType !== 'mouse' && event.target.closest('.habit-switch')) {
        swipeStart = { id: event.pointerId, x: event.clientX, y: event.clientY };
      }
    } else if (event.pointerId === swipeStart?.id) {
      const dx = event.clientX - swipeStart.x;
      const dy = event.clientY - swipeStart.y;
      swipeStart = undefined;
      if (event.type === 'pointerup' && Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.5) {
        ignoreClickUntil = performance.now() + 450;
        switchView(dx < 0 ? 'habits' : 'journal', true);
      }
    }
  }

  return { section, submit, action, modeChanged, refreshDate, gesture, openJournal: () => switchView('journal'), openGoals:()=>switchView('goals'), settled: () => pending };
}
