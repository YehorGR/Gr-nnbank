import { useEffect, useRef, useState } from 'react';
import { Check, Pencil, RefreshCw, Search } from 'lucide-react';
import { formatDate } from '../utils/date.js';

export default function TicketTable({
  tickets, searchText, onSearchChange, onEdit, onClose, onRefresh,
  isAdmin, isLoading, isClosing, closeError, loadError, isReady, actionsLocked
}) {
  const [closeCandidate, setCloseCandidate] = useState(null);
  const [showCloseError, setShowCloseError] = useState(false);
  const table = useRef(null);
  const confirmButton = useRef(null);
  const query = searchText.trim().toLocaleLowerCase('nb-NO');
  const filteredTickets = tickets.filter((ticket) => {
    const searchableText = `#${ticket.id} ${ticket.title} ${ticket.requester}`.toLocaleLowerCase('nb-NO');
    return searchableText.includes(query);
  });

  useEffect(() => {
    if (closeCandidate !== null) confirmButton.current?.focus();
  }, [closeCandidate]);

  function dismissClose() {
    setCloseCandidate(null);
    requestAnimationFrame(() => {
      table.current?.querySelector(`[data-close-ticket="${closeCandidate}"]`)?.focus();
    });
  }

  async function confirmClose(id) {
    if (await onClose(id)) {
      setCloseCandidate(null);
      requestAnimationFrame(() => {
        table.current?.querySelector(`[data-edit-ticket="${id}"]`)?.focus();
      });
    } else {
      setShowCloseError(true);
    }
  }

  return (
    <section className="table-card" aria-labelledby="ticket-table-title">
      <div className="table-header">
        <h2 id="ticket-table-title">Registrerte saker</h2>
        <div className="table-tools">
          <label className="search-field">
            <Search size={18} aria-hidden="true" />
            <span className="sr-only">Søk etter sak eller navn</span>
            <input type="search" value={searchText} onChange={(event) => {
              setCloseCandidate(null);
              onSearchChange(event.target.value);
            }} placeholder="Søk etter sak eller navn" disabled={!isReady} />
          </label>
          <button type="button" className="button button-secondary refresh-button" onClick={onRefresh} disabled={actionsLocked}>
            <RefreshCw size={17} aria-hidden="true" />
            Oppdater
          </button>
        </div>
      </div>

      {isLoading && <p className="table-message" role="status">Laster saker …</p>}
      {loadError && <p className="table-message error-text" role="alert">{loadError} Velg Oppdater for å prøve igjen.</p>}
      {isReady && !isLoading && filteredTickets.length === 0 && (
        <p className="table-message">{query ? 'Ingen saker samsvarer med søket.' : 'Ingen saker er registrert her ennå.'}</p>
      )}

      {filteredTickets.length > 0 && (
        <table className="ticket-table" role="table" ref={table}>
          <thead role="rowgroup">
            <tr role="row">
              <th scope="col" role="columnheader">Sak</th>
              <th scope="col" role="columnheader">Innmelder</th>
              <th scope="col" role="columnheader">Kategori</th>
              <th scope="col" role="columnheader">Prioritet</th>
              <th scope="col" role="columnheader">Status</th>
              <th scope="col" role="columnheader">Opprettet</th>
              {isAdmin && <th scope="col" role="columnheader">Handling</th>}
            </tr>
          </thead>
          <tbody role="rowgroup">
            {filteredTickets.map((ticket) => (
              <tr key={ticket.id} role="row">
                <td className="ticket-name" role="cell">
                  <span className="ticket-id">#{ticket.id}</span>
                  <strong>{ticket.title}</strong>
                  {ticket.description && (
                    <details className="ticket-details">
                      <summary aria-label={`Beskrivelse for sak #${ticket.id}`}>Beskrivelse</summary>
                      <p>{ticket.description}</p>
                    </details>
                  )}
                </td>
                <td role="cell"><span className="mobile-label" aria-hidden="true">Innmelder</span>{ticket.requester}</td>
                <td role="cell"><span className="mobile-label" aria-hidden="true">Kategori</span>{ticket.category}</td>
                <td role="cell">
                  <span className="mobile-label" aria-hidden="true">Prioritet</span>
                  <span className={`priority priority-${ticket.priority.toLowerCase()}`}>{ticket.priority}</span>
                </td>
                <td role="cell">
                  <span className="mobile-label" aria-hidden="true">Status</span>
                  <span className={`status status-${ticket.status.toLowerCase()}`}>{ticket.status}</span>
                </td>
                <td role="cell"><span className="mobile-label" aria-hidden="true">Opprettet</span>{formatDate(ticket.created_at)}</td>
                {isAdmin && (
                  <td className="row-actions" role="cell">
                    {closeCandidate === ticket.id && ticket.status !== 'Lukket' ? (
                      <>
                        <div className="row-action-group" aria-label={`Bekreft lukking av sak #${ticket.id}`} role="group">
                          <button type="button" className="action-button" onClick={dismissClose} disabled={isClosing}>Avbryt</button>
                          <button ref={confirmButton} type="button" className="action-button action-confirm"
                            onClick={() => confirmClose(ticket.id)} disabled={actionsLocked}>{isClosing ? 'Lukker …' : 'Lukk sak'}</button>
                        </div>
                        {showCloseError && closeError && <p className="row-error" role="alert">{closeError}</p>}
                      </>
                    ) : (
                      <div className="row-action-group">
                        <button type="button" className="action-button" data-edit-ticket={ticket.id}
                          onClick={(event) => {
                            setCloseCandidate(null);
                            onEdit(ticket, event.currentTarget);
                          }} disabled={actionsLocked}>
                          <Pencil size={15} aria-hidden="true" /> Rediger
                        </button>
                        {ticket.status !== 'Lukket' && (
                          <button type="button" className="action-button" data-close-ticket={ticket.id}
                            onClick={() => {
                              setShowCloseError(false);
                              setCloseCandidate(ticket.id);
                            }} disabled={actionsLocked}>
                            <Check size={15} aria-hidden="true" /> Avslutt
                          </button>
                        )}
                      </div>
                    )}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}

// Søk endrer visningen, mens onEdit og onClose sender handlingen til TicketWorkspace.
