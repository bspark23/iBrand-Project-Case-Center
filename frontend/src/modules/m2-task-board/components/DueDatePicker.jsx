// DueDatePicker – a compact calendar that pops up on task cards.
// Clicking the due date badge (or "Add date" if none) opens a small date picker.
// Saving calls onSave(dateString | null).

import { useEffect, useRef, useState } from 'react';
import Icon from '../../../shared/ui/Icon.jsx';
import { dueState, todayISO } from '../taskRules.js';
import './DueDatePicker.css';

function formatDisplay(dateStr) {
  if (!dateStr) return null;
  const [year, month, day] = dateStr.split('-');
  const d = new Date(Number(year), Number(month) - 1, Number(day));
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export default function DueDatePicker({ task, onSave, disabled }) {
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState(task.due_date ?? '');
  const ref = useRef(null);
  const state = dueState(task);

  // Keep local state in sync when task changes externally
  useEffect(() => {
    setValue(task.due_date ?? '');
  }, [task.due_date]);

  // Close on outside click
  useEffect(() => {
    if (!open) return;
    const handler = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [open]);

  // Close on Escape
  useEffect(() => {
    if (!open) return;
    const handler = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [open]);

  function save() {
    onSave(value || null);
    setOpen(false);
  }

  function clear() {
    setValue('');
    onSave(null);
    setOpen(false);
  }

  return (
    <div className="ddp" ref={ref}>
      <button
        type="button"
        className={`ddp-trigger ${state ? `due-${state.key}` : 'ddp-empty'} ${disabled ? 'ddp-disabled' : ''}`}
        onClick={() => !disabled && setOpen((o) => !o)}
        aria-label={task.due_date ? `Due date: ${formatDisplay(task.due_date)}. Click to change.` : 'Set a due date'}
        aria-expanded={open}
        aria-haspopup="dialog"
        draggable={false}
      >
        <Icon name="calendar" size={13} />
        <span>
          {task.due_date ? formatDisplay(task.due_date) : 'Set date'}
          {state && !task.due_date ? '' : state ? ` · ${state.text}` : ''}
        </span>
      </button>

      {open && (
        <div className="ddp-pop" role="dialog" aria-label="Pick a due date">
          <div className="ddp-pop-head">
            <span>Due date</span>
            <button type="button" className="ddp-close" onClick={() => setOpen(false)} aria-label="Close">
              <Icon name="x" size={14} />
            </button>
          </div>

          <div className="ddp-body">
            <input
              type="date"
              className="ddp-input"
              value={value}
              min={todayISO()}
              onChange={(e) => setValue(e.target.value)}
              autoFocus
            />

            <div className="ddp-quick">
              {[
                { label: 'Today', days: 0 },
                { label: 'Tomorrow', days: 1 },
                { label: '3 days', days: 3 },
                { label: '1 week', days: 7 },
                { label: '2 weeks', days: 14 },
              ].map(({ label, days }) => {
                const d = new Date();
                d.setDate(d.getDate() + days);
                const v = d.toISOString().slice(0, 10);
                return (
                  <button
                    key={label}
                    type="button"
                    className={`ddp-quick-btn ${value === v ? 'is-active' : ''}`}
                    onClick={() => setValue(v)}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="ddp-actions">
            {task.due_date && (
              <button type="button" className="ddp-clear" onClick={clear}>
                <Icon name="x" size={13} />
                Remove
              </button>
            )}
            <button
              type="button"
              className="ddp-save"
              onClick={save}
              disabled={!value}
            >
              <Icon name="check" size={14} />
              Set date
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
