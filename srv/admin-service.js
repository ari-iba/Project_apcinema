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
    const { Products, UserInfo } = this.entities;

    this.after('READ', [Products, Products.drafts], (products, req) => {
      const isManager = req.user.is('Manager');
      for (const product of products) {
        if (product.stock != null) product.stockCriticality = stockCriticality(product.stock);
        product.fieldControl = isManager ? 7 : 1;
      }
    });

    this.on('READ', UserInfo, req => req.reply({ ID: req.user.id, isManager: req.user.is('Manager') }));

    this.before('PATCH', Products.drafts, req => {
      if (req.user.is('Manager')) return;
      if ('name' in req.data || 'price' in req.data) {
        return req.reject(403, 'A cashier can only change the stock');
      }
    });

    this.before('UPDATE', Products, async req => {
      if (req.user.is('Manager')) return;
      const current = await SELECT.one.from(Products, req.data.ID).columns('name', 'price');
      const nameChanged = 'name' in req.data && req.data.name !== current.name;
      const priceChanged = 'price' in req.data && Number(req.data.price) !== Number(current.price);
      if (nameChanged || priceChanged) {
        return req.reject(403, 'A cashier can only change the stock');
      }
    });

    return super.init();
  }
}
