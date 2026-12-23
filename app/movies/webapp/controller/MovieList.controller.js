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

    return Controller.extend("apcinema.movies.controller.MovieList", {
        formatter: formatter,

        onInit() {
            this.getView().setModel(new JSONModel({ genres: [], languages: [] }), "filters");
            this._loadFilterItems("/Genres", "allGenres", "/genres");
            this._loadFilterItems("/Languages", "allLanguages", "/languages");

            this.getView().setModel(new JSONModel(), "newMovie");

            this.getView().setModel(new JSONModel({ isManager: false }), "user");
            this._loadUserInfo();

            const oRouter = this.getOwnerComponent().getRouter();
            oRouter.getRoute("RouteMovieList").attachPatternMatched(this._onListMatched, this);
        },

        async _loadUserInfo() {
            const oBinding = this.getOwnerComponent().getModel().bindContext("/userInfo(...)");
            await oBinding.invoke();
            const oUserInfo = oBinding.getBoundContext().getObject();
            this.getView().getModel("user").setProperty("/isManager", oUserInfo.isManager);
        },

        _onListMatched() {
            this.byId("moviesTable").getBinding("items")?.refresh();
        },

        async _loadFilterItems(sEntitySet, sAllTextKey, sTargetPath) {
            const oComponent = this.getOwnerComponent();
            const oBundle = oComponent.getModel("i18n").getResourceBundle();
            const oBinding = oComponent.getModel().bindList(sEntitySet, null, [new Sorter("name")], [], {
                $select: "code,name"
            });

            const aContexts = await oBinding.requestContexts(0, Infinity);
            const aItems = aContexts.map(oContext => oContext.getObject());
            aItems.unshift({ code: "", name: oBundle.getText(sAllTextKey) });

            this.getView().getModel("filters").setProperty(sTargetPath, aItems);
        },

        onFilter() {
            const aFilters = [];
            const sQuery = this.byId("searchField").getValue().trim();
            const sGenre = this.byId("genreFilter").getSelectedKey();
            const sLanguage = this.byId("languageFilter").getSelectedKey();

            if (sQuery) {
                aFilters.push(new Filter({
                    path: "title",
                    operator: FilterOperator.Contains,
                    value1: sQuery,
                    caseSensitive: false
                }));
            }
            if (sGenre) {
                aFilters.push(new Filter("genre_code", FilterOperator.EQ, sGenre));
            }
            if (sLanguage) {
                aFilters.push(new Filter("language_code", FilterOperator.EQ, sLanguage));
            }

            this.byId("moviesTable").getBinding("items").filter(aFilters);
        },

        onResetFilters() {
            this.byId("searchField").setValue("");
            this.byId("genreFilter").setSelectedKey("");
            this.byId("languageFilter").setSelectedKey("");
            this.onFilter();
        },

        async onSortPress() {
            this._pSortDialog ??= this.loadFragment({
                name: "apcinema.movies.view.fragment.SortDialog"
            });
            const oDialog = await this._pSortDialog;
            oDialog.open();
        },

        onSortConfirm(oEvent) {
            const { sortItem, sortDescending } = oEvent.getParameters();
            const oSorter = new Sorter(sortItem.getKey(), sortDescending);
            this.byId("moviesTable").getBinding("items").sort(oSorter);
        },

        async onNewMovie() {
            this.getView().getModel("newMovie").setData({
                title: "", synopsis: "", duration: null,
                genre_code: "", language_code: "", country_code: "", ageRating_code: "",
                hall_ID: "", date: "", time: ""
            });

            this._pMovieDialog ??= this.loadFragment({
                name: "apcinema.movies.view.fragment.NewMovieDialog"
            });
            const oDialog = await this._pMovieDialog;
            for (const sId of ["genreComboBox", "languageComboBox", "countryComboBox", "ageRatingComboBox"]) {
                const oComboBox = this.byId(sId);
                oComboBox.setFilterFunction(this._containsFilter);
                // The dialog is reused: remove typed text that was not in the list
                oComboBox.setValue("");
                oComboBox.setValueState(ValueState.None);
            }
            oDialog.open();
        },

        // Finds the typed text anywhere in the item, not only at the start
        _containsFilter(sTerm, oItem) {
            return oItem.getText().toLowerCase().includes(sTerm.toLowerCase());
        },

        // Free text that is not in the list gives no selected key
        onComboBoxChange(oEvent) {
            const oComboBox = oEvent.getSource();
            const bInvalid = !oComboBox.getSelectedKey() && !!oComboBox.getValue();
            oComboBox.setValueState(bInvalid ? ValueState.Error : ValueState.None);
        },

        async onSaveMovie() {
            const oDialog = this.byId("newMovieDialog");
            const oData = this.getView().getModel("newMovie").getData();

            const sStartTime = new Date(`${oData.date}T${oData.time}`).toISOString();

            const oContext = this.byId("moviesTable").getBinding("items").create({
                title: oData.title,
                synopsis: oData.synopsis,
                duration: oData.duration,
                genre_code: oData.genre_code,
                language_code: oData.language_code,
                country_code: oData.country_code,
                ageRating_code: oData.ageRating_code,
                screenings: [{ hall_ID: oData.hall_ID, startTime: sStartTime }]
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
            MessageToast.show(oBundle.getText("movieCreated"));
            this.getOwnerComponent().getRouter().navTo("RouteMovieDetail", {
                movieId: oContext.getProperty("ID")
            });
        },

       
        onMovieCreateCompleted(oEvent) {
            if (oEvent.getParameter("success")) {
                return;
            }

            const oBundle = this.getOwnerComponent().getModel("i18n").getResourceBundle();
            const aMessages = Messaging.getMessageModel().getData();
            const bForbidden = aMessages.some(oMessage => oMessage.getTechnicalDetails()?.httpStatus === 403);
            const sText = bForbidden
                ? oBundle.getText("onlyManagerCreatesMovies")
                : aMessages.map(oMessage => oMessage.getMessage()).join("\n");
            MessageBox.error(sText || oBundle.getText("movieSaveFailed"));
            Messaging.removeAllMessages();

           
            oEvent.getParameter("context").delete();
            this.byId("newMovieDialog").setBusy(false);
        },

        onCancelMovie() {
            this.byId("newMovieDialog").close();
        },

        onMoviePress(oEvent) {
            const oContext = oEvent.getSource().getBindingContext();
            this.getOwnerComponent().getRouter().navTo("RouteMovieDetail", {
                movieId: oContext.getProperty("ID")
            });
        }
    });
});
