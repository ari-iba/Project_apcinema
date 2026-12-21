sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/core/date/UI5Date",
    "sap/ui/core/format/DateFormat",
    "sap/ui/core/Messaging",
    "sap/ui/core/library",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator",
    "sap/ui/model/Sorter",
    "sap/ui/model/json/JSONModel",
    "sap/m/MessageBox",
    "sap/m/MessageToast",
    "../model/formatter"
], (Controller, UI5Date, DateFormat, Messaging, coreLibrary, Filter, FilterOperator, Sorter, JSONModel, MessageBox, MessageToast, formatter) => {
    "use strict";

    const ValueState = coreLibrary.ValueState;

    return Controller.extend("apcinema.planning.controller.Planning", {
        formatter: formatter,

        onInit() {
            this.getView().setModel(new JSONModel(), "editScreening");
            this.getView().setModel(new JSONModel({ movie_ID: "", screening_ID: "", screeningCount: 0 }), "findMovie");
            const fnContains = (sTerm, oItem) => oItem.getText().toLowerCase().includes(sTerm.toLowerCase());
            this.byId("movieComboBox").setFilterFunction(fnContains);
            this.byId("screeningComboBox").setFilterFunction(fnContains);

            this._showDayOf(UI5Date.getInstance());
            this._showFirstScreeningDay();
        },

        async _showFirstScreeningDay() {
            const aFuture = [new Filter("startTime", FilterOperator.GE, new Date().toISOString())];
            const [oContext] = await this._requestScreenings(aFuture, 1);
            if (oContext) {
                this._showDayOf(UI5Date.getInstance(oContext.getProperty("startTime")));
            }
        },

        async _requestScreenings(aFilters, iLength = Infinity) {
            const oBinding = this.getOwnerComponent().getModel().bindList(
                "/Screenings",
                null,
                [new Sorter("startTime")],
                aFilters,
                { $select: "ID,startTime" }
            );
            return oBinding.requestContexts(0, iLength);
        },

        _checkComboBox(oComboBox) {
            const bInvalid = !oComboBox.getSelectedKey() && !!oComboBox.getValue();
            oComboBox.setValueState(bInvalid ? ValueState.Error : ValueState.None);
        },

        async onMovieChange(oEvent) {
            const oModel = this.getView().getModel("findMovie");
            const sMovieId = oModel.getProperty("/movie_ID");

            this._checkComboBox(oEvent.getSource());
            oModel.setProperty("/screening_ID", "");
            oModel.setProperty("/screeningCount", 0);
            this._filterAppointments();

            if (!sMovieId) {
                return;
            }
            const oMovieFilter = new Filter("movie_ID", FilterOperator.EQ, sMovieId);
            const oBinding = this.byId("screeningComboBox").getBinding("items");
            oBinding.filter([oMovieFilter]);
            if (oBinding.isSuspended()) {
                oBinding.resume();
            }

            const aContexts = await this._requestScreenings([oMovieFilter]);
            oModel.setProperty("/screeningCount", aContexts.length);
            if (aContexts.length === 0) {
                MessageToast.show(this._getText("noScreenings"));
                return;
            }

            const oNow = new Date();
            const oTarget = aContexts.find(oContext => new Date(oContext.getProperty("startTime")) >= oNow)
                ?? aContexts[aContexts.length - 1];
            oModel.setProperty("/screening_ID", oTarget.getProperty("ID"));
            this._showScreeningDay(oTarget.getProperty("startTime"));
        },

        onHallsChange() {
            if (this.getView().getModel("findMovie").getProperty("/movie_ID")) {
                this._filterAppointments();
            }
        },

        _filterAppointments() {
            const sMovieId = this.getView().getModel("findMovie").getProperty("/movie_ID");
            const aFilters = sMovieId ? [new Filter("movie_ID", FilterOperator.EQ, sMovieId)] : [];

            for (const oRow of this.byId("planningCalendar").getRows()) {
                oRow.getBinding("appointments").filter(aFilters);
            }
        },

        onScreeningChange(oEvent) {
            const oComboBox = oEvent.getSource();

            this._checkComboBox(oComboBox);
            if (oComboBox.getSelectedItem()) {
                this._showScreeningDay(oComboBox.getSelectedItem().getBindingContext().getProperty("startTime"));
            }
        },

        _showScreeningDay(sStartTime) {
            this.byId("planningCalendar").setViewKey("dayView");
            this._showDayOf(UI5Date.getInstance(sStartTime));
        },

        _showDayOf(oDate) {
            oDate.setHours(0, 0, 0, 0);
            this.byId("planningCalendar").setStartDate(oDate);
        },

        async onAppointmentSelect(oEvent) {
            const oAppointment = oEvent.getParameter("appointment");

            this._pPopover ??= this.loadFragment({
                name: "apcinema.planning.view.fragment.ScreeningPopover"
            });
            const oPopover = await this._pPopover;

            if (!oAppointment) {
                oPopover.close();
                return;
            }

            const sScreeningId = oAppointment.getBindingContext().getProperty("ID");
            oPopover.bindElement(`/Screenings(${sScreeningId})`);
            oPopover.openBy(oAppointment);
        },

        async onEditScreening() {
            const oContext = this.byId("screeningPopover").getBindingContext();
            const oStart = UI5Date.getInstance(oContext.getProperty("startTime"));
            const sHallId = await oContext.requestProperty("hall_ID");

            this.getView().getModel("editScreening").setData({
                date: DateFormat.getDateInstance({ pattern: "yyyy-MM-dd" }).format(oStart),
                time: DateFormat.getTimeInstance({ pattern: "HH:mm" }).format(oStart),
                hall_ID: sHallId
            });

            this._pEditDialog ??= this.loadFragment({
                name: "apcinema.planning.view.fragment.EditScreeningDialog"
            });
            const oDialog = await this._pEditDialog;
            oDialog.open();
        },

        async onSaveScreening() {
            const oModel = this.getOwnerComponent().getModel();
            const oDialog = this.byId("editScreeningDialog");
            const oContext = this.byId("screeningPopover").getBindingContext();
            const oData = this.getView().getModel("editScreening").getData();
            // UTC without milliseconds, like the backend sends startTime (DateTimeOffset, precision 0)
            const sStartTime = DateFormat.getDateTimeInstance({ pattern: "yyyy-MM-dd'T'HH:mm:ssX" })
                .format(UI5Date.getInstance(`${oData.date}T${oData.time}`), true);

            // Own update group: both changes wait for submitBatch and go out as one PATCH
            const aChanges = [
                oContext.setProperty("startTime", sStartTime, "screeningEdit"),
                oContext.setProperty("hall_ID", oData.hall_ID, "screeningEdit")
            ];
            oDialog.setBusy(true);
            oModel.submitBatch("screeningEdit");

            try {
                // Without bRetry a failed PATCH is reset by UI5, so nothing is sent again later
                await Promise.all(aChanges);
            } catch (oError) {
                this._showError(oError);
                return;
            } finally {
                oDialog.setBusy(false);
            }

            oDialog.close();
            this._afterChange("screeningUpdated");
        },

        onCancelEdit() {
            this.byId("editScreeningDialog").close();
        },

        onDeleteScreening() {
            const oPopover = this.byId("screeningPopover");
            const oContext = oPopover.getBindingContext();
            const sStart = DateFormat.getDateTimeInstance({ pattern: "dd/MM/yyyy HH:mm" })
                .format(UI5Date.getInstance(oContext.getProperty("startTime")));

            MessageBox.confirm(this._getText("confirmDelete", [oContext.getProperty("movie/title"), sStart]), {
                onClose: async sAction => {
                    if (sAction !== MessageBox.Action.OK) {
                        return;
                    }
                    oPopover.close();
                    try {
                        await oContext.delete();
                    } catch (oError) {
                        this._showError(oError);
                        return;
                    }
                    this._afterChange("screeningDeleted");
                }
            });
        },

        _afterChange(sTextKey) {
            this.byId("screeningPopover").close();
            this.byId("planningCalendar").getBinding("rows").refresh();
            this._refreshScreeningList();
            MessageToast.show(this._getText(sTextKey));
        },

        async _refreshScreeningList() {
            const oModel = this.getView().getModel("findMovie");
            const sMovieId = oModel.getProperty("/movie_ID");
            if (!sMovieId) {
                return;
            }
            this.byId("screeningComboBox").getBinding("items").refresh();
            const aContexts = await this._requestScreenings([new Filter("movie_ID", FilterOperator.EQ, sMovieId)]);
            oModel.setProperty("/screeningCount", aContexts.length);
        },

        _showError(oError) {
            MessageBox.error(oError.message);
            Messaging.removeAllMessages();
        },

        _getText(sKey, aArgs) {
            return this.getOwnerComponent().getModel("i18n").getResourceBundle().getText(sKey, aArgs);
        }
    });
});
