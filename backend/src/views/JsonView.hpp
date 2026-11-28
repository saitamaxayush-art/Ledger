#pragma once

#include "../utils/exceptions.hpp"
#include <httplib.h>
#include <nlohmann/json.hpp>
#include <string>

namespace ledger::views {

/**
 * OOP Concept: Abstraction / Single Responsibility (MVC View)
 * Serializes model data and errors into the exact JSON envelope expected by the frontend:
 *   Success: { "ok": true, "data": ... }
 *   Error:   { "ok": false, "error": { "code": "...", "message": "...", "field"?: "..." } }
 * Contains zero business logic.
 */
class JsonView {
public:
    static void sendOk(httplib::Response& res, const nlohmann::json& data, int status = 200) {
        nlohmann::json body = {
            {"ok", true},
            {"data", data}
        };
        res.status = status;
        res.set_content(body.dump(), "application/json; charset=utf-8");
    }

    static void sendError(httplib::Response& res,
                          int status,
                          const std::string& code,
                          const std::string& message,
                          const std::string& field = "") {
        nlohmann::json err = {
            {"code", code},
            {"message", message}
        };
        if (!field.empty()) {
            err["field"] = field;
        }
        nlohmann::json body = {
            {"ok", false},
            {"error", err}
        };
        res.status = status;
        res.set_content(body.dump(), "application/json; charset=utf-8");
    }

    static void sendException(httplib::Response& res, const utils::AppException& ex) {
        sendError(res, ex.httpStatus(), ex.code(), ex.what(), ex.field());
    }
};

} // namespace ledger::views
