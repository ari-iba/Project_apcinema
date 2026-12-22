import cds from '@sap/cds';
import {
  beforeCreateScreening, beforeUpdateScreening, beforeDeleteScreening,
  hasOrders, hasStarted, planScreening
} from './screening-rules.js';

export class MovieService extends cds.ApplicationService {
  init() {
    const { Movies, Screenings } = this.entities;

    this.before('CREATE', Screenings, beforeCreateScreening);
    this.before('UPDATE', Screenings, beforeUpdateScreening);
    this.before('DELETE', Screenings, beforeDeleteScreening);

    this.before('CREATE', Movies, async req => {
      const { duration, screenings } = req.data;
      if (!screenings?.length) {
        return req.reject(400, 'A new movie needs at least one screening', 'screenings');
      }

      const checked = [];
      for (const screening of screenings) {
        await planScreening(req, screening, duration, checked);
        checked.push(screening);
      }
    });

    this.before('UPDATE', Movies, async req => {
      if (req.data.screenings) {
        return req.reject(400, 'Change screenings via Screenings, not via Movies', 'screenings');
      }

      const movie = await SELECT.one.from(req.subject);
      if (!movie) return; 

      const { duration } = req.data;
      if (duration !== undefined && duration !== movie.duration) {
        const planned = await SELECT.from(Screenings).where({ movie_ID: movie.ID });
        if (planned.some(screening => !hasStarted(screening))) {
          return req.reject(409, 'The duration cannot be changed while there are future screenings', 'duration');
        }
      }
    });


    this.before('DELETE', Movies, async req => {
      const movie = await SELECT.one.from(req.subject);
      if (!movie) return;

      const screenings = await SELECT.from(Screenings).where({ movie_ID: movie.ID });
      if (screenings.some(hasStarted)) {
        return req.reject(409, 'A movie with past screenings cannot be deleted');
      }
      if (await hasOrders(screenings.map(screening => screening.ID))) {
        return req.reject(409, 'A movie with orders for its screenings cannot be deleted');
      }
    });

    this.on('userInfo', req => ({ isManager: req.user.is('Manager') }));

    return super.init();
  }
}
