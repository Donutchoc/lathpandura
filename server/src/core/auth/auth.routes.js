import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate.js';
import { loginLimiter } from '../../middleware/rateLimit.js';
import { validate } from '../../middleware/validate.js';
import * as controller from './auth.controller.js';
import { changePasswordBody, loginBody, updateProfileBody } from './auth.schema.js';

/** /api/v1/auth */
export const authRouter = Router();
authRouter.post('/login', loginLimiter, validate({ body: loginBody }), controller.login);
authRouter.post('/refresh', controller.refresh);
authRouter.post('/logout', controller.logout);

/** /api/v1/me - the signed-in user's own profile (FR-01) */
export const profileRouter = Router();
profileRouter.use(authenticate);
profileRouter.get('/', controller.getProfile);
profileRouter.patch('/', validate({ body: updateProfileBody }), controller.updateProfile);
profileRouter.post('/change-password', loginLimiter, validate({ body: changePasswordBody }), controller.changePassword);
