import cds from '@sap/cds';



const BREAK_MINUTES = 25;
const MINUTE = 60 * 1000; 

export function hasStarted(screening) {
  return new Date(screening.startTime) <= new Date();
}

export async function hasOrders(screeningIDs) {
  if (screeningIDs.length === 0) return false;

  const { Orders } = cds.entities('apcinema');
  const order = await SELECT.one.from(Orders).where({ screening_ID: { in: screeningIDs } });
  return !!order;
}

function calculateEndTime(startTime, duration) {
  const end = new Date(new Date(startTime).getTime() + duration * MINUTE);
  return end.toISOString().slice(0, 19) + 'Z'; 
}

function isTooClose(a, b) {
  const pause = BREAK_MINUTES * MINUTE;
  const startA = new Date(a.startTime).getTime();
  const endA = new Date(a.endTime).getTime();
  const startB = new Date(b.startTime).getTime();
  const endB = new Date(b.endTime).getTime();
  return startA < endB + pause && startB < endA + pause;
}

export async function planScreening(req, screening, duration, otherScreenings = []) {
  const { Screenings } = cds.entities('apcinema');

  if (hasStarted(screening)) {
    return req.reject(400, 'A screening cannot be planned in the past', 'startTime');
  }

  screening.endTime = calculateEndTime(screening.startTime, duration);

  const savedInHall = await SELECT.from(Screenings)
    .where({ hall_ID: screening.hall_ID, ID: { '!=': screening.ID } });
  const newInHall = otherScreenings.filter(other => other.hall_ID === screening.hall_ID);

  if ([...savedInHall, ...newInHall].some(other => isTooClose(screening, other))) {
    return req.reject(409, `There must be at least ${BREAK_MINUTES} minutes between two screenings in the same hall`, 'startTime');
  }
}

export async function countSoldTickets(screeningIDs) {
  const { OrderItems } = cds.entities('apcinema');
  const tickets = await SELECT.from(OrderItems)
    .columns('order.screening_ID as screening_ID', 'quantity')
    .where({ 'order.screening_ID': { in: screeningIDs }, ticketType_code: { '!=': null } });

  const soldTickets = {};
  for (const screeningID of screeningIDs) soldTickets[screeningID] = 0;
  for (const ticket of tickets) soldTickets[ticket.screening_ID] += ticket.quantity;
  return soldTickets;
}

async function hasTickets(screeningID) {
  const { OrderItems } = cds.entities('apcinema');
  const ticket = await SELECT.one.from(OrderItems)
    .where({ 'order.screening_ID': screeningID, ticketType_code: { '!=': null } });
  return !!ticket;
}

async function readMovie(req, movieID) {
  const { Movies } = cds.entities('apcinema');
  const movie = await SELECT.one.from(Movies).where({ ID: movieID });
  if (!movie) return req.reject(400, 'The movie does not exist', 'movie_ID');
  return movie;
}

export async function beforeCreateScreening(req) {
  const movie = await readMovie(req, req.data.movie_ID);
  await planScreening(req, req.data, movie.duration);
}

export async function beforeUpdateScreening(req) {
  const saved = await SELECT.one.from(req.subject);
  if (!saved) return;

  if (hasStarted(saved)) {
    return req.reject(409, 'A screening that has already started cannot be changed');
  }

  const screening = { ...saved, ...req.data };

  if (screening.hall_ID !== saved.hall_ID && await hasTickets(saved.ID)) {
    return req.reject(409, 'The hall cannot be changed because tickets have already been sold for this screening', 'hall_ID');
  }
  if (screening.movie_ID !== saved.movie_ID && await hasTickets(saved.ID)) {
    return req.reject(409, 'The movie cannot be changed because tickets have already been sold for this screening', 'movie_ID');
  }

  const movie = await readMovie(req, screening.movie_ID);
  await planScreening(req, screening, movie.duration);
  req.data.endTime = screening.endTime;
}

export async function beforeDeleteScreening(req) {
  const saved = await SELECT.one.from(req.subject);
  if (!saved) return;

  if (hasStarted(saved)) {
    return req.reject(409, 'A screening that has already started cannot be deleted');
  }
  if (await hasOrders([saved.ID])) {
    return req.reject(409, 'A screening with orders cannot be deleted');
  }
}
