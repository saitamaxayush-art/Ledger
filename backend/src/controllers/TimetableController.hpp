#pragma once

#include "BaseController.hpp"
#include <algorithm>
#include <cctype>
#include <sstream>
#include <vector>

namespace ledger::controllers {

/**
 * OOP Concept: Inheritance & Polymorphism
 * Handles weekly timetable listing, CSV import (admin), and single-day lecture cancellation.
 */
class TimetableController : public BaseController {
public:
    using BaseController::BaseController;

    void registerRoutes(httplib::Server& server) override {
        server.Get("/api/timetable", [this](const httplib::Request& req, httplib::Response& res) {
            handle(req, res, [&]() {
                requireUser(req);
                std::string date = req.get_param_value("date");
                std::string spaceId = req.get_param_value("spaceId");

                if (!date.empty() && !utils::datetime::isDate(date)) {
                    throw utils::ValidationException("The date must look like 2026-12-04.", "date");
                }

                auto all = domain_->timetable().findAll();
                std::sort(all.begin(), all.end());

                nlohmann::json out = nlohmann::json::array();
                if (!date.empty()) {
                    std::string dayStr = utils::datetime::weekdayOf(date);
                    if (dayStr.empty()) {
                        // Sunday returns empty list
                        views::JsonView::sendOk(res, out);
                        return;
                    }
                    models::Weekday wd = models::parseWeekday(dayStr);
                    for (const auto& e : all) {
                        if (e.day() != wd) continue;
                        if (!spaceId.empty() && e.spaceId() != spaceId) continue;
                        bool cancelled = domain_->isLectureCancelled(e.id(), date);
                        out.push_back(e.toJson(cancelled));
                    }
                } else {
                    for (const auto& e : all) {
                        if (!spaceId.empty() && e.spaceId() != spaceId) continue;
                        out.push_back(e.toJson());
                    }
                }
                views::JsonView::sendOk(res, out);
            });
        });

        server.Post("/api/timetable/import", [this](const httplib::Request& req, httplib::Response& res) {
            handle(req, res, [&]() {
                auto u = requireAdmin(requireUser(req));
                auto body = parseJsonBody(req);
                std::string csv = body.value("csv", "");
                auto rows = parseCsv(csv);
                if (rows.empty()) {
                    throw utils::ValidationException("The file is empty.", "csv");
                }

                const std::string expectedHeader = "day,startTime,endTime,spaceId,className,subject,facultyId";
                std::string actualHeader;
                for (size_t i = 0; i < rows[0].size(); ++i) {
                    if (i > 0) actualHeader += ',';
                    actualHeader += rows[0][i];
                }
                actualHeader.erase(std::remove_if(actualHeader.begin(), actualHeader.end(),
                                                  [](unsigned char c) { return std::isspace(c); }),
                                   actualHeader.end());
                if (actualHeader != expectedHeader) {
                    throw utils::ValidationException("The first line must be exactly: " + expectedHeader, "csv");
                }
                if (rows.size() == 1) {
                    throw utils::ValidationException("The file has a header but no lectures.", "csv");
                }

                std::vector<models::TimetableEntry> entries;
                for (size_t i = 1; i < rows.size(); ++i) {
                    int line = static_cast<int>(i + 1);
                    const auto& cells = rows[i];
                    if (cells.size() != 7) {
                        throw utils::ValidationException(
                            "Line " + std::to_string(line) + ": expected 7 columns, found " + std::to_string(cells.size()) + ".",
                            "csv");
                    }
                    std::string dayRaw = cells[0];
                    std::transform(dayRaw.begin(), dayRaw.end(), dayRaw.begin(),
                                   [](unsigned char c) { return static_cast<char>(std::toupper(c)); });
                    models::Weekday day;
                    try {
                        day = models::parseWeekday(dayRaw);
                    } catch (...) {
                        throw utils::ValidationException(
                            "Line " + std::to_string(line) + ": day must be one of MON, TUE, WED, THU, FRI, SAT.",
                            "csv");
                    }

                    const std::string& startTime = cells[1];
                    const std::string& endTime = cells[2];
                    const std::string& spaceId = cells[3];
                    const std::string& className = cells[4];
                    const std::string& subject = cells[5];
                    const std::string& facultyId = cells[6];

                    if (!utils::datetime::isTime(startTime) || !utils::datetime::isTime(endTime) || endTime <= startTime) {
                        throw utils::ValidationException(
                            "Line " + std::to_string(line) + ": times must be HH:mm and the end must be after the start.",
                            "csv");
                    }
                    if (!domain_->spaces().findById(spaceId)) {
                        throw utils::ValidationException(
                            "Line " + std::to_string(line) + ": no space has the ID \"" + spaceId + "\".",
                            "csv");
                    }
                    if (className.empty() || subject.empty()) {
                        throw utils::ValidationException(
                            "Line " + std::to_string(line) + ": class and subject cannot be empty.",
                            "csv");
                    }
                    auto teacher = domain_->users().findById(facultyId);
                    if (!teacher || ((*teacher)->role() != models::Role::FACULTY && (*teacher)->role() != models::Role::HOD)) {
                        throw utils::ValidationException(
                            "Line " + std::to_string(line) + ": no faculty member has the ID \"" + facultyId + "\".",
                            "csv");
                    }

                    for (size_t j = 0; j < entries.size(); ++j) {
                        if (entries[j].day() == day && entries[j].spaceId() == spaceId &&
                            utils::datetime::overlaps(entries[j].startTime(), entries[j].endTime(), startTime, endTime)) {
                            throw utils::ValidationException(
                                "Line " + std::to_string(line) + " uses the same space at the same time as line " + std::to_string(j + 2) + ".",
                                "csv");
                        }
                    }

                    entries.emplace_back(
                        utils::IdGenerator::nextId("t"),
                        day,
                        startTime,
                        endTime,
                        spaceId,
                        className,
                        subject,
                        facultyId);
                }

                domain_->timetable().replaceAll(entries);
                domain_->cancellations().replaceAll({});
                domain_->recordHistory(*u, "TIMETABLE_IMPORTED",
                                       "Imported a timetable with " + std::to_string(entries.size()) + " lectures");

                views::JsonView::sendOk(res, {{"imported", entries.size()}});
            });
        });

        server.Post("/api/timetable/:id/cancel", [this](const httplib::Request& req, httplib::Response& res) {
            handle(req, res, [&]() {
                auto u = requireUser(req);
                std::string id = req.path_params.at("id");
                auto entryOpt = domain_->timetable().findById(id);
                if (!entryOpt) {
                    throw utils::NotFoundException("That lecture is not in the timetable.");
                }
                const models::TimetableEntry& entry = *entryOpt;

                if (entry.facultyId() != u->id() && !u->canManageResources()) {
                    throw utils::ForbiddenException("Only the faculty member who teaches this lecture, or an admin, can cancel it.");
                }

                auto body = parseJsonBody(req);
                std::string date = body.value("date", "");
                if (!utils::datetime::isDate(date)) {
                    throw utils::ValidationException("Choose a date.", "date");
                }
                if (utils::datetime::weekdayOf(date) != models::toString(entry.day())) {
                    throw utils::ValidationException("That date is not a day this lecture runs.", "date");
                }
                if (date < utils::datetime::todayIst()) {
                    throw utils::ValidationException("That date has already passed.", "date");
                }
                if (domain_->isLectureCancelled(id, date)) {
                    throw utils::InvalidStateException("This lecture is already cancelled on that date.");
                }

                domain_->cancellations().save(models::LectureCancellation(
                    utils::IdGenerator::nextId("c"), id, date));

                auto sp = domain_->spaces().findById(entry.spaceId());
                std::string spName = sp ? sp->name() : "the space";
                std::string summary = "Cancelled " + entry.subject() + " for " + entry.className() +
                                      " on " + date + ". " + spName + " is free from " +
                                      entry.startTime() + " to " + entry.endTime();

                if (entry.facultyId() != u->id()) {
                    domain_->notify({entry.facultyId()}, "LECTURE_CANCELLED",
                                    u->name() + " cancelled your " + entry.subject() + " lecture on " + date + ".");
                }
                domain_->recordHistory(*u, "LECTURE_CANCELLED", summary);

                views::JsonView::sendOk(res, entry.toJson(true));
            });
        });
    }

private:
    static std::vector<std::vector<std::string>> parseCsv(const std::string& text) {
        std::vector<std::vector<std::string>> rows;
        std::istringstream stream(text);
        std::string line;
        while (std::getline(stream, line)) {
            if (!line.empty() && line.back() == '\r') line.pop_back();
            if (trim(line).empty()) continue;
            std::vector<std::string> cells;
            std::string cell;
            bool quoted = false;
            for (size_t i = 0; i < line.size(); ++i) {
                char ch = line[i];
                if (quoted) {
                    if (ch == '"' && i + 1 < line.size() && line[i + 1] == '"') {
                        cell += '"';
                        ++i;
                    } else if (ch == '"') {
                        quoted = false;
                    } else {
                        cell += ch;
                    }
                } else if (ch == '"') {
                    quoted = true;
                } else if (ch == ',') {
                    cells.push_back(trim(cell));
                    cell.clear();
                } else {
                    cell += ch;
                }
            }
            cells.push_back(trim(cell));
            rows.push_back(std::move(cells));
        }
        return rows;
    }
};

} // namespace ledger::controllers
