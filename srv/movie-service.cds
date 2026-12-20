using { apcinema as db } from '../db/schema';

@path: 'movies'
service MovieService {
  entity Movies     as projection on db.Movies;
  entity Screenings as projection on db.Screenings;
  entity Reviews    as projection on db.Reviews;

  @readonly entity Halls      as projection on db.Halls;
  @readonly entity Genres     as projection on db.Genres;
  @readonly entity Languages  as projection on db.Languages;
  @readonly entity AgeRatings as projection on db.AgeRatings;
}
