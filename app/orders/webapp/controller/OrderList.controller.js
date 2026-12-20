sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator",
    "sap/ui/model/Sorter",
    "sap/ui/model/json/JSONModel",
    "../model/formatter"
], (Controller, Filter, FilterOperator, Sorter, JSONModel, formatter) => {
    "use strict";

    return Controller.extend("apcinema.orders.controller.OrderList", {
        formatter: formatter,

        onInit() {
            this._bDescending = true;

            this.getView().setModel(new JSONModel({ statuses: [] }), "filters");
            this._loadStatuses();
        },

        async _loadStatuses() {
            const oComponent = this.getOwnerComponent();
            const oBundle = oComponent.getModel("i18n").getResourceBundle();
            const oBinding = oComponent.getModel().bindList("/OrderStatus", null, [new Sorter("name")], [], {
                $select: "code,name"
            });

            const aContexts = await oBinding.requestContexts(0, Infinity);
            const aItems = aContexts.map(oContext => oContext.getObject());
            aItems.unshift({ code: "", name: oBundle.getText("allStatuses") });

            this.getView().getModel("filters").setProperty("/statuses", aItems);
        },

        onFilter() {
            const aFilters = [];
            const sQuery = this.byId("searchField").getValue().trim();
            const sStatus = this.byId("statusFilter").getSelectedKey();

            if (sQuery) {
                aFilters.push(new Filter({
                    filters: [
                        new Filter({ path: "customer/firstName", operator: FilterOperator.Contains, value1: sQuery, caseSensitive: false }),
                        new Filter({ path: "customer/lastName", operator: FilterOperator.Contains, value1: sQuery, caseSensitive: false })
                    ],
                    and: false
                }));
            }
            if (sStatus) {
                aFilters.push(new Filter("status_code", FilterOperator.EQ, sStatus));
            }

            this.byId("ordersTable").getBinding("items").filter(aFilters);
        },

        onSortPress() {
            this._bDescending = !this._bDescending;
            this.byId("ordersTable").getBinding("items").sort(new Sorter("orderDate", this._bDescending));
        },

        onOrderPress(oEvent) {
            const oContext = oEvent.getSource().getBindingContext();
            this.getOwnerComponent().getRouter().navTo("orderDetail", {
                orderId: oContext.getProperty("ID")
            });
        }
    });
});
