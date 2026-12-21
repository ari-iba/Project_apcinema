import cds from '@sap/cds';
import { beforeCreateScreening, beforeUpdateScreening, beforeDeleteScreening, countSoldTickets } from './screening-rules.js';

export class PlanningService extends cds.ApplicationService {
  init() {
    const { Screenings } = this.entities;

    this.before('CREATE', Screenings, beforeCreateScreening);
    this.before('UPDATE', Screenings, beforeUpdateScreening);
    this.before('DELETE', Screenings, beforeDeleteScreening);

    this.after('READ', Screenings, async screenings => {
      const screeningIDs = screenings.map(screening => screening.ID).filter(ID => ID);
      if (screeningIDs.length === 0) return;

      const soldTickets = await countSoldTickets(screeningIDs);
      for (const screening of screenings) {
        screening.soldTickets = soldTickets[screening.ID];
      }
    });

    return super.init();
  }
}
