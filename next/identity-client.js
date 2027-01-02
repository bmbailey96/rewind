import { getUser, login, logout, getSettings, handleAuthCallback, acceptInvite, updateUser, requestPasswordRecovery, oauthLogin } from '@netlify/identity';
window.RewindIdentity = { getUser, login, logout, getSettings, handleAuthCallback, acceptInvite, updateUser, requestPasswordRecovery, oauthLogin };
