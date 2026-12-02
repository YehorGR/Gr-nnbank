const norwegianDate = new Intl.DateTimeFormat('nb-NO', {
  dateStyle: 'medium',
  timeStyle: 'short'
});

export function formatDate(value) {
  if (typeof value !== 'string' || !value.trim()) return '–';

  const dateText = value.replace(' ', 'T');
  const hasTimeZone = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(dateText);
  const date = new Date(hasTimeZone ? dateText : `${dateText}Z`);

  return Number.isNaN(date.getTime()) ? '–' : norwegianDate.format(date);
}

// Datoer uten tidssone fra SQLite leses som UTC og vises i brukerens lokale tid.
