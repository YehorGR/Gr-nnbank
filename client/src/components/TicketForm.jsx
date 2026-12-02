import { useState } from 'react';

export default function TicketForm({ ticket, user, options, onCancel, onSubmit, error, isSaving }) {
  const [formData, setFormData] = useState(() => ({
    title: ticket?.title ?? '',
    requester: ticket?.requester ?? user.username,
    description: ticket?.description ?? '',
    category: ticket?.category ?? 'Programvare',
    priority: ticket?.priority ?? 'Normal',
    status: ticket?.status ?? 'Åpen'
  }));
  const [validationError, setValidationError] = useState('');
  const isAdmin = user.role === 'admin';

  function handleChange(event) {
    const { name, value } = event.target;
    setFormData((fields) => ({ ...fields, [name]: value }));
    setValidationError('');
  }

  function handleSubmit(event) {
    event.preventDefault();
    if (!formData.title.trim()) {
      setValidationError('Fyll inn en tittel for saken.');
      return;
    }
    if (isAdmin && !formData.requester.trim()) {
      setValidationError('Fyll inn navnet på innmelderen.');
      return;
    }

    const { title, category, priority, description, requester, status } = formData;
    const fields = { title, category, priority, description };
    if (isAdmin) {
      fields.requester = requester;
      fields.status = status;
    }
    onSubmit(fields);
  }

  return (
    <section className="form-card" aria-labelledby="ticket-form-title">
      <h2 id="ticket-form-title">{ticket ? `Rediger sak #${ticket.id}` : 'Opprett ny sak'}</h2>
      <form onSubmit={handleSubmit}>
        <fieldset disabled={isSaving}>
          <label className="field">
            Tittel
            <input name="title" value={formData.title} onChange={handleChange} maxLength={120}
              placeholder="For eksempel: Skriveren svarer ikke" required autoFocus />
          </label>
          {isAdmin && (
            <label className="field">
              Innmelder
              <input name="requester" value={formData.requester} onChange={handleChange} maxLength={100} required />
            </label>
          )}
          <div className="form-grid">
            <label className="field">
              Kategori
              <select name="category" value={formData.category} onChange={handleChange}>
                {options.categories.map((category) => <option key={category}>{category}</option>)}
              </select>
            </label>
            <label className="field">
              Prioritet
              <select name="priority" value={formData.priority} onChange={handleChange}>
                {options.priorities.map((priority) => <option key={priority}>{priority}</option>)}
              </select>
            </label>
          </div>
          {isAdmin && ticket && (
            <label className="field">
              Status
              <select name="status" value={formData.status} onChange={handleChange}>
                {options.statuses.map((status) => <option key={status}>{status}</option>)}
              </select>
            </label>
          )}
          <label className="field">
            Beskrivelse <span className="optional">(valgfritt)</span>
            <textarea name="description" value={formData.description} onChange={handleChange}
              rows={4} maxLength={2000} placeholder="Hva skjedde, og når oppstod problemet?" />
          </label>
          {(validationError || error) && <p className="feedback feedback-error" role="alert">{validationError || error}</p>}
          <div className="form-actions">
            <button type="button" className="button button-secondary" onClick={onCancel}>Avbryt</button>
            <button type="submit" className="button button-primary">{isSaving ? 'Lagrer …' : 'Lagre sak'}</button>
          </div>
        </fieldset>
      </form>
    </section>
  );
}

// Skjemaet bruker alternativene fra API-et. Ved opprettelse fra en medarbeider
// fyller serveren ut innmelderen og setter status til Åpen.
