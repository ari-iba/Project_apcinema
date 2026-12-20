namespace apcinema;

using { apcinema } from './schema';


entity MovieRatings as
  select from apcinema.Reviews {
    key movie.ID as movie_ID,
        cast(round(avg(rating), 2) as Decimal(3, 2)) as avgRating,
        count(*) as reviewCount : Integer
  }
  group by movie.ID;

entity MovieSeats as
  select from apcinema.Screenings {
    key movie.ID           as movie_ID,
        sum(hall.capacity) as seats : Integer
  }
  group by movie.ID;

entity MovieTickets as
  select from apcinema.OrderItems {
    key order.screening.movie.ID as movie_ID,
        sum(quantity)            as tickets : Integer
  }
  where ticketType.code is not null
  group by order.screening.movie.ID;

entity Leaderboard as
  select from apcinema.Movies as movie
  left join MovieRatings as ratings on ratings.movie_ID = movie.ID
  left join MovieSeats   as seats   on seats.movie_ID   = movie.ID
  left join MovieTickets as tickets on tickets.movie_ID = movie.ID
  {
    key movie.ID,
        movie.title,
        ratings.avgRating,
        coalesce(ratings.reviewCount, 0) as reviewCount : Integer,
        cast(
          coalesce(round(tickets.tickets * 100.0 / seats.seats, 2), 0) as Decimal(5, 2)
        ) as occupancy,
        rank() over (
          order by ratings.avgRating desc nulls last, ratings.reviewCount desc
        ) as rank : Integer
  };
