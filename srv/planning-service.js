import cds from '@sap/cds';
import { beforeCreateScreening, beforeUpdateScreening, beforeDeleteScreening } from './screening-rules.js';

export class PlanningService extends cds.ApplicationService {
  init() {
    const { Screenings } = this.entities;

    this.before('CREATE', Screenings, beforeCreateScreening);
    this.before('UPDATE', Screenings, beforeUpdateScreening);
    this.before('DELETE', Screenings, beforeDeleteScreening);

    return super.init();
  }
}
