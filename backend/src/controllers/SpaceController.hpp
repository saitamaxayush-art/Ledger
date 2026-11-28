#pragma once

#include "BaseController.hpp"
#include <algorithm>

namespace ledger::controllers {

/**
 * OOP Concept: Inheritance & Polymorphism
 * Handles Space CRUD (/api/spaces) and live vacancy checks (/api/availability).
 */
class SpaceController : public BaseController {
public:
    using BaseController::BaseController;

    void registerRoutes(httplib::Server& server) override {
        server.Get("/api/spaces", [this](const httplib::Request& req, httplib::Response& res) {
            handle(req, res, [&]() {
                requireUser(req);
                auto spaces = domain_->spaces().findAll();
                std::sort(spaces.begin(), spaces.end());
                views::JsonView::sendOk(res, nlohmann::json(spaces));
            });
        });

        server.Post("/api/spaces", [this](const httplib::Request& req, httplib::Response& res) {
            handle(req, res, [&]() {
                requireAdmin(requireUser(req));
                auto body = parseJsonBody(req);
                models::Space sp = buildSpace(utils::IdGenerator::nextId("s"), body);
                domain_->spaces().save(sp);
                views::JsonView::sendOk(res, nlohmann::json(sp), 201);
            });
        });

        server.Put("/api/spaces/:id", [this](const httplib::Request& req, httplib::Response& res) {
            handle(req, res, [&]() {
                requireAdmin(requireUser(req));
                std::string id = req.path_params.at("id");
                if (!domain_->spaces().findById(id)) {
                    throw utils::NotFoundException("That space does not exist.");
                }
                auto body = parseJsonBody(req);
                models::Space sp = buildSpace(id, body);
                domain_->spaces().save(sp);
                views::JsonView::sendOk(res, nlohmann::json(sp));
            });
        });

        server.Delete("/api/spaces/:id", [this](const httplib::Request& req, httplib::Response& res) {
            handle(req, res, [&]() {
                requireAdmin(requireUser(req));
                std::string id = req.path_params.at("id");
                if (!domain_->spaces().findById(id)) {
                    throw utils::NotFoundException("That space does not exist.");
                }
                std::string today = utils::datetime::todayIst();
                for (const auto& b : domain_->bookings().findAll()) {
                    if (b.spaceId() == id && b.isActive() && b.date() >= today) {
                        throw utils::InvalidStateException("This space has upcoming bookings. Cancel them before deleting it.");
                    }
                }
                for (const auto& e : domain_->timetable().findAll()) {
                    if (e.spaceId() == id) {
                        throw utils::InvalidStateException("The timetable uses this space. Import a timetable without it first.");
                    }
                }
                domain_->spaces().remove(id);
                views::JsonView::sendOk(res, {{"id", id}});
            });
        });

        server.Get("/api/availability", [this](const httplib::Request& req, httplib::Response& res) {
            handle(req, res, [&]() {
                requireUser(req);
                std::string date = req.get_param_value("date");
                std::string start = req.get_param_value("start");
                std::string end = req.get_param_value("end");
                std::string typeParam = req.get_param_value("type");

                models::LedgerDomain::validateSlot(date, start, end);
                std::optional<models::SpaceType> filterType;
                if (!typeParam.empty()) {
                    filterType = models::parseSpaceType(typeParam);
                }

                nlohmann::json out = nlohmann::json::array();
                for (const auto& sp : domain_->spaces().findAll()) {
                    if (filterType && sp.type() != *filterType) continue;
                    out.push_back(domain_->availabilityOf(sp.id(), date, start, end).toJson());
                }
                views::JsonView::sendOk(res, out);
            });
        });
    }

private:
    static models::Space buildSpace(const std::string& id, const nlohmann::json& body) {
        std::string name = trim(body.value("name", ""));
        std::string typeStr = body.value("type", "");
        std::string building = trim(body.value("building", ""));
        if (!body.contains("floor") || !body["floor"].is_number_integer()) {
            throw utils::ValidationException("Floor must be a whole number from 0 to 20.", "floor");
        }
        if (!body.contains("capacity") || !body["capacity"].is_number_integer()) {
            throw utils::ValidationException("Capacity must be a whole number above 0.", "capacity");
        }
        int floor = body["floor"].get<int>();
        int capacity = body["capacity"].get<int>();
        models::SpaceType type = models::parseSpaceType(typeStr);
        return models::Space(id, std::move(name), type, std::move(building), floor, capacity);
    }
};

} // namespace ledger::controllers
