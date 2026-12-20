sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator",
    "sap/ui/model/Sorter",
    "sap/ui/model/json/JSONModel",
    "../model/formatter"
], (Controller, Filter, FilterOperator, Sorter, JSONModel, formatter) => {
    "use strict";

    return Controller.extend("apcinema.movies.controller.MovieList", {
        formatter: formatter,

        onInit() {
            // Items of the genre and language filters, filled once when the view is created
            this.getView().setModel(new JSONModel({ genres: [], languages: [] }), "filters");
            this._loadFilterItems("/Genres", "allGenres", "/genres");
            this._loadFilterItems("/Languages", "allLanguages", "/languages");
        },

        // Reads a code list from the OData service and puts "All ..." (key "") in front of it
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

        // Used by the search field and both filters, so they always work together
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

            // Filters on different properties are combined with AND
            this.byId("moviesTable").getBinding("items").filter(aFilters);
        },

        // Empty search field and "All ..." in both filters; the sort order stays
        onResetFilters() {
            this.byId("searchField").setValue("");
            this.byId("genreFilter").setSelectedKey("");
            this.byId("languageFilter").setSelectedKey("");
            this.onFilter();
        },

        async onSortPress() {
            // Load the dialog once and reuse it afterwards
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

        onMoviePress(oEvent) {
            const oContext = oEvent.getSource().getBindingContext();
            this.getOwnerComponent().getRouter().navTo("RouteMovieDetail", {
                movieId: oContext.getProperty("ID")
            });
        }
    });
});
