using { apcinema as db } from '../db/schema';

@path: 'orders'
service OrderService {
  entity Orders    as projection on db.Orders
    actions {
      action pay() returns Orders;
    };
  entity Customers as projection on db.Customers;

  @readonly entity Products    as projection on db.Products;
  @readonly entity TicketTypes as projection on db.TicketTypes;
  @readonly entity OrderStatus as projection on db.OrderStatus;
  @readonly entity Screenings  as projection on db.Screenings {
    *,
    virtual null as freeSeats : Integer // calculated in order-service.js
  };

  @readonly entity Movies as projection on db.Movies { ID, title, duration };
  @readonly entity Halls  as projection on db.Halls;
}
