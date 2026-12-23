using { apcinema as db } from '../db/schema';

@path: 'admin'
@requires: ['Manager', 'Cashier']
service AdminService {
  @odata.draft.enabled
  @restrict: [
    { grant: ['READ', 'UPDATE'], to: 'Cashier' },
    { grant: '*', to: 'Manager' }
  ]
  entity Products as projection on db.Products {
    *,
    virtual null as stockCriticality : Integer // calculated in admin-service.js
  };
}
