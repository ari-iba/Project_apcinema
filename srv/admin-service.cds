using { apcinema as db } from '../db/schema';

@path: 'admin'
@requires: 'Manager'
service AdminService {
  @odata.draft.enabled
  entity Products as projection on db.Products {
    *,
    virtual null as stockCriticality : Integer // calculated in admin-service.js
  };
}
