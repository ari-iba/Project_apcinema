import cds from '@sap/cds';
import { hasStarted, countSoldTickets } from './screening-rules.js';

async function readFreeSeats(screeningIDs) {
  const { Screenings } = cds.entities('apcinema');

  const screenings = await SELECT.from(Screenings)
    .columns('ID', 'hall.capacity as capacity')
    .where({ ID: { in: screeningIDs } });
  const soldTickets = await countSoldTickets(screeningIDs);

  const freeSeats = {};
  for (const screening of screenings) freeSeats[screening.ID] = screening.capacity - soldTickets[screening.ID];
  return freeSeats;
}

function countProducts(items) {
  const quantities = {};
  for (const item of items.filter(item => item.product_ID)) {
    quantities[item.product_ID] = (quantities[item.product_ID] ?? 0) + item.quantity;
  }
  return quantities;
}

export class OrderService extends cds.ApplicationService {
  init() {
    const { Orders, OrderItems, OrderSeats, Seats, Customers, Screenings, TicketTypes, Products } = this.entities;

    this.before('CREATE', Orders, async req => {
      const { items, screening_ID } = req.data;
      const seats = req.data.seats ?? [];

      if (!items?.length) {
        return req.reject(400, 'An order needs at least one item', 'items');
      }

      for (const [index, item] of items.entries()) {
        if (!Number.isInteger(item.quantity) || item.quantity <= 0) {
          return req.reject(400, 'The quantity must be a whole number greater than 0', `items/${index}/quantity`);
        }
        if (!item.ticketType_code === !item.product_ID) {
          return req.reject(400, 'An item needs either a ticket type or a product', `items/${index}`);
        }
      }

      const tickets = items.filter(item => item.ticketType_code);
      if (tickets.length === 0 && screening_ID) {
        return req.reject(400, 'A screening is only needed for tickets', 'screening_ID');
      }
      if (tickets.length === 0 && seats.length > 0) {
        return req.reject(400, 'Seats are only needed for tickets', 'seats');
      }
      if (tickets.length > 0) {
        if (!screening_ID) {
          return req.reject(400, 'Choose a screening for the tickets', 'screening_ID');
        }
        const screening = await SELECT.one.from(Screenings).where({ ID: screening_ID });
        if (!screening) {
          return req.reject(400, 'The screening does not exist', 'screening_ID');
        }
        if (hasStarted(screening)) {
          return req.reject(400, 'Tickets cannot be sold for a screening that has already started', 'screening_ID');
        }

        const quantity = tickets.reduce((sum, item) => sum + item.quantity, 0);
        if (seats.length !== quantity) {
          return req.reject(400, `Choose ${quantity} seats for ${quantity} tickets`, 'seats');
        }
        const seatIDs = seats.map(seat => seat.seat_ID);
        if (new Set(seatIDs).size !== seatIDs.length) {
          return req.reject(400, 'The same seat cannot be chosen twice', 'seats');
        }
        const hallSeats = await SELECT.from(Seats).where({ ID: { in: seatIDs }, hall_ID: screening.hall_ID });
        if (hallSeats.length !== seatIDs.length) {
          return req.reject(400, 'Every seat must exist in the hall of the screening', 'seats');
        }

        const freeSeats = await readFreeSeats([screening_ID]);
        if (quantity > freeSeats[screening_ID]) {
          return req.reject(409, `Only ${freeSeats[screening_ID]} free seats left for this screening`, 'screening_ID');
        }

        const taken = await SELECT.one.from(OrderSeats)
          .columns('seat.row as row', 'seat.number as number')
          .where({ seat_ID: { in: seatIDs }, 'order.screening_ID': screening_ID });
        if (taken) {
          return req.reject(409, `Seat ${taken.row}${taken.number} is already taken`, 'seats');
        }
      }

      for (const [productID, quantity] of Object.entries(countProducts(items))) {
        const product = await SELECT.one.from(Products).where({ ID: productID });
        if (product && quantity > product.stock) {
          return req.reject(409, `Only ${product.stock} ${product.name} left in stock`, 'items');
        }
      }

      let total = 0;
      for (const [index, item] of items.entries()) {
        const source = item.ticketType_code
          ? await SELECT.one.from(TicketTypes).where({ code: item.ticketType_code })
          : await SELECT.one.from(Products).where({ ID: item.product_ID });
        if (!source) {
          return req.reject(400, 'The ticket type or product does not exist', `items/${index}`);
        }
        item.unitPrice = source.price;
        item.subtotal = (source.price * item.quantity).toFixed(2);
        total += Number(item.subtotal);
      }
      req.data.totalAmount = total.toFixed(2);
      req.data.currency_code = 'EUR';
    });

    this.after('CREATE', Orders, async (_, req) => {
      for (const [productID, quantity] of Object.entries(countProducts(req.data.items))) {
        await UPDATE(Products, productID).with({ stock: { '-=': quantity } });
      }
    });

    this.before(['UPDATE', 'DELETE'], Orders, req => {
      return req.reject(409, 'An order cannot be changed or deleted');
    });
    this.before(['CREATE', 'UPDATE', 'DELETE'], OrderItems, req => {
      return req.reject(409, 'The items of an order cannot be changed');
    });

    this.before('DELETE', Customers, async req => {
      const customer = await SELECT.one.from(req.subject);
      if (!customer) return; 
      const order = await SELECT.one.from(Orders).where({ customer_ID: customer.ID });
      if (order) return req.reject(409, 'A customer with orders cannot be deleted');
    });

    this.on('pay', Orders, async req => {
      const order = await SELECT.one.from(req.subject);
      if (!order) return req.reject(404, 'The order does not exist');
      if (order.status_code === 'PAID') {
        return req.reject(409, 'This order has already been paid');
      }

      await UPDATE(Orders).set({ status_code: 'PAID' }).where({ ID: order.ID });
      return SELECT.one.from(req.subject);
    });

    this.after('READ', Screenings, async screenings => {
      // A request for $count returns no IDs
      const screeningIDs = screenings.map(screening => screening.ID).filter(ID => ID);
      if (screeningIDs.length === 0) return;

      const freeSeats = await readFreeSeats(screeningIDs);
      for (const screening of screenings) {
        screening.freeSeats = freeSeats[screening.ID];
      }
    });

    return super.init();
  }
}
