#pragma once

#include "../controllers/AuthController.hpp"
#include "../controllers/BaseController.hpp"
#include "../controllers/BookingController.hpp"
#include "../controllers/EventRegistrationController.hpp"
#include "../controllers/ItemController.hpp"
#include "../controllers/LetterController.hpp"
#include "../controllers/NotificationHistoryController.hpp"
#include "../controllers/SpaceController.hpp"
#include "../controllers/TimetableController.hpp"
#include "../controllers/UserClubController.hpp"
#include "../models/LedgerRules.hpp"
#include "../utils/config.hpp"
#include <algorithm>
#include <httplib.h>
#include <memory>
#include <vector>

namespace ledger::routes {

/**
 * OOP Concept: Polymorphism & Composition
 * Owns all concrete controllers via std::unique_ptr<BaseController>,
 * configures CORS for localhost and https://ledger-vit.vercel.app, and wires routes.
 */
class Router {
public:
    Router(std::shared_ptr<models::LedgerDomain> domain, const utils::Config& config)
        : config_(config) {
        controllers_.push_back(std::make_unique<controllers::AuthController>(domain, config_));
        controllers_.push_back(std::make_unique<controllers::UserClubController>(domain, config_));
        controllers_.push_back(std::make_unique<controllers::SpaceController>(domain, config_));
        controllers_.push_back(std::make_unique<controllers::ItemController>(domain, config_));
        controllers_.push_back(std::make_unique<controllers::BookingController>(domain, config_));
        controllers_.push_back(std::make_unique<controllers::EventRegistrationController>(domain, config_));
        controllers_.push_back(std::make_unique<controllers::LetterController>(domain, config_));
        controllers_.push_back(std::make_unique<controllers::TimetableController>(domain, config_));
        controllers_.push_back(std::make_unique<controllers::NotificationHistoryController>(domain, config_));
    }

    void bind(httplib::Server& server) {
        server.set_post_routing_handler([this](const httplib::Request& req, httplib::Response& res) {
            applyCors(req, res);
        });

        server.Options(R"(/api/.*)", [this](const httplib::Request& req, httplib::Response& res) {
            applyCors(req, res);
            res.status = 204;
        });

        server.Get("/api/health", [](const httplib::Request&, httplib::Response& res) {
            views::JsonView::sendOk(res, {{"status", "up"}});
        });

        for (auto& ctrl : controllers_) {
            ctrl->registerRoutes(server);
        }
    }

private:
    void applyCors(const httplib::Request& req, httplib::Response& res) const {
        std::string origin = req.get_header_value("Origin");
        if (origin.empty()) return;
        const auto& allowed = config_.corsOrigins();
        bool match = std::find(allowed.begin(), allowed.end(), origin) != allowed.end();
        if (match) {
            res.set_header("Access-Control-Allow-Origin", origin);
            res.set_header("Vary", "Origin");
            res.set_header("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
            res.set_header("Access-Control-Allow-Headers", "Content-Type, Authorization, Accept");
            res.set_header("Access-Control-Max-Age", "86400");
        }
    }

    const utils::Config& config_;
    std::vector<std::unique_ptr<controllers::BaseController>> controllers_;
};

} // namespace ledger::routes
