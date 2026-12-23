import cds from '@sap/cds';

// Criticality of the stock: 1 = red (empty), 2 = orange (low), 3 = green
const OUT_OF_STOCK = 0;
const LOW_STOCK = 10;

function stockCriticality(stock) {
  if (stock <= OUT_OF_STOCK) return 1;
  if (stock <= LOW_STOCK) return 2;
  return 3;
}

export class AdminService extends cds.ApplicationService {
  init() {
    const { Products } = this.entities;

    this.after('READ', [Products, Products.drafts], products => {
      for (const product of products) {
        if (product.stock != null) product.stockCriticality = stockCriticality(product.stock);
      }
    });

    this.before('PATCH', Products.drafts, req => {
      if (req.user.is('Manager')) return;
      if ('name' in req.data || 'price' in req.data) {
        return req.reject(403, 'A cashier can only change the stock');
      }
    });

    return super.init();
  }
}
