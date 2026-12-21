sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/core/date/UI5Date",
    "sap/ui/core/format/DateFormat",
    "sap/ui/core/Messaging",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator",
    "sap/ui/model/Sorter",
    "sap/ui/model/json/JSONModel",
    "sap/m/MessageBox",
    "sap/m/MessageToast",
    "../model/formatter"
], (Controller, UI5Date, DateFormat, Messaging, Filter, FilterOperator, Sorter, JSONModel, MessageBox, MessageToast, formatter) => {
    "use strict";

    return Controller.extend("apcinema.planning.controller.Planning", {
        formatter: formatter,

        onInit() {
            this.getView().setModel(new JSONModel(), "editScreening");

            this._showDayOf(UI5Date.getInstance());
            this._showFirstScreeningDay();
        },

        async _showFirstScreeningDay() {
            const oBinding = this.getOwnerComponent().getModel().bindList(
                "/Screenings",
                null,
                [new Sorter("startTime")],
                [new Filter("startTime", FilterOperator.GE, new Date().toISOString())],
                { $select: "ID,startTime" }
            );

            const [oContext] = await oBinding.requestContexts(0, 1);
            if (oContext) {
                this._showDayOf(UI5Date.getInstance(oContext.getProperty("startTime")));
            }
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
            MessageToast.show(this._getText(sTextKey));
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
