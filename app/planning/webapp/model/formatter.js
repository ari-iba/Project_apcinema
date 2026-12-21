sap.ui.define([], () => {
    "use strict";

    return {
        seats(iCapacity) {
            const oBundle = this.getOwnerComponent().getModel("i18n").getResourceBundle();
            return oBundle.getText("seats", [iCapacity]);
        }
    };
});
