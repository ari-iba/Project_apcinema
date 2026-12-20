sap.ui.define([], () => {
    "use strict";

    // "this" is the controller of the view, because the views use ".formatter"
    return {
        // 118 -> "1 h 58 min"
        duration(iMinutes) {
            if (!iMinutes) {
                return "";
            }
            const oBundle = this.getOwnerComponent().getModel("i18n").getResourceBundle();
            return oBundle.getText("durationText", [Math.floor(iMinutes / 60), iMinutes % 60]);
        },

        // "4.67" and 3 -> "4.67 (3)"
        rating(sAverage, iReviewCount) {
            const oBundle = this.getOwnerComponent().getModel("i18n").getResourceBundle();
            if (!iReviewCount) {
                return oBundle.getText("noRating");
            }
            return oBundle.getText("ratingText", [Number(sAverage).toFixed(2), iReviewCount]);
        }
    };
});
