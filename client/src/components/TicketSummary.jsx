export default function TicketSummary({ tickets }) {
  const open = tickets.filter((ticket) => ticket.status === 'Åpen').length;
  const inProgress = tickets.filter((ticket) => ticket.status === 'Pågår').length;
  const closed = tickets.filter((ticket) => ticket.status === 'Lukket').length;

  return (
    <dl className="summary" aria-label="Saker etter status">
      <div className="summary-open"><dt>Åpne saker</dt><dd>{open}</dd></div>
      <div className="summary-progress"><dt>Under arbeid</dt><dd>{inProgress}</dd></div>
      <div className="summary-closed"><dt>Lukkede saker</dt><dd>{closed}</dd></div>
    </dl>
  );
}

// Tallene bygger på hele sakslisten som kontoen har tilgang til, uavhengig av søket.
