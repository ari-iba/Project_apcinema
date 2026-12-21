sap.ui.define([], () => {
    "use strict";

    return {
        isFuture(sStartTime) {
            return !!sStartTime && new Date(sStartTime) > new Date();
        },

        seats(iCapacity) {
            const oBundle = this.getOwnerComponent().getModel("i18n").getResourceBundle();
            return oBundle.getText("seats", [iCapacity]);
        }
    };
});
