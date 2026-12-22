sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "../model/formatter"
], (Controller, formatter) => {
    "use strict";

    return Controller.extend("apcinema.leaderboard.controller.Leaderboard", {
        formatter: formatter
    });
});
