sap.ui.define([
    "sap/ui/core/date/UI5Date",
    "sap/ui/core/format/DateFormat"
], (UI5Date, DateFormat) => {
    "use strict";

    return {
        isFuture(sStartTime) {
            return !!sStartTime && new Date(sStartTime) > new Date();
        },

        screeningText(sStartTime, sHall) {
            if (!sStartTime) {
                return "";
            }
            const oBundle = this.getOwnerComponent().getModel("i18n").getResourceBundle();
            const oStart = UI5Date.getInstance(sStartTime);
            const sText = `${DateFormat.getDateTimeInstance({ pattern: "dd/MM/yyyy HH:mm" }).format(oStart)} - ${sHall}`;
            return oStart < new Date() ? oBundle.getText("pastScreening", [sText]) : sText;
        },

        screeningCount(iCount) {
            const oBundle = this.getOwnerComponent().getModel("i18n").getResourceBundle();
            return iCount === 1 ? oBundle.getText("oneScreening") : oBundle.getText("screeningCount", [iCount]);
        },

        seats(iCapacity) {
            const oBundle = this.getOwnerComponent().getModel("i18n").getResourceBundle();
            return oBundle.getText("seats", [iCapacity]);
        }
    };
});
