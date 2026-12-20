using { apcinema as db } from '../db/schema';
using from '../db/leaderboard';

@path: 'movies'
service MovieService {
  entity Movies     as projection on db.Movies {
    *,
    rating : Association to one MovieRatings on rating.movie_ID = ID
  };
  entity Screenings as projection on db.Screenings;

  @cds.redirection.target
  entity Reviews as projection on db.Reviews;

  @readonly entity Halls      as projection on db.Halls;
  @readonly entity Genres     as projection on db.Genres;
  @readonly entity Languages  as projection on db.Languages;
  @readonly entity AgeRatings as projection on db.AgeRatings;

  @readonly entity MovieRatings as projection on db.MovieRatings;
}
