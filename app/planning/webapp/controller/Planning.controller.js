sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/core/date/UI5Date",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator",
    "sap/ui/model/Sorter",
    "../model/formatter"
], (Controller, UI5Date, Filter, FilterOperator, Sorter, formatter) => {
    "use strict";

    return Controller.extend("apcinema.planning.controller.Planning", {
        formatter: formatter,

        onInit() {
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
        }
    });
});
