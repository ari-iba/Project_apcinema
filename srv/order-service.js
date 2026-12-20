import cds from '@sap/cds';
import { hasStarted } from './screening-rules.js';

// Returns the free seats per screening: { <screening ID>: <number of free seats> }
async function readFreeSeats(screeningIDs) {
  const { Screenings, OrderItems } = cds.entities('apcinema');

  const screenings = await SELECT.from(Screenings)
    .columns('ID', 'hall.capacity as capacity')
    .where({ ID: { in: screeningIDs } });
  const tickets = await SELECT.from(OrderItems)
    .columns('order.screening_ID as screening_ID', 'quantity')
    .where({ 'order.screening_ID': { in: screeningIDs }, ticketType_code: { '!=': null } });

  const freeSeats = {};
  for (const screening of screenings) freeSeats[screening.ID] = screening.capacity;
  for (const ticket of tickets) freeSeats[ticket.screening_ID] -= ticket.quantity;
  return freeSeats;
}

// Adds up the quantity per product: { <product ID>: <quantity> }
function countProducts(items) {
  const quantities = {};
  for (const item of items.filter(item => item.product_ID)) {
    quantities[item.product_ID] = (quantities[item.product_ID] ?? 0) + item.quantity;
  }
  return quantities;
}

export class OrderService extends cds.ApplicationService {
  init() {
    const { Orders, OrderItems, Customers, Screenings, TicketTypes, Products } = this.entities;

    this.before('CREATE', Orders, async req => {
      const { items, screening_ID } = req.data;

      if (!items?.length) {
        return req.reject(400, 'An order needs at least one item', 'items');
      }

      // 1. Check every item
      for (const [index, item] of items.entries()) {
        if (!Number.isInteger(item.quantity) || item.quantity <= 0) {
          return req.reject(400, 'The quantity must be a whole number greater than 0', `items/${index}/quantity`);
        }
        if (!item.ticketType_code === !item.product_ID) {
          return req.reject(400, 'An item needs either a ticket type or a product', `items/${index}`);
        }
      }

      // 2. Check the screening, only needed for tickets
      const tickets = items.filter(item => item.ticketType_code);
      if (tickets.length === 0 && screening_ID) {
        return req.reject(400, 'A screening is only needed for tickets', 'screening_ID');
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
        const freeSeats = await readFreeSeats([screening_ID]);
        if (quantity > freeSeats[screening_ID]) {
          return req.reject(409, `Only ${freeSeats[screening_ID]} free seats left for this screening`, 'screening_ID');
        }
      }

      // 3. Check the stock of the snacks and drinks
      for (const [productID, quantity] of Object.entries(countProducts(items))) {
        const product = await SELECT.one.from(Products).where({ ID: productID });
        if (product && quantity > product.stock) {
          return req.reject(409, `Only ${product.stock} ${product.name} left in stock`, 'items');
        }
      }

      // 4. Never trust the client: the prices come from the database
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

    // Orders are final: only the action pay() changes the status
    this.before(['UPDATE', 'DELETE'], Orders, req => {
      return req.reject(409, 'An order cannot be changed or deleted');
    });
    this.before(['CREATE', 'UPDATE', 'DELETE'], OrderItems, req => {
      return req.reject(409, 'The items of an order cannot be changed');
    });

    this.before('DELETE', Customers, async req => {
      const customer = await SELECT.one.from(req.subject);
      if (!customer) return; // CAP answers with 404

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
