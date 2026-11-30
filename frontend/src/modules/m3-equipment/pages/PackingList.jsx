// /equipment/:projectId – one project's packing list.
//
// What the user can do here:
//   - Tap an item's box to mark it packed (tap again to unmark it).
//   - Type an item at the bottom and press Enter to add it (quick add).
//   - Edit or delete an item with the buttons on the right of its row.
//   - Filter to "Still to pack" or "Packed", and search by name.
//   - Download the whole list as a spreadsheet (CSV).

import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import Icon from '../../../shared/ui/Icon.jsx';
import EmptyState from '../../../shared/ui/EmptyState.jsx';
import Modal from '../../../shared/ui/Modal.jsx';
import ConfirmDialog from '../../../shared/ui/ConfirmDialog.jsx';
import StatusBadge from '../../m1-projects/components/StatusBadge.jsx';
import { useProject } from '../../m1-projects/store.js';
import {
  useProjectEquipment, addEquipment, updateEquipment, toggleEquipmentPacked, removeEquipment,
  validateEquipment, equipmentExportUrl, ITEM_NAME_MAX, NOTES_MAX, QUANTITY_MAX,
} from '../equipmentStore.js';

const FILTERS = [
  { value: 'all', label: 'Everything' },
  { value: 'open', label: 'Still to pack' },
  { value: 'packed', label: 'Packed' },
];

export default function PackingList() {
  const { projectId } = useParams();
  const project = useProject(projectId);
  const items = useProjectEquipment(projectId);

  const [filter, setFilter] = useState('all');
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState(null); // an item, or null
  const [removing, setRemoving] = useState(null);
  const [error, setError] = useState(null);

  const packed = items.filter((i) => i.checked).length;
  const percent = items.length ? Math.round((packed / items.length) * 100) : 0;

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items
      .filter((i) => (filter === 'all' ? true : filter === 'packed' ? i.checked : !i.checked))
      .filter((i) => !q || i.item_name.toLowerCase().includes(q) || i.notes.toLowerCase().includes(q));
  }, [items, filter, query]);

  if (!project) {
    return (
      <div className="page">
        <Link to="/equipment" className="back-link"><Icon name="arrowLeft" size={16} />All projects</Link>
        <EmptyState icon="alert" title="Project not found" action={<Link to="/equipment" className="btn btn-primary">Back to equipment</Link>}>
          This project may have been deleted.
        </EmptyState>
      </div>
    );
  }

  // Runs an action and shows the error if a rule blocks it.
  function attempt(action) {
    try {
      action();
      setError(null);
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="page equipment-page">
      <Link to="/equipment" className="back-link"><Icon name="arrowLeft" size={16} />All projects</Link>

      <header className="slip-head">
        <div className="slip-title">
          <p className="eyebrow">Packing list</p>
          <h1>{project.title}</h1>
          <div className="slip-tags">
            <span className="muted">{project.client?.name ?? 'No client'}</span>
            <StatusBadge status={project.status} />
          </div>
        </div>

        <div className="slip-summary">
          <div className="slip-count">
            <strong>{packed}</strong>
            <span>/ {items.length} packed</span>
          </div>
          <div className="slip-progress" aria-label={`${percent}% packed`}>
            <span style={{ width: `${percent}%` }} />
          </div>
          <a className="btn btn-sm" href={equipmentExportUrl(project.id)} download>
            <Icon name="archive" size={15} />
            Download CSV
          </a>
        </div>
      </header>

      <section className="slip">
        <div className="slip-toolbar">
          <div className="slip-filters" role="tablist" aria-label="Show items">
            {FILTERS.map((f) => (
              <button
                key={f.value}
                type="button"
                role="tab"
                aria-selected={filter === f.value}
                className={`slip-filter ${filter === f.value ? 'is-active' : ''}`}
                onClick={() => setFilter(f.value)}
              >
                {f.label}
              </button>
            ))}
          </div>
          <label className="slip-search">
            <Icon name="search" size={15} />
            <input type="search" placeholder="Find an item" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Find an item" />
          </label>
        </div>

        {error && (
          <div className="alert alert-error slip-alert" role="alert">
            <Icon name="alert" size={18} />
            <span>{error}</span>
          </div>
        )}

        {items.length === 0 ? (
          <EmptyState icon="box" title="Nothing on the list yet">
            Type an item below and press Enter. Add cameras, lights, mics, batteries and anything else you'll need.
          </EmptyState>
        ) : visible.length === 0 ? (
          <p className="slip-empty">No items match this view.</p>
        ) : (
          <ul className="slip-items">
            {visible.map((item) => (
              <li key={item.id} className={`slip-item ${item.checked ? 'is-packed' : ''}`}>
                <button
                  type="button"
                  className="slip-box"
                  role="checkbox"
                  aria-checked={item.checked}
                  aria-label={`${item.checked ? 'Unpack' : 'Pack'} ${item.item_name}`}
                  onClick={() => attempt(() => toggleEquipmentPacked(item.id))}
                >
                  {item.checked && <Icon name="check" size={16} strokeWidth={3} />}
                </button>

                <div className="slip-text">
                  <span className="slip-name">{item.item_name}</span>
                  {item.notes && <span className="slip-note">{item.notes}</span>}
                </div>

                <span className="slip-qty" title="Quantity">×{item.quantity}</span>

                <div className="slip-actions">
                  <button type="button" className="icon-btn" onClick={() => setEditing(item)} aria-label={`Edit ${item.item_name}`} title="Edit">
                    <Icon name="edit" size={15} />
                  </button>
                  <button type="button" className="icon-btn icon-btn-danger" onClick={() => setRemoving(item)} aria-label={`Delete ${item.item_name}`} title="Delete">
                    <Icon name="trash" size={15} />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}

        <QuickAdd projectId={project.id} onError={setError} />
      </section>

      {editing && (
        <ItemForm
          key={editing.id}
          title="Edit item"
          item={editing}
          onClose={() => setEditing(null)}
          onSave={(values) => attempt(() => updateEquipment(editing.id, values))}
        />
      )}

      <ConfirmDialog
        open={Boolean(removing)}
        tone="danger"
        icon="trash"
        title={`Remove "${removing?.item_name}"?`}
        confirmLabel="Remove item"
        onConfirm={() => {
          attempt(() => removeEquipment(removing.id));
          setRemoving(null);
        }}
        onCancel={() => setRemoving(null)}
      >
        It will be taken off this packing list.
      </ConfirmDialog>
    </div>
  );
}

// The line at the bottom of the list. Enter adds the item and keeps the cursor here for the next one.
function QuickAdd({ projectId, onError }) {
  const [name, setName] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [showNotes, setShowNotes] = useState(false);
  const [notes, setNotes] = useState('');
  const [tried, setTried] = useState(false);

  const errors = validateEquipment({ item_name: name, quantity, notes });

  function submit(event) {
    event.preventDefault();
    setTried(true);
    if (Object.keys(errors).length) return;
    try {
      addEquipment(projectId, { item_name: name, quantity, notes });
      setName('');
      setQuantity(1);
      setNotes('');
      setShowNotes(false);
      setTried(false);
      onError(null);
    } catch (err) {
      onError(err.message);
    }
  }

  return (
    <form className="quick-add" onSubmit={submit} noValidate>
      <div className="quick-add-row">
        <span className="quick-add-plus" aria-hidden="true"><Icon name="plus" size={16} /></span>
        <input
          className="quick-add-name"
          placeholder="Add an item, e.g. Sony FX3 body"
          value={name}
          maxLength={ITEM_NAME_MAX + 10}
          onChange={(e) => setName(e.target.value)}
          aria-label="Item name"
          aria-invalid={tried && Boolean(errors.item_name)}
        />
        <div className="stepper" aria-label="Quantity">
          <button type="button" onClick={() => setQuantity((q) => Math.max(1, q - 1))} aria-label="One fewer">−</button>
          <input
            type="number"
            min={1}
            max={QUANTITY_MAX}
            value={quantity}
            onChange={(e) => setQuantity(Number(e.target.value) || 1)}
            aria-label="Quantity"
          />
          <button type="button" onClick={() => setQuantity((q) => Math.min(QUANTITY_MAX, q + 1))} aria-label="One more">+</button>
        </div>
        <button type="button" className="quick-add-notes" onClick={() => setShowNotes((s) => !s)}>
          {showNotes ? 'Hide note' : 'Add note'}
        </button>
        <button type="submit" className="btn btn-primary btn-sm">Add</button>
      </div>

      {showNotes && (
        <textarea
          className="quick-add-note"
          placeholder="A note, e.g. charge the batteries the night before"
          value={notes}
          maxLength={NOTES_MAX + 20}
          onChange={(e) => setNotes(e.target.value)}
          aria-label="Note"
        />
      )}

      {tried && (errors.item_name || errors.quantity || errors.notes) && (
        <p className="field-error quick-add-error">{errors.item_name || errors.quantity || errors.notes}</p>
      )}
    </form>
  );
}

// Edit form in a pop-up. Same fields as the quick add.
function ItemForm({ title, item, onClose, onSave }) {
  const [values, setValues] = useState({ item_name: item.item_name, quantity: item.quantity, notes: item.notes });
  const [tried, setTried] = useState(false);
  const errors = validateEquipment(values);
  const set = (name) => (e) => setValues((v) => ({ ...v, [name]: e.target.value }));

  function submit(e) {
    e.preventDefault();
    setTried(true);
    if (Object.keys(errors).length) return;
    onSave(values);
    onClose();
  }

  return (
    <Modal open title={title} onClose={onClose}>
      <form onSubmit={submit} noValidate>
        <div className={`field ${tried && errors.item_name ? 'has-error' : ''}`}>
          <div className="field-label"><label htmlFor="item-name">Item name</label></div>
          <input id="item-name" className="input" value={values.item_name} onChange={set('item_name')} />
          {tried && errors.item_name && <p className="field-error">{errors.item_name}</p>}
        </div>
        <div className={`field ${tried && errors.quantity ? 'has-error' : ''}`}>
          <div className="field-label"><label htmlFor="item-qty">Quantity</label></div>
          <input id="item-qty" className="input" type="number" min={1} max={QUANTITY_MAX} value={values.quantity} onChange={set('quantity')} />
          {tried && errors.quantity && <p className="field-error">{errors.quantity}</p>}
        </div>
        <div className={`field ${tried && errors.notes ? 'has-error' : ''}`}>
          <div className="field-label">
            <label htmlFor="item-notes">Notes</label>
            <span className="field-counter">Optional</span>
          </div>
          <textarea id="item-notes" className="input textarea" rows={3} value={values.notes} onChange={set('notes')} />
          {tried && errors.notes && <p className="field-error">{errors.notes}</p>}
        </div>
        <div className="modal-actions">
          <button type="button" className="btn" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn btn-primary"><Icon name="check" size={16} />Save changes</button>
        </div>
      </form>
    </Modal>
  );
}
