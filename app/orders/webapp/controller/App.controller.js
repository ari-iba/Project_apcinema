sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/json/JSONModel",
    "sap/f/library"
], (Controller, JSONModel, fioriLibrary) => {
    "use strict";

    const { LayoutType } = fioriLibrary;

    return Controller.extend("apcinema.orders.controller.App", {
        onInit() {
            this.getView().setModel(new JSONModel({ layout: LayoutType.OneColumn }), "appView");

            const oRouter = this.getOwnerComponent().getRouter();
            oRouter.attachBeforeRouteMatched(this._onBeforeRouteMatched, this);

            const oRouteInfo = oRouter.getRouteInfoByHash(oRouter.getHashChanger().getHash());
            this._setLayout(oRouteInfo?.name);
        },

        _onBeforeRouteMatched(oEvent) {
            this._setLayout(oEvent.getParameter("name"));
        },

        _setLayout(sRouteName) {
            const sLayout = sRouteName === "orderDetail"
                ? LayoutType.TwoColumnsMidExpanded
                : LayoutType.OneColumn;
            this.getView().getModel("appView").setProperty("/layout", sLayout);
        }
    });
});
