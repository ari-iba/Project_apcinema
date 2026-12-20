sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/core/routing/History",
    "../model/formatter"
], (Controller, History, formatter) => {
    "use strict";

    return Controller.extend("apcinema.movies.controller.MovieDetail", {
        formatter: formatter,

        onInit() {
            const oRouter = this.getOwnerComponent().getRouter();
            oRouter.getRoute("RouteMovieDetail").attachPatternMatched(this._onMovieMatched, this);
        },

        // Runs every time the URL contains movies/{movieId}
        _onMovieMatched(oEvent) {
            const sMovieId = oEvent.getParameter("arguments").movieId;
            this.getView().bindElement(`/Movies(${sMovieId})`);
        },

        onNavBack() {
            // Without history (page opened with a direct link) go to the list
            if (History.getInstance().getPreviousHash() !== undefined) {
                window.history.go(-1);
            } else {
                this.getOwnerComponent().getRouter().navTo("RouteMovieList", {}, true);
            }
        }
    });
});
