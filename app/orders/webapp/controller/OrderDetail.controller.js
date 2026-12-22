sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/m/MessageBox",
    "sap/m/MessageToast",
    "../model/formatter"
], (Controller, MessageBox, MessageToast, formatter) => {
    "use strict";

    return Controller.extend("apcinema.orders.controller.OrderDetail", {
        formatter: formatter,

        onInit() {
            const oRouter = this.getOwnerComponent().getRouter();
            oRouter.getRoute("orderDetail").attachPatternMatched(this._onOrderMatched, this);
        },

        _onOrderMatched(oEvent) {
            const sOrderId = oEvent.getParameter("arguments").orderId;
            this.getView().bindElement({
                path: `/Orders(${sOrderId})`,
                parameters: {
                    $expand: {
                        seats: {
                            $expand: { seat: { $select: ["row", "number"] } },
                            $orderby: "seat/row,seat/number"
                        }
                    }
                }
            });
        },

        async onPay() {
            const oView = this.getView();
            const oBundle = this.getOwnerComponent().getModel("i18n").getResourceBundle();
            const oAction = oView.getModel().bindContext("OrderService.pay(...)", oView.getBindingContext());

            oView.setBusy(true);
            try {
                await oAction.invoke();
                MessageToast.show(oBundle.getText("orderPaid"));
                oView.getModel().refresh();
            } catch (oError) {
                MessageBox.error(oError.message);
            } finally {
                oView.setBusy(false);
            }
        }
    });
});
