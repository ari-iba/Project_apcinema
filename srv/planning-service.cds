using { apcinema as db } from '../db/schema';

@path: 'planning'
@requires: ['Manager', 'Cashier']
service PlanningService {
  @restrict: [
    { grant: ['READ', 'UPDATE', 'DELETE'], to: 'Cashier' },
    { grant: '*', to: 'Manager' }
  ]
  entity Screenings as projection on db.Screenings {
    *,
    virtual null as soldTickets : Integer // calculated in planning-service.js
  };

  @readonly entity Movies as projection on db.Movies { ID, title, duration };
  @readonly entity Halls  as projection on db.Halls;
}
