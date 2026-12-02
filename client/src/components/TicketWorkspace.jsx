import { useEffect, useRef, useState } from 'react';
import { Plus } from 'lucide-react';
import { addTicket, closeTicket, fetchTicketOptions, fetchTickets, saveTicket } from '../api/ticketsApi.js';
import Header from './Header.jsx';
import TicketForm from './TicketForm.jsx';
import TicketSummary from './TicketSummary.jsx';
import TicketTable from './TicketTable.jsx';

function orderTickets(tickets) {
  return [...tickets].sort((first, second) => {
    const byStatus = Number(first.status === 'Lukket') - Number(second.status === 'Lukket');
    const byDate = (second.created_at || '').localeCompare(first.created_at || '');
    return byStatus || byDate || second.id - first.id;
  });
}

export default function TicketWorkspace({ session, onExpired, onLogout, isLoggingOut }) {
  const { token, user } = session;
  const isAdmin = user.role === 'admin';
  const [tickets, setTickets] = useState([]);
  const [options, setOptions] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [loadError, setLoadError] = useState('');
  const [editingTicket, setEditingTicket] = useState(null);
  const [isFormVisible, setIsFormVisible] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isClosing, setIsClosing] = useState(false);
  const [formError, setFormError] = useState('');
  const [actionError, setActionError] = useState('');
  const [notice, setNotice] = useState('');
  const [searchText, setSearchText] = useState('');
  const formTrigger = useRef(null);

  useEffect(() => {
    const controller = new AbortController();

    Promise.all([fetchTickets(token, controller.signal), fetchTicketOptions(controller.signal)])
      .then(([rows, ticketOptions]) => {
        if (controller.signal.aborted) return;
        setTickets(rows);
        setOptions(ticketOptions);
      })
      .catch((error) => {
        if (controller.signal.aborted) return;
        if (error.status === 401) onExpired(token);
        else setLoadError(error.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsLoading(false);
      });

    return () => controller.abort();
  }, [token, loadAttempt, onExpired]);

  function refreshTickets() {
    setIsLoading(true);
    setLoadError('');
    setNotice('');
    setLoadAttempt((attempt) => attempt + 1);
  }

  function openForm(ticket, trigger) {
    setNotice('');
    setActionError('');
    formTrigger.current = trigger;
    setEditingTicket(ticket);
    setFormError('');
    setIsFormVisible(true);
  }

  function dismissForm() {
    setIsFormVisible(false);
    setFormError('');
    requestAnimationFrame(() => formTrigger.current?.focus());
  }

  function applyTicket(ticket) {
    setTickets((rows) => orderTickets([...rows.filter((row) => row.id !== ticket.id), ticket]));
  }

  async function handleSave(ticket) {
    setIsSaving(true);
    setFormError('');
    try {
      const savedTicket = editingTicket
        ? await saveTicket(token, editingTicket.id, ticket)
        : await addTicket(token, ticket);
      applyTicket(savedTicket);
      setSearchText('');
      setNotice(editingTicket ? `Sak #${savedTicket.id} ble oppdatert.` : `Sak #${savedTicket.id} ble opprettet.`);
      dismissForm();
    } catch (error) {
      if (error.status === 401) onExpired(token);
      else setFormError(error.message);
    } finally {
      setIsSaving(false);
    }
  }

  async function handleClose(id) {
    setIsClosing(true);
    setActionError('');
    setNotice('');
    try {
      const closedTicket = await closeTicket(token, id);
      applyTicket(closedTicket);
      setNotice(`Sak #${closedTicket.id} ble lukket.`);
      return true;
    } catch (error) {
      if (error.status === 401) onExpired(token);
      else setActionError(error.message);
      return false;
    } finally {
      setIsClosing(false);
    }
  }

  const actionsLocked = isLoggingOut || isSaving || isClosing;
  return (
    <>
      <Header user={user} onLogout={onLogout} isLoggingOut={isLoggingOut} />
      <main className="page">
        <header className="workspace-heading">
          <div>
            <h1>{isAdmin ? 'Alle saker' : 'Mine saker'}</h1>
            <p className="muted">{isAdmin ? 'Behandle IT-saker registrert i GrønnBank.' : 'Opprett og følg opp dine IT-saker.'}</p>
          </div>
          <button type="button" className="button button-primary"
            disabled={!options || actionsLocked || isFormVisible} onClick={(event) => openForm(null, event.currentTarget)}>
            <Plus size={19} aria-hidden="true" />
            Opprett sak
          </button>
        </header>

        {options && <TicketSummary tickets={tickets} />}
        {isFormVisible && (
          <TicketForm
            ticket={editingTicket}
            user={user}
            options={options}
            error={formError}
            isSaving={isSaving || isLoggingOut}
            onSubmit={handleSave}
            onCancel={dismissForm}
          />
        )}
        {notice && <p className="feedback feedback-success workspace-feedback" role="status">{notice}</p>}
        <TicketTable
          tickets={tickets}
          searchText={searchText}
          onSearchChange={setSearchText}
          onEdit={openForm}
          onClose={handleClose}
          onRefresh={refreshTickets}
          isAdmin={isAdmin}
          isLoading={isLoading}
          isClosing={isClosing}
          closeError={actionError}
          loadError={loadError}
          isReady={Boolean(options)}
          actionsLocked={actionsLocked || isFormVisible || isLoading}
        />
      </main>
    </>
  );
}

// Rollevalget styrer handlingene som vises. Backend kontrollerer fortsatt rettighetene.
// applyTicket bruker den lagrede raden fra API-et og beholder rekkefølgen i sakslisten.
