using { apcinema as db } from '../db/leaderboard';

@path: 'leaderboard'
@requires: ['Manager', 'Cashier']
service LeaderboardService {
  @readonly entity Leaderboard as projection on db.Leaderboard;
}
