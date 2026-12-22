using { apcinema as db } from '../db/schema';

@path: 'orders'
@requires: ['Manager', 'Cashier']
service OrderService {
  @restrict: [
    { grant: ['READ', 'CREATE', 'pay'], to: 'Cashier' },
    { grant: '*', to: 'Manager' }
  ]
  entity Orders    as projection on db.Orders
    actions {
      action pay() returns Orders;
    };

  @restrict: [
    { grant: ['READ', 'CREATE'], to: 'Cashier' },
    { grant: '*', to: 'Manager' }
  ]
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
  @readonly entity Seats  as projection on db.Seats;
  @readonly entity OrderSeats as projection on db.OrderSeats;
}
