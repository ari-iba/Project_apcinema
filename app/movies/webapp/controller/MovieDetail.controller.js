sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/core/routing/History",
    "sap/ui/core/Messaging",
    "sap/ui/model/json/JSONModel",
    "sap/m/MessageBox",
    "sap/m/MessageToast",
    "../model/formatter"
], (Controller, History, Messaging, JSONModel, MessageBox, MessageToast, formatter) => {
    "use strict";

    return Controller.extend("apcinema.movies.controller.MovieDetail", {
        formatter: formatter,

        onInit() {
            const oRouter = this.getOwnerComponent().getRouter();
            oRouter.getRoute("RouteMovieDetail").attachPatternMatched(this._onMovieMatched, this);

            this.getView().setModel(new JSONModel(), "review");
        },

        _onMovieMatched(oEvent) {
            const sMovieId = oEvent.getParameter("arguments").movieId;
            this.getView().bindElement(`/Movies(${sMovieId})`);
        },

        async onAddReview() {
            this.getView().getModel("review").setData({ reviewerName: "", rating: 0, comment: "" });

            this._pReviewDialog ??= this.loadFragment({
                name: "apcinema.movies.view.fragment.AddReviewDialog"
            });
            const oDialog = await this._pReviewDialog;
            oDialog.open();
        },

        async onSaveReview() {
            const oDialog = this.byId("addReviewDialog");
            const { reviewerName, rating, comment } = this.getView().getModel("review").getData();

            const oContext = this.byId("reviewsList").getBinding("items").create({
                reviewerName,
                rating,
                comment
            });
            oDialog.setBusy(true);

            try {
                await oContext.created();
            } catch {
                return;
            }

            oDialog.setBusy(false);
            oDialog.close();
            const oBundle = this.getOwnerComponent().getModel("i18n").getResourceBundle();
            MessageToast.show(oBundle.getText("reviewSaved"));

            this.getView().getBindingContext().requestSideEffects(["rating"]);
        },

        onReviewCreateCompleted(oEvent) {
            if (oEvent.getParameter("success")) {
                return;
            }

            const oBundle = this.getOwnerComponent().getModel("i18n").getResourceBundle();
            const aMessages = Messaging.getMessageModel().getData();
            const sText = aMessages.map(oMessage => oMessage.getMessage()).join("\n");
            MessageBox.error(sText || oBundle.getText("reviewSaveFailed"));
            Messaging.removeAllMessages();

            oEvent.getParameter("context").delete();
            this.byId("addReviewDialog").setBusy(false);
        },

        onCancelReview() {
            this.byId("addReviewDialog").close();
        },

        onNavBack() {
            if (History.getInstance().getPreviousHash() !== undefined) {
                window.history.go(-1);
            } else {
                this.getOwnerComponent().getRouter().navTo("RouteMovieList", {}, true);
            }
        }
    });
});
