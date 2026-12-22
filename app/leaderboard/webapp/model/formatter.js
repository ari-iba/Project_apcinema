sap.ui.define([], () => {
    "use strict";

    return {
        rating(sAverage, iReviewCount) {
            if (!iReviewCount) {
                return this.getOwnerComponent().getModel("i18n").getResourceBundle().getText("noReviews");
            }
            return sAverage;
        },

        occupancy(sValue) {
            return this.getOwnerComponent().getModel("i18n").getResourceBundle().getText("occupancyText", [sValue]);
        },

        occupancyState(fValue) {
            if (fValue >= 50) {
                return "Success";
            }
            if (fValue >= 20) {
                return "Warning";
            }
            return "None";
        }
    };
});
