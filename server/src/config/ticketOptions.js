// These arrays are the only values the API accepts from the user interface.
// Keeping them in one file makes validation easy to maintain.
export const ticketOptions = {
  categories: ['Maskinvare', 'Programvare', 'Nettverk', 'Tilgang', 'Annet'],
  priorities: ['Lav', 'Normal', 'Høy'],
  statuses: ['Åpen', 'Pågår', 'Lukket']
};
