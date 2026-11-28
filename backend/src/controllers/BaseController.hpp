#pragma once

#include "../models/LedgerRules.hpp"
#include "../utils/config.hpp"
#include "../utils/crypto.hpp"
#include "../utils/exceptions.hpp"
#include "../views/JsonView.hpp"
#include <httplib.h>
#include <memory>
#include <nlohmann/json.hpp>
#include <string>

namespace ledger::controllers {

/**
 * OOP Concept: Abstraction & Polymorphism (MVC Controller Base)
 * Abstract base controller providing shared authentication, JSON body parsing,
 * and a pure virtual registerRoutes() hook implemented by every concrete controller.
 */
class BaseController {
public:
    BaseController(std::shared_ptr<models::LedgerDomain> domain, const utils::Config& config)
        : domain_(std::move(domain)), config_(config) {}

    virtual ~BaseController() = default;

    virtual void registerRoutes(httplib::Server& server) = 0;

protected:
    std::shared_ptr<models::User> requireUser(const httplib::Request& req) const {
        std::string auth = req.get_header_value("Authorization");
        const std::string prefix = "Bearer ";
        if (auth.rfind(prefix, 0) != 0) {
            throw utils::UnauthorizedException();
        }
        std::string token = auth.substr(prefix.size());
        std::string userId = utils::crypto::verifyToken(token, config_.tokenSecret());
        if (userId.empty()) {
            throw utils::UnauthorizedException();
        }
        auto user = domain_->users().findById(userId);
        if (!user) {
            throw utils::UnauthorizedException();
        }
        return *user;
    }

    static std::shared_ptr<models::User> requireAdmin(const std::shared_ptr<models::User>& user) {
        if (!user->canManageResources()) {
            throw utils::ForbiddenException("Only admins can do this.");
        }
        return user;
    }

    static nlohmann::json parseJsonBody(const httplib::Request& req) {
        if (req.body.empty()) return nlohmann::json::object();
        try {
            return nlohmann::json::parse(req.body);
        } catch (...) {
            throw utils::ValidationException("Invalid JSON request body.");
        }
    }

    static std::string trim(std::string s) {
        size_t start = s.find_first_not_of(" \t\r\n");
        if (start == std::string::npos) return "";
        size_t end = s.find_last_not_of(" \t\r\n");
        return s.substr(start, end - start + 1);
    }

    template <typename Fn>
    void handle([[maybe_unused]] const httplib::Request& req, httplib::Response& res, Fn&& fn) const {
        try {
            fn();
        } catch (const utils::AppException& ex) {
            views::JsonView::sendException(res, ex);
        } catch (const nlohmann::json::exception& ex) {
            views::JsonView::sendError(res, 400, "VALIDATION", std::string("Invalid request data: ") + ex.what());
        } catch (const std::exception& ex) {
            views::JsonView::sendError(res, 500, "SERVER", ex.what());
        }
    }

    std::shared_ptr<models::LedgerDomain> domain_;
    const utils::Config& config_;
};

} // namespace ledger::controllers
