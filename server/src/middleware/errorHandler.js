export function errorHandler(error, _request, response, next) {
  if (response.headersSent) return next(error);
  if (error.type === 'entity.parse.failed') {
    return response.status(400).json({ error: 'Forespørselen inneholder ugyldig JSON.' });
  }
  if (error.type === 'entity.too.large') {
    return response.status(413).json({ error: 'Forespørselen er for stor.' });
  }
  if (error.type === 'charset.unsupported' || error.type === 'encoding.unsupported') {
    return response.status(415).json({ error: 'Formatet på forespørselen støttes ikke.' });
  }
  if (error.status === 400) {
    return response.status(400).json({ error: 'Ugyldig forespørsel.' });
  }
  console.error(error);
  return response.status(500).json({ error: 'En intern feil oppstod på serveren.' });
}

// errorHandler sender forståelige feilmeldinger til klienten og beholder tekniske detaljer i serverloggen.
