#pragma once

#include "BaseController.hpp"
#include <algorithm>

namespace ledger::controllers {

/**
 * OOP Concept: Inheritance & Polymorphism
 * Handles Item CRUD (/api/items) and slot-based item availability (/api/items/availability).
 */
class ItemController : public BaseController {
public:
    using BaseController::BaseController;

    void registerRoutes(httplib::Server& server) override {
        server.Get("/api/items/availability", [this](const httplib::Request& req, httplib::Response& res) {
            handle(req, res, [&]() {
                requireUser(req);
                std::string date = req.get_param_value("date");
                std::string start = req.get_param_value("start");
                std::string end = req.get_param_value("end");
                models::LedgerDomain::validateSlot(date, start, end);

                nlohmann::json out = nlohmann::json::array();
                for (const auto& item : domain_->items().findAll()) {
                    models::ItemAvailability ia{item.id(), domain_->itemsFree(item.id(), date, start, end)};
                    out.push_back(ia.toJson());
                }
                views::JsonView::sendOk(res, out);
            });
        });

        server.Get("/api/items", [this](const httplib::Request& req, httplib::Response& res) {
            handle(req, res, [&]() {
                requireUser(req);
                auto items = domain_->items().findAll();
                std::sort(items.begin(), items.end());
                views::JsonView::sendOk(res, nlohmann::json(items));
            });
        });

        server.Post("/api/items", [this](const httplib::Request& req, httplib::Response& res) {
            handle(req, res, [&]() {
                requireAdmin(requireUser(req));
                auto body = parseJsonBody(req);
                models::Item item = buildItem(utils::IdGenerator::nextId("i"), body);
                domain_->items().save(item);
                views::JsonView::sendOk(res, nlohmann::json(item), 201);
            });
        });

        server.Put("/api/items/:id", [this](const httplib::Request& req, httplib::Response& res) {
            handle(req, res, [&]() {
                requireAdmin(requireUser(req));
                std::string id = req.path_params.at("id");
                if (!domain_->items().findById(id)) {
                    throw utils::NotFoundException("That item does not exist.");
                }
                auto body = parseJsonBody(req);
                models::Item item = buildItem(id, body);
                domain_->items().save(item);
                views::JsonView::sendOk(res, nlohmann::json(item));
            });
        });

        server.Delete("/api/items/:id", [this](const httplib::Request& req, httplib::Response& res) {
            handle(req, res, [&]() {
                requireAdmin(requireUser(req));
                std::string id = req.path_params.at("id");
                if (!domain_->items().findById(id)) {
                    throw utils::NotFoundException("That item does not exist.");
                }
                std::string today = utils::datetime::todayIst();
                for (const auto& b : domain_->bookings().findAll()) {
                    if (!b.isActive() || b.date() < today) continue;
                    for (const auto& r : b.items()) {
                        if (r.itemId == id) {
                            throw utils::InvalidStateException("Upcoming bookings use this item. Cancel them before deleting it.");
                        }
                    }
                }
                domain_->items().remove(id);
                views::JsonView::sendOk(res, {{"id", id}});
            });
        });
    }

private:
    static models::Item buildItem(const std::string& id, const nlohmann::json& body) {
        std::string name = trim(body.value("name", ""));
        if (!body.contains("totalQuantity") || !body["totalQuantity"].is_number_integer()) {
            throw utils::ValidationException("Quantity must be a whole number, 0 or more.", "totalQuantity");
        }
        int qty = body["totalQuantity"].get<int>();
        return models::Item(id, std::move(name), qty);
    }
};

} // namespace ledger::controllers
