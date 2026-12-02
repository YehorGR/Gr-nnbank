import app from './app.js';

// PORT can be changed later for deployment without changing the source code.
const port = Number(process.env.PORT) || 4000;
app.listen(port, () => console.log(`GrønnBank Helpdesk API kjører på http://localhost:${port}`));
