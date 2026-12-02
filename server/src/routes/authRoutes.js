import { Router } from 'express';
import { getIdentity, login, logout } from '../controllers/authController.js';
import { requireUser } from '../middleware/auth.js';

const router = Router();

router.post('/login', login);
router.get('/me', requireUser, getIdentity);
router.post('/logout', requireUser, logout);

export default router;
