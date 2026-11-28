#include "models/JsonRepository.hpp"
#include "models/LedgerRules.hpp"
#include "routes/Router.hpp"
#include "utils/config.hpp"
#include "utils/id_generator.hpp"
#include "utils/seeder.hpp"
#include <filesystem>
#include <httplib.h>
#include <iostream>
#include <memory>

int main() {
    using namespace ledger;
    namespace fs = std::filesystem;

    auto config = utils::Config::load("backend/config.json");
    if (config.tokenSecret().empty()) {
        // Generate an ephemeral secret if LEDGER_TOKEN_SECRET is not set.
        config.setTokenSecret(utils::IdGenerator::randomHex(32));
    }

    auto dataPath = [&](const std::string& file) {
        return (fs::path(config.dataDir()) / file).string();
    };
    auto seedPath = [&](const std::string& file) {
        return (fs::path(config.seedDir()) / file).string();
    };

    auto users = std::make_shared<models::JsonRepository<std::shared_ptr<models::User>>>(
        dataPath("users.json"), seedPath("users.json"));
    auto clubs = std::make_shared<models::JsonRepository<models::Club>>(
        dataPath("clubs.json"), seedPath("clubs.json"));
    auto spaces = std::make_shared<models::JsonRepository<models::Space>>(
        dataPath("spaces.json"), seedPath("spaces.json"));
    auto items = std::make_shared<models::JsonRepository<models::Item>>(
        dataPath("items.json"), seedPath("items.json"));
    auto bookings = std::make_shared<models::JsonRepository<models::Booking>>(
        dataPath("bookings.json"));
    auto letters = std::make_shared<models::JsonRepository<models::Letter>>(
        dataPath("letters.json"));
    auto timetable = std::make_shared<models::JsonRepository<models::TimetableEntry>>(
        dataPath("timetable.json"), seedPath("timetable.json"));
    auto cancellations = std::make_shared<models::JsonRepository<models::LectureCancellation>>(
        dataPath("cancellations.json"));
    auto notifications = std::make_shared<models::JsonRepository<models::Notification>>(
        dataPath("notifications.json"));
    auto history = std::make_shared<models::JsonRepository<models::HistoryEntry>>(
        dataPath("history.json"));
    auto registrations = std::make_shared<models::JsonRepository<models::EventRegistration>>(
        dataPath("event_registrations.json"));

    auto domain = std::make_shared<models::LedgerDomain>(
        users, clubs, spaces, items, bookings, letters, timetable, cancellations, notifications, history, registrations);

    utils::ensureDemoActivitySeeded(*domain, config.dataDir());

    httplib::Server server;
    server.set_payload_max_length(2 * 1024 * 1024); // 2 MB for signature PNGs and CSV imports

    routes::Router router(domain, config);
    router.bind(server);

    std::cout << "Ledger C++ backend listening on http://0.0.0.0:" << config.port() << std::endl;
    if (!server.listen("0.0.0.0", config.port())) {
        std::cerr << "Failed to bind to port " << config.port() << std::endl;
        return 1;
    }
    return 0;
}
