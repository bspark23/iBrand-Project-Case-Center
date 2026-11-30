// /equipment/:projectId – the packing checklist for one project.
//
// How it works:
//   - The top card shows progress as a ring, and an Export PDF button.
//   - "Add an item" saves a new row straight away (Enter also works).
//   - Each row: tick box, name, notes, quantity stepper and delete.
//   - Name and notes save when you leave the box, so typing is never lost.
//   - The filter tabs (All, To pack, Ticked) only change what is shown.

import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import Icon from '../../../shared/ui/Icon.jsx';
import EmptyState from '../../../shared/ui/EmptyState.jsx';
import ConfirmDialog from '../../../shared/ui/ConfirmDialog.jsx';
import { useProject } from '../../m1-projects/store.js';
import { statusLabel, formatDateRange } from '../../m1-projects/labels.js';
import ClientAvatar from '../../m1-projects/components/ClientAvatar.jsx';
import { useEquipment, addEquipment, updateEquipment, deleteEquipment, equipmentPdfUrl, NAME_MAX, NOTES_MAX, QTY_MAX } from '../equipmentStore.js';

const FILTERS = [
  { value: 'all', label: 'All' },
  { value: 'todo', label: 'To pack' },
  { value: 'ticked', label: 'Ticked' },
];

export default function ChecklistPage() {
  const { projectId } = useParams();
  const project = useProject(projectId);
  const items = useEquipment(projectId);

  const [filter, setFilter] = useState('all');
  const [error, setError] = useState('');
  const [askDelete, setAskDelete] = useState(null);

  const ticked = items.filter((item) => item.checked).length;
  const percent = items.length ? Math.round((ticked / items.length) * 100) : 0;
  const shown = useMemo(() => {
    if (filter === 'todo') return items.filter((item) => !item.checked);
    if (filter === 'ticked') return items.filter((item) => item.checked);
    return items;
  }, [items, filter]);

  if (!project) {
    return (
      <div className="page eq-page">
        <BackLink />
        <EmptyState icon="alert" title="Project not found" action={<Link to="/equipment" className="btn btn-primary">Back to packing lists</Link>}>
          It may have been deleted.
        </EmptyState>
      </div>
    );
  }

  // Runs an action and shows its error, if any, under the header.
  function run(action) {
    try {
      action();
      setError('');
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="page eq-page">
      <BackLink />

      <section className="eq-hero card">
        <div className="eq-hero-main">
          <p className="eq-hero-client">
            <ClientAvatar client={project.client} size={26} />
            {project.client?.name ?? 'No client'}
          </p>
          <h1>{project.title}</h1>
          <p className="muted">
            {statusLabel(project.status)} · {formatDateRange(project.start_date, project.end_date)}
          </p>
        </div>

        <div className="eq-ring-wrap">
          <Ring percent={percent} />
          <div className="eq-ring-text">
            <strong>{ticked}</strong>
            <span>of {items.length} ticked</span>
          </div>
        </div>

        <a className="btn eq-export" href={equipmentPdfUrl(project.id)} download>
          <Icon name="archive" size={16} />
          Export PDF
        </a>
      </section>

      <AddItem projectId={project.id} onError={setError} />

      {error && (
        <div className="alert alert-error" role="alert">
          <Icon name="alert" size={18} />
          <span>{error}</span>
          <button type="button" className="alert-close" onClick={() => setError('')} aria-label="Dismiss">
            <Icon name="x" size={16} />
          </button>
        </div>
      )}

      {items.length > 0 && (
        <div className="eq-filters" role="tablist" aria-label="Show items">
          {FILTERS.map((f) => {
            const count = f.value === 'todo' ? items.length - ticked : f.value === 'ticked' ? ticked : items.length;
            return (
              <button
                key={f.value}
                type="button"
                role="tab"
                aria-selected={filter === f.value}
                className={`eq-filter ${filter === f.value ? 'is-active' : ''}`}
                onClick={() => setFilter(f.value)}
              >
                {f.label} <span>{count}</span>
              </button>
            );
          })}
        </div>
      )}

      {items.length === 0 ? (
        <EmptyState icon="box" title="Nothing on the list yet">
          Add the first item above. Quantity, notes and ticks are saved as you go.
        </EmptyState>
      ) : shown.length === 0 ? (
        <EmptyState icon="check" title={filter === 'ticked' ? 'Nothing ticked yet' : 'Everything is ticked'}>
          Switch to another tab to see the rest.
        </EmptyState>
      ) : (
        <ul className="eq-list card" aria-label="Equipment items">
          {shown.map((item) => (
            <Row
              key={item.id}
              item={item}
              onChange={(changes) => run(() => updateEquipment(item.id, changes))}
              onDelete={() => setAskDelete(item)}
            />
          ))}
        </ul>
      )}

      <ConfirmDialog
        open={Boolean(askDelete)}
        tone="danger"
        icon="trash"
        title={`Remove "${askDelete?.item_name}"?`}
        confirmLabel="Remove"
        onConfirm={() => {
          const id = askDelete.id;
          setAskDelete(null);
          run(() => deleteEquipment(id));
        }}
        onCancel={() => setAskDelete(null)}
      >
        It will be taken off the list and the PDF.
      </ConfirmDialog>
    </div>
  );
}

function BackLink() {
  return (
    <Link to="/equipment" className="back-link">
      <Icon name="arrowLeft" size={16} />
      All packing lists
    </Link>
  );
}

// A circle that fills up as items are ticked.
function Ring({ percent }) {
  const radius = 44;
  const length = 2 * Math.PI * radius;
  return (
    <svg className="eq-ring" width="112" height="112" viewBox="0 0 112 112" aria-label={`${percent}% ticked`} role="img">
      <circle cx="56" cy="56" r={radius} className="eq-ring-track" />
      <circle
        cx="56"
        cy="56"
        r={radius}
        className="eq-ring-fill"
        strokeDasharray={length}
        strokeDashoffset={length - (percent / 100) * length}
      />
    </svg>
  );
}

// The form at the top for adding an item.
function AddItem({ projectId, onError }) {
  const [name, setName] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [notes, setNotes] = useState('');

  function submit(event) {
    event.preventDefault();
    try {
      addEquipment(projectId, { item_name: name, quantity, notes });
      setName('');
      setQuantity(1);
      setNotes('');
      onError('');
    } catch (err) {
      onError(err.message);
    }
  }

  return (
    <form className="eq-add card" onSubmit={submit}>
      <label className="eq-add-name">
        <span className="sr-only">Item name</span>
        <Icon name="plus" size={16} />
        <input
          placeholder="Add an item, e.g. Sony FX3 camera"
          value={name}
          maxLength={NAME_MAX + 10}
          onChange={(e) => setName(e.target.value)}
        />
      </label>
      <Stepper value={quantity} onChange={setQuantity} label="Quantity" />
      <input
        className="eq-add-notes"
        placeholder="Notes (optional)"
        value={notes}
        maxLength={NOTES_MAX}
        onChange={(e) => setNotes(e.target.value)}
        aria-label="Notes"
      />
      <button type="submit" className="btn btn-primary" disabled={!name.trim()}>
        Add
      </button>
    </form>
  );
}

// One row of the list. Name and notes keep their own typing state and save on blur.
function Row({ item, onChange, onDelete }) {
  const [name, setName] = useState(item.item_name);
  const [notes, setNotes] = useState(item.notes);

  const saveName = () => {
    if (name.trim() !== item.item_name) onChange({ item_name: name });
    else setName(item.item_name);
  };
  const saveNotes = () => {
    if (notes !== item.notes) onChange({ notes });
  };

  return (
    <li className={`eq-row ${item.checked ? 'is-ticked' : ''}`}>
      <button
        type="button"
        className="eq-tick"
        aria-pressed={item.checked}
        aria-label={item.checked ? `Unpack ${item.item_name}` : `Tick ${item.item_name}`}
        onClick={() => onChange({ checked: !item.checked })}
      >
        {item.checked && <Icon name="check" size={16} strokeWidth={3} />}
      </button>

      <div className="eq-row-main">
        <input
          className="eq-name"
          value={name}
          maxLength={NAME_MAX + 10}
          onChange={(e) => setName(e.target.value)}
          onBlur={saveName}
          onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
          aria-label="Item name"
        />
        <input
          className="eq-notes"
          value={notes}
          maxLength={NOTES_MAX}
          placeholder="Add a note"
          onChange={(e) => setNotes(e.target.value)}
          onBlur={saveNotes}
          onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
          aria-label="Notes"
        />
      </div>

      <Stepper value={item.quantity} onChange={(qty) => onChange({ quantity: qty })} label={`Quantity of ${item.item_name}`} />

      <button type="button" className="icon-btn icon-btn-danger" onClick={onDelete} aria-label={`Remove ${item.item_name}`} title="Remove">
        <Icon name="trash" size={16} />
      </button>
    </li>
  );
}

// − 2 + buttons for a quantity.
function Stepper({ value, onChange, label }) {
  const set = (next) => onChange(Math.min(QTY_MAX, Math.max(1, next)));
  return (
    <div className="eq-stepper" role="group" aria-label={label}>
      <button type="button" onClick={() => set(Number(value) - 1)} disabled={Number(value) <= 1} aria-label="One less">
        −
      </button>
      <span aria-live="polite">{value}</span>
      <button type="button" onClick={() => set(Number(value) + 1)} disabled={Number(value) >= QTY_MAX} aria-label="One more">
        +
      </button>
    </div>
  );
}
