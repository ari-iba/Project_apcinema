using { apcinema as db } from '../db/leaderboard';

@path: 'leaderboard'
service LeaderboardService {
  @readonly entity Leaderboard as projection on db.Leaderboard;
}
