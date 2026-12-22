sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator",
    "sap/ui/model/Sorter",
    "sap/ui/model/json/JSONModel",
    "sap/ui/core/Messaging",
    "sap/ui/core/library",
    "sap/m/MessageBox",
    "sap/m/MessageToast",
    "../model/formatter"
], (Controller, Filter, FilterOperator, Sorter, JSONModel, Messaging, coreLibrary, MessageBox, MessageToast, formatter) => {
    "use strict";

    const ValueState = coreLibrary.ValueState;

    return Controller.extend("apcinema.orders.controller.OrderList", {
        formatter: formatter,

        onInit() {
            this._bDescending = true;

            this.getView().setModel(new JSONModel({ statuses: [] }), "filters");
            this._loadStatuses();

            this.getView().setModel(new JSONModel(), "newOrder");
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
        },

        async onNewOrder() {
            const [aTickets, aProducts] = await Promise.all([
                this._readItems("/TicketTypes", new Sorter("price", true), "code,name,price,currency_code"),
                this._readItems("/Products", new Sorter("name"), "ID,name,price,currency_code,stock")
            ]);

            this.getView().getModel("newOrder").setData({
                customer_ID: "",
                newCustomer: { firstName: "", lastName: "", email: "" },
                snacksOnly: false,
                movie_ID: "",
                screening_ID: "",
                hall_ID: "",
                freeSeats: 0,
                seatsError: "",
                rows: [],
                ticketCount: 0,
                seatsInfo: "",
                seatsOverview: "",
                tickets: aTickets,
                products: aProducts,
                lines: [],
                total: "0.00",
                currency_code: "EUR"
            });

            this._pOrderDialog ??= this.loadFragment({
                name: "apcinema.orders.view.fragment.NewOrderDialog"
            });
            const oDialog = await this._pOrderDialog;
            this.byId("customerComboBox").setFilterFunction(this._containsFilter);
            this.byId("movieComboBox").setFilterFunction(this._containsFilter);
            oDialog.open();
        },

        _containsFilter(sTerm, oItem) {
            return oItem.getText().toLowerCase().includes(sTerm.toLowerCase());
        },

        _checkComboBox(oComboBox) {
            const bInvalid = !oComboBox.getSelectedKey() && !!oComboBox.getValue();
            oComboBox.setValueState(bInvalid ? ValueState.Error : ValueState.None);
        },

        async _readItems(sPath, oSorter, sSelect) {
            const oBinding = this.getOwnerComponent().getModel().bindList(sPath, null, [oSorter], [], {
                $select: sSelect
            });
            const aContexts = await oBinding.requestContexts(0, Infinity);
            return aContexts.map(oContext => ({ ...oContext.getObject(), quantity: 0 }));
        },

        onNewOrderAfterClose() {
            this.byId("newOrderDialog").destroy();
            this._pOrderDialog = null;
        },

        onCancelNewOrder() {
            this.byId("newOrderDialog").close();
        },

        onCustomerChange(oEvent) {
            this._checkComboBox(oEvent.getSource());
            this._validateSteps();
        },

        async onAddCustomer() {
            const oModel = this.getView().getModel("newOrder");
            const oPanel = this.byId("newCustomerPanel");
            const oCustomer = oModel.getProperty("/newCustomer");

            const oContext = this.byId("customerComboBox").getBinding("items").create({
                firstName: oCustomer.firstName.trim(),
                lastName: oCustomer.lastName.trim(),
                email: oCustomer.email.trim()
            });
            oPanel.setBusy(true);

            try {
                await oContext.created();
            } catch {
                return;
            }

            oPanel.setBusy(false);
            oPanel.setExpanded(false);
            oModel.setProperty("/customer_ID", oContext.getProperty("ID"));
            this.byId("customerComboBox").setValueState(ValueState.None);
            oModel.setProperty("/newCustomer", { firstName: "", lastName: "", email: "" });
            MessageToast.show(this._getText("customerAdded"));
            this._validateSteps();
        },

        onCustomerCreateCompleted(oEvent) {
            if (oEvent.getParameter("success")) {
                return;
            }
            this._showCreateError(oEvent, "customerSaveFailed");
            this.byId("newCustomerPanel").setBusy(false);
        },

        onSnacksOnlySelect() {
            const oComboBox = this.byId("movieComboBox");

            this.getView().getModel("newOrder").setProperty("/movie_ID", "");
            oComboBox.setValue("");
            oComboBox.setValueState(ValueState.None);
            this._clearScreening();
        },

        onMovieChange(oEvent) {
            const sMovieId = this.getView().getModel("newOrder").getProperty("/movie_ID");
            const oBinding = this.byId("screeningTable").getBinding("items");

            this._checkComboBox(oEvent.getSource());
            if (sMovieId) {
                oBinding.filter([
                    new Filter("movie_ID", FilterOperator.EQ, sMovieId),
                    new Filter("startTime", FilterOperator.GT, new Date().toISOString())
                ]);
                if (oBinding.isSuspended()) {
                    oBinding.resume();
                }
            }
            this._clearScreening();
        },

        async onScreeningSelect(oEvent) {
            const oModel = this.getView().getModel("newOrder");
            const oContext = oEvent.getParameter("listItem").getBindingContext();

            oModel.setProperty("/screening_ID", oContext.getProperty("ID"));
            oModel.setProperty("/freeSeats", oContext.getProperty("freeSeats"));
            oModel.setProperty("/rows", []);
            this._discardProgress("screeningStep");
            this._validateSteps();

            oModel.setProperty("/hall_ID", await oContext.requestProperty("hall_ID"));
            this._loadSeatPlan();
        },

        async _loadSeatPlan() {
            const oModel = this.getView().getModel("newOrder");
            const { screening_ID: sScreeningId, hall_ID: sHallId } = oModel.getData();
            const oODataModel = this.getOwnerComponent().getModel();

            const oSeatBinding = oODataModel.bindList("/Seats", null,
                [new Sorter("row"), new Sorter("number")],
                [new Filter("hall_ID", FilterOperator.EQ, sHallId)],
                { $select: "ID,row,number" });
            const oTakenBinding = oODataModel.bindList("/OrderSeats", null, [],
                [new Filter("order/screening_ID", FilterOperator.EQ, sScreeningId)],
                { $select: "seat_ID" });
            const [aSeatContexts, aTakenContexts] = await Promise.all([
                oSeatBinding.requestContexts(0, Infinity),
                oTakenBinding.requestContexts(0, Infinity)
            ]);

            if (oModel.getProperty("/screening_ID") !== sScreeningId) {
                return;
            }

            const aTakenIds = aTakenContexts.map(oContext => oContext.getProperty("seat_ID"));
            const aRows = [];
            for (const oContext of aSeatContexts) {
                const oSeat = oContext.getObject();
                if (aRows.at(-1)?.row !== oSeat.row) {
                    aRows.push({ row: oSeat.row, seats: [] });
                }
                aRows.at(-1).seats.push({
                    ID: oSeat.ID,
                    number: oSeat.number,
                    taken: aTakenIds.includes(oSeat.ID),
                    selected: false
                });
            }
            oModel.setProperty("/rows", aRows);
            this._validateSteps();
        },

        _getChosenSeats() {
            const aRows = this.getView().getModel("newOrder").getProperty("/rows");
            return aRows.flatMap(oRow => oRow.seats
                .filter(oSeat => oSeat.selected)
                .map(oSeat => ({ ID: oSeat.ID, label: oRow.row + oSeat.number })));
        },

        onSeatPress(oEvent) {
            const oModel = this.getView().getModel("newOrder");
            const sPath = oEvent.getSource().getBindingContext("newOrder").getPath();
            const bSelected = oModel.getProperty(sPath + "/selected");

            if (!bSelected && this._getChosenSeats().length >= oModel.getProperty("/ticketCount")) {
                MessageToast.show(this._getText("noMoreSeats"));
                return;
            }
            oModel.setProperty(sPath + "/selected", !bSelected);
            this._discardProgress("itemsStep");
            this._validateSteps();
        },

        _clearSeats() {
            const oModel = this.getView().getModel("newOrder");
            oModel.getProperty("/rows").forEach((oRow, i) => {
                oRow.seats.forEach((_, j) => oModel.setProperty(`/rows/${i}/seats/${j}/selected`, false));
            });
        },

        _clearScreening() {
            const oModel = this.getView().getModel("newOrder");

            this.byId("screeningTable").removeSelections(true);
            oModel.setProperty("/screening_ID", "");
            oModel.setProperty("/hall_ID", "");
            oModel.setProperty("/freeSeats", 0);
            oModel.setProperty("/rows", []);
            oModel.getProperty("/tickets").forEach((_, i) => {
                oModel.setProperty(`/tickets/${i}/quantity`, 0);
            });
            this._discardProgress("screeningStep");
            this._validateSteps();
        },

        onTicketQuantityChange() {
            this._clearSeats();
            this.onQuantityChange();
        },

        onQuantityChange() {
            this._discardProgress("itemsStep");
            this._validateSteps();
        },

        _discardProgress(sStepId) {
            const oWizard = this.byId("newOrderWizard");
            const oStep = this.byId(sStepId);

            if (oWizard.getProgressStep() !== oStep) {
                oWizard.discardProgress(oStep);
            }
        },

        _validateSteps() {
            const oModel = this.getView().getModel("newOrder");
            const oData = oModel.getData();

            const iTickets = oData.tickets.reduce((iSum, oTicket) => iSum + oTicket.quantity, 0);
            const iProducts = oData.products.reduce((iSum, oProduct) => iSum + oProduct.quantity, 0);
            const bEnoughSeats = !oData.screening_ID || iTickets <= oData.freeSeats;
            const bEnoughStock = oData.products.every(oProduct => oProduct.quantity <= oProduct.stock);
            const iChosenSeats = this._getChosenSeats().length;

            oModel.setProperty("/seatsError", bEnoughSeats ? "" : this._getText("tooManyTickets", [oData.freeSeats]));
            oModel.setProperty("/ticketCount", iTickets);
            oModel.setProperty("/seatsInfo", this._getText("seatsChosen", [iChosenSeats, iTickets]));

            this._setStepValidated("customerStep", !!oData.customer_ID);
            this._setStepValidated("screeningStep", oData.snacksOnly || !!oData.screening_ID);
            this._setStepValidated("itemsStep",
                iTickets + iProducts > 0 && bEnoughSeats && bEnoughStock && iChosenSeats === iTickets);
        },

        _setStepValidated(sStepId, bValidated) {
            const oWizard = this.byId("newOrderWizard");
            const oStep = this.byId(sStepId);

            if (bValidated) {
                oWizard.validateStep(oStep);
            } else {
                oWizard.invalidateStep(oStep);
            }
        },

        onOverviewActivate() {
            const oModel = this.getView().getModel("newOrder");
            const oData = oModel.getData();

            const aLines = [...oData.tickets, ...oData.products]
                .filter(oItem => oItem.quantity > 0)
                .map(oItem => ({
                    name: oItem.name,
                    quantity: oItem.quantity,
                    price: oItem.price,
                    currency_code: oItem.currency_code,
                    subtotal: (Number(oItem.price) * oItem.quantity).toFixed(2)
                }));
            const fTotal = aLines.reduce((fSum, oLine) => fSum + Number(oLine.subtotal), 0);

            oModel.setProperty("/lines", aLines);
            oModel.setProperty("/total", fTotal.toFixed(2));

            const aLabels = this._getChosenSeats().map(oSeat => oSeat.label);
            oModel.setProperty("/seatsOverview", aLabels.length ? this._getText("seatsOverview", [aLabels.join(", ")]) : "");
        },

        async onPlaceOrder() {
            const oDialog = this.byId("newOrderDialog");
            const oData = this.getView().getModel("newOrder").getData();

            const aItems = [
                ...oData.tickets
                    .filter(oTicket => oTicket.quantity > 0)
                    .map(oTicket => ({ ticketType_code: oTicket.code, quantity: oTicket.quantity })),
                ...oData.products
                    .filter(oProduct => oProduct.quantity > 0)
                    .map(oProduct => ({ product_ID: oProduct.ID, quantity: oProduct.quantity }))
            ];
            const oOrder = { customer_ID: oData.customer_ID, items: aItems };
            if (oData.screening_ID) {
                oOrder.screening_ID = oData.screening_ID;
                oOrder.seats = this._getChosenSeats().map(oSeat => ({ seat_ID: oSeat.ID }));
            }

            const oContext = this.byId("ordersTable").getBinding("items").create(oOrder);
            oDialog.setBusy(true);

            try {
                await oContext.created();
            } catch {
                return;
            }

            oDialog.setBusy(false);
            oDialog.close();
            MessageToast.show(this._getText("orderCreated"));
            this.getOwnerComponent().getRouter().navTo("orderDetail", {
                orderId: oContext.getProperty("ID")
            });
        },

        onOrderCreateCompleted(oEvent) {
            if (oEvent.getParameter("success")) {
                return;
            }
            this._showCreateError(oEvent, "orderSaveFailed");
            this.byId("newOrderDialog")?.setBusy(false);

            if (this.getView().getModel("newOrder").getProperty("/screening_ID")) {
                this._discardProgress("itemsStep");
                this._loadSeatPlan();
            }
        },

        _showCreateError(oEvent, sFallbackKey) {
            const aMessages = Messaging.getMessageModel().getData();
            const sText = aMessages.map(oMessage => oMessage.getMessage()).join("\n");
            MessageBox.error(sText || this._getText(sFallbackKey));
            Messaging.removeAllMessages();

            oEvent.getParameter("context").delete();
        },

        _getText(sKey, aArgs) {
            return this.getOwnerComponent().getModel("i18n").getResourceBundle().getText(sKey, aArgs);
        }
    });
});
