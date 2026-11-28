#pragma once

#include "BaseController.hpp"
#include <algorithm>

namespace ledger::controllers {

/**
 * OOP Concept: Inheritance & Polymorphism
 * Handles user notifications (/api/notifications) and audit history (/api/history).
 */
class NotificationHistoryController : public BaseController {
public:
    using BaseController::BaseController;

    void registerRoutes(httplib::Server& server) override {
        server.Get("/api/notifications", [this](const httplib::Request& req, httplib::Response& res) {
            handle(req, res, [&]() {
                auto u = requireUser(req);
                std::vector<models::Notification> out;
                for (const auto& n : domain_->notifications().findAll()) {
                    if (n.userId() == u->id()) out.push_back(n);
                }
                std::sort(out.begin(), out.end(), [](const models::Notification& a, const models::Notification& b) {
                    return a.createdAt() > b.createdAt();
                });
                views::JsonView::sendOk(res, nlohmann::json(out));
            });
        });

        server.Post("/api/notifications/:id/read", [this](const httplib::Request& req, httplib::Response& res) {
            handle(req, res, [&]() {
                auto u = requireUser(req);
                std::string id = req.path_params.at("id");
                auto nOpt = domain_->notifications().findById(id);
                if (!nOpt || nOpt->userId() != u->id()) {
                    throw utils::NotFoundException("That notification does not exist.");
                }
                models::Notification n = *nOpt;
                n.markRead();
                domain_->notifications().save(n);
                views::JsonView::sendOk(res, nlohmann::json(n));
            });
        });

        server.Get("/api/history", [this](const httplib::Request& req, httplib::Response& res) {
            handle(req, res, [&]() {
                auto u = requireUser(req);
                std::vector<models::HistoryEntry> out;
                for (const auto& h : domain_->history().findAll()) {
                    if (u->canManageResources() || h.actorId() == u->id()) {
                        out.push_back(h);
                        continue;
                    }
                    if (!h.bookingId().empty()) {
                        auto bOpt = domain_->bookings().findById(h.bookingId());
                        if (bOpt) {
                            bool visible = (bOpt->type() == models::BookingType::EVENT)
                                ? domain_->canSeeLetter(*u, *bOpt)
                                : (bOpt->requestedBy() == u->id());
                            if (visible) out.push_back(h);
                        }
                    }
                }
                std::sort(out.begin(), out.end(), [](const models::HistoryEntry& a, const models::HistoryEntry& b) {
                    return a.createdAt() > b.createdAt();
                });
                views::JsonView::sendOk(res, nlohmann::json(out));
            });
        });
    }
};

} // namespace ledger::controllers
