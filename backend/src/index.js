import 'dotenv/config';
import cors from 'cors';
import express from 'express';
import cookieParser from 'cookie-parser';
import authRoutes from './routes/auth.routes.js';
import adminRoutes from './routes/admin.routes.js';
import tournamentRoutes from './routes/tournament.routes.js';
import teamRosterRoutes from './routes/team.roster.routes.js';
import marketRoutes from './routes/market.routes.js';

const app = express();
const port = process.env.PORT || 5001;

app.use(
	cors({
		origin: process.env.FRONTEND_URL || 'http://localhost:5173',
		credentials: true,
	})
);

app.use(express.json());
app.use(cookieParser());

app.get('/', (req, res) => {
	res.send('hello world');
})

app.use('/api/auth', authRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/tournaments', marketRoutes);
app.use('/api/tournaments', tournamentRoutes);
app.use('/api/tournaments', teamRosterRoutes);
app.use('/api/matches', matchRoutes);
app.use('/api/groups', groupRoutes);



app.listen(port, () => {
	console.log(`app listening on port ${port}`);
});