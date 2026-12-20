sap.ui.define([], () => {
    "use strict";

    return {
        duration(iMinutes) {
            if (!iMinutes) {
                return "";
            }
            const oBundle = this.getOwnerComponent().getModel("i18n").getResourceBundle();
            return oBundle.getText("durationText", [Math.floor(iMinutes / 60), iMinutes % 60]);
        },

        rating(sAverage, iReviewCount) {
            const oBundle = this.getOwnerComponent().getModel("i18n").getResourceBundle();
            if (!iReviewCount) {
                return oBundle.getText("noRating");
            }
            return oBundle.getText("ratingText", [Number(sAverage).toFixed(2), iReviewCount]);
        }
    };
});
