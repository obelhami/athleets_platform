import 'dotenv/config';
import cors from 'cors';
import express from 'express';
import cookieParser from 'cookie-parser';
import authRoutes, { getAllowedOrigin, verifySameOrigin } from './routes/auth.routes.js';
import adminRoutes from './routes/admin.routes.js';
import groupRoutes from './routes/group.routes.js';
import marketRoutes from './routes/market.routes.js';
import matchRoutes from './routes/match.routes.js';
import notificationRoutes from './routes/notification.routes.js';
import tournamentRoutes from './routes/tournament.routes.js';
import userRoutes from './routes/user.routes.js';
import { startMarketScheduler } from './services/marketSessionService.js';

const app = express();
const port = process.env.PORT || 5001;

app.disable('x-powered-by');
app.set('trust proxy', 1);

// Global security headers for all API responses
app.use((req, res, next) => {
	res.setHeader('X-Content-Type-Options', 'nosniff');
	res.setHeader('X-Frame-Options', 'DENY');
	res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
	res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
	res.setHeader('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'");

	const forwardedProto = req.headers['x-forwarded-proto'];
	const isHttps =
		req.secure ||
		(typeof forwardedProto === 'string' &&
			forwardedProto.split(',')[0].trim().toLowerCase() === 'https');
	if (isHttps) {
		res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
	}

	return next();
});

app.use(
	cors({
		origin: getAllowedOrigin(),
		credentials: true,
	})
);

app.use(express.json({ limit: '100kb' }));
app.use(cookieParser());

const STATE_CHANGING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);
const PUBLIC_UNAUTH_PATHS = new Set([
	'/api/auth/login',
	'/api/auth/signup',
	'/api/auth/set-password',
	'/api/auth/forgot-password',
	'/api/auth/reset-password',
]);

// Global CSRF Same-Origin enforcement for all cookie-authenticated state-changing API requests
app.use('/api', (req, res, next) => {
	if (!STATE_CHANGING_METHODS.has(req.method)) {
		return next();
	}

	const fullPath = `${req.baseUrl}${req.path}`;
	if (PUBLIC_UNAUTH_PATHS.has(fullPath)) {
		return next();
	}

	// Bearer-authenticated API requests are not vulnerable to browser cookie CSRF
	const hasBearerHeader =
		typeof req.headers.authorization === 'string' &&
		req.headers.authorization.startsWith('Bearer ');
	if (hasBearerHeader) {
		return next();
	}

	// Enforce strict Origin/Referer validation whenever auth cookies are attached
	if (req.cookies?.access_token || req.cookies?.refresh_token) {
		return verifySameOrigin(req, res, next);
	}

	return next();
});

app.get('/', (req, res) => {
	res.json({ status: 'ok', service: 'athleets-api' });
});

app.use('/api/auth', authRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/groups', groupRoutes);
app.use('/api/market', marketRoutes);
app.use('/api/matches', matchRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/tournaments', tournamentRoutes);
app.use('/api/users', userRoutes);

// Global JSON error handler — prevents HTML/stack-trace disclosure on malformed JSON or runtime errors
app.use((err, req, res, next) => {
	if (res.headersSent) {
		return next(err);
	}

	if (err?.type === 'entity.parse.failed' || (err instanceof SyntaxError && err.status === 400)) {
		return res.status(400).json({
			message: 'Invalid JSON request body.',
		});
	}

	if (err?.type === 'entity.too.large' || err?.status === 413) {
		return res.status(413).json({
			message: 'Request payload is too large.',
		});
	}

	console.error('Unhandled server error:', err?.message || err);
	return res.status(500).json({
		message: 'Internal server error.',
	});
});

app.listen(port, () => {
	console.log(`app listening on port ${port}`);
	startMarketScheduler();
});
