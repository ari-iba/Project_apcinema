using { apcinema as db } from '../db/schema';

@path: 'planning'
service PlanningService {
  entity Screenings as projection on db.Screenings;

  @readonly entity Movies as projection on db.Movies { ID, title, duration };
  @readonly entity Halls  as projection on db.Halls;
}
