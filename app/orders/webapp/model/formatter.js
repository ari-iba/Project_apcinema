sap.ui.define([], () => {
    "use strict";

    return {
       
        statusState(iCriticality) {
            switch (iCriticality) {
                case 1: return "Error";
                case 2: return "Warning";
                case 3: return "Success";
                case 5: return "Information";
                default: return "None";
            }
        },

        seatList(aSeats) {
            return (aSeats ?? []).map(oOrderSeat => oOrderSeat.seat.row + oOrderSeat.seat.number).join(", ");
        }
    };
});
