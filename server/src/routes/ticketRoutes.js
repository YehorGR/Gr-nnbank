import { Router } from 'express';
import {
  createTicket, editTicket, finishTicket, getAllTickets, getTicket, getTicketOptions
} from '../controllers/ticketController.js';
import { requireAdmin, requireUser } from '../middleware/auth.js';

const router = Router();

router.get('/options', getTicketOptions);
router.use(requireUser);
router.get('/', getAllTickets);
router.get('/:id', getTicket);
router.post('/', createTicket);
router.put('/:id', requireAdmin, editTicket);
router.patch('/:id/close', requireAdmin, finishTicket);

export default router;

// requireUser gjelder for alle saksruter under options. Endringer og lukking krever også admin.
