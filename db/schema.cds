namespace apcinema;

using {
  cuid,
  managed,
  Country,
  Currency,
  sap.common.CodeList
} from '@sap/cds/common';
using from '@sap/cds-common-content';

entity Genres : CodeList {
  key code : String(20);
}

entity Languages : CodeList {
  key code : String(2);
}

entity AgeRatings : CodeList {
  key code : String(10);
}

entity TicketTypes : CodeList {
  key code     : String(20);
      price    : Decimal(9, 2) @mandatory;
      currency : Currency;
}

entity OrderStatus : CodeList {
  key code        : String(10);
      criticality : Integer;
}


entity Halls : cuid {
  name       : String(50) @mandatory;
  capacity   : Integer    @mandatory;
  screenings : Association to many Screenings
                 on screenings.hall = $self;
  seats      : Association to many Seats
                 on seats.hall = $self;
}

entity Seats : cuid {
  hall   : Association to Halls @mandatory  @assert.target;
  row    : String(1)            @mandatory;
  number : Integer              @mandatory;
}

entity Movies : cuid, managed {
  title      : String(150)               @mandatory;
  synopsis   : String(2000);
  duration   : Integer                   @mandatory  @assert.range: [1, 600];
  genre      : Association to Genres     @mandatory  @assert.target;
  language   : Association to Languages  @mandatory  @assert.target;
  country    : Country                   @mandatory  @assert.target;
  ageRating  : Association to AgeRatings @mandatory  @assert.target;
  screenings : Composition of many Screenings
                 on screenings.movie = $self;
  reviews    : Composition of many Reviews
                 on reviews.movie = $self;
}

entity Screenings : cuid, managed {
  startTime : DateTime              @mandatory;
  endTime   : DateTime              @readonly; // calculated: startTime + movie duration
  movie     : Association to Movies @mandatory;
  hall      : Association to Halls  @mandatory  @assert.target;
}

entity Reviews : cuid, managed {
  rating       : Integer               @mandatory  @assert.range: [1, 5];
  comment      : String(1000);
  reviewerName : String(100)           @mandatory;
  movie        : Association to Movies @mandatory;
}

entity Customers : cuid, managed {
  firstName : String(50)  @mandatory;
  lastName  : String(50)  @mandatory;
  email     : String(100) @mandatory;
  orders    : Association to many Orders
                on orders.customer = $self;
}

entity Products : cuid, managed {
  name     : String(100)   @mandatory;
  price    : Decimal(9, 2) @mandatory  @assert.range: [(0), _];
  stock    : Integer       @mandatory  @assert.range: [0, 9999];
  currency : Currency default 'EUR';
}

entity Orders : cuid, managed {
  orderDate   : DateTime                  @cds.on.insert: $now;
  totalAmount : Decimal(9, 2)             @readonly; 
  currency    : Currency                  @readonly; // always EUR, set by the server
  customer    : Association to Customers  @mandatory  @assert.target;
  screening   : Association to Screenings @assert.target;
  status      : Association to OrderStatus default 'DRAFT' @readonly;
  items       : Composition of many OrderItems
                  on items.order = $self;
  seats       : Composition of many OrderSeats
                  on seats.order = $self;
}

entity OrderItems : cuid {
  quantity   : Integer                    @mandatory;
  unitPrice  : Decimal(9, 2)              @readonly; 
  subtotal   : Decimal(9, 2)              @readonly;
  order      : Association to Orders      @mandatory;
  ticketType : Association to TicketTypes @assert.target;
  product    : Association to Products    @assert.target;
}

entity OrderSeats : cuid {
  order : Association to Orders @mandatory;
  seat  : Association to Seats  @mandatory  @assert.target;
}
