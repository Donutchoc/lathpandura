import { config } from '../config.js';
import * as service from './auth.service.js';

const COOKIE_NAME = 'ldms_rt';
const COOKIE_PATH = '/api/v1/auth';

// httpOnly: page scripts cannot read it. sameSite strict: other sites cannot send it.
const cookieOptions = () => ({
  httpOnly: true,
  secure: config.cookieSecure,
  sameSite: 'strict',
  path: COOKIE_PATH,
  maxAge: config.refreshTokenTtlDays * 24 * 60 * 60 * 1000,
});

function sendSession(res, { user, accessToken, refreshToken }) {
  res.cookie(COOKIE_NAME, refreshToken, cookieOptions());
  res.json({ user, accessToken });
}

const clearCookie = (res) => res.clearCookie(COOKIE_NAME, { ...cookieOptions(), maxAge: undefined });

export async function login(req, res) {
  sendSession(res, await service.login(req.valid.body));
}

export async function refresh(req, res) {
  try {
    sendSession(res, await service.refresh(req.cookies?.[COOKIE_NAME]));
  } catch (err) {
    clearCookie(res);
    throw err;
  }
}

export async function logout(req, res) {
  await service.logout(req.cookies?.[COOKIE_NAME]);
  clearCookie(res);
  res.status(204).end();
}

export async function getProfile(req, res) {
  res.json({ user: await service.getProfile(req.user.id) });
}

export async function updateProfile(req, res) {
  res.json({ user: await service.updateProfile(req.user.id, req.valid.body) });
}

export async function changePassword(req, res) {
  sendSession(res, await service.changePassword(req.user.id, req.valid.body));
}
